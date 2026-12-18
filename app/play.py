"""Persistent games for the couple. Only trusted, bundled JS is executable."""
import json
from functools import lru_cache
from pathlib import Path
import sqlite3
import notifications
import chat
import pet_journal
import memory

try:
    import quickjs
except ImportError:
    quickjs = None  # Allow the existing home and chat to run without the optional engine.


RULES = '\n'.join(Path(__file__).with_name(name).read_text(encoding='utf-8')
                  for name in ('market-worlds.js','market.js','mine.js','extensions.js','living.js','world-rules.js','station.js','companions.js','pastry-rules.js','cafe-rules.js','truth-rules.js','rules.js'))
BRIDGE = '''
function handlePlay(raw, role, action, talk) {
  const state = raw ? JSON.parse(raw) : Arcade.fresh();
  if (action) {
    try { Arcade.change(state, role, JSON.parse(action), JSON.parse(talk)); }
    catch (e) { return JSON.stringify({error:e.message}); }
  }
  return JSON.stringify({raw:action ? JSON.stringify(state) : null, view:Arcade.view(state,role)});
}
'''


def init(db):
    pet_journal.init(db)
    db.execute('CREATE TABLE IF NOT EXISTS arcade (id INTEGER PRIMARY KEY CHECK(id=1), '
               'revision INTEGER NOT NULL, state TEXT NOT NULL)')
    db.execute("INSERT OR IGNORE INTO arcade VALUES(1,0,'')")


@lru_cache(maxsize=3)
def _compiled(source):
    # Bytes never leave this process or come from requests, files or another
    # QuickJS version. Only the bundled rules are shared, never a JS heap.
    return quickjs.Context().compile(source)


def engine(source, timeout):
    ctx = quickjs.Context()
    ctx.set_memory_limit(24 * 1024 * 1024)
    ctx.set_time_limit(timeout)
    if hasattr(ctx,'eval_bytecode') and hasattr(ctx,'compile'):
        ctx.eval_bytecode(_compiled(source))
    else:
        ctx.eval(source)
    return ctx


GAME_RULES = RULES + BRIDGE


def evaluate(raw, role, action='', talk=None):
    ctx = engine(GAME_RULES, 0.5)
    return json.loads(ctx.get('handlePlay')(raw, role, action, json.dumps(talk)))


def request(handler, write):
    who = handler.identity()
    if not who:
        return handler.reply(401)
    if not quickjs:
        return handler.reply(503, b'{"error":"engine"}')
    action = ''
    letter = False
    media = story = None
    if write:
        try:
            size = int(handler.headers.get('Content-Length', '0'))
            if not 1 <= size <= 1_300_000:
                return handler.reply(413)
            data = json.loads(handler.rfile.read(size))
            if not isinstance(data, dict) or type(data.get('rev')) is not int:
                raise ValueError
            v = data.get('v') if data.get('op') == 'companion' else None
            if isinstance(v,list) and v:
                letter = v[0]=='letter'
                if letter and len(v)>4 and v[4] is not None:
                    media = pet_journal.attachment(v,data['rev'])
                if v[0]=='saveDay' and len(v)==3 and v[2]=='ai':
                    story=pet_journal.diary(handler.server,data)
            if size>180_000 and not media:
                return handler.reply(413)
            action = json.dumps(data, allow_nan=False)
        except memory.Problem as e:
            return handler.reply(e.status,json.dumps({'error':e.text}).encode())
        except (ValueError, RecursionError):
            return handler.reply(400)
    with sqlite3.connect(handler.server.db) as db:
        if write:
            db.execute('BEGIN IMMEDIATE')
        rev, raw = db.execute('SELECT revision,state FROM arcade WHERE id=1').fetchone()
        # A released slider is a transient spectator cue, not a move. No
        # turn, inventory or revision changes, even when a cast races it.
        if write and data.get('op')=='mineAim':
            angle=data.get('v')
            if angle is not None and (type(angle)!=int or abs(angle)>72):return handler.reply(400)
            state=json.loads(raw or '{}')
            game=next((g for g in [state.get('game'),state.get('saved',{}).get('mine')]
                       if g and g['kind']=='mine' and g['id']==data.get('id')),None)
            if not game or game['turn']!=int(who=='dog') or game['phase']!='dig' or game['casts']!=data.get('casts'):
                return handler.reply(409)
            handler.server.mine_aim={'id':game['id'],'casts':game['casts'],'angle':angle}
            return handler.reply(200,b'{}')
        if not write and handler.headers.get('X-Play-Revision') == str(rev):
            return handler.reply(204)
        # Recount inside the same write transaction as the award. Ignore client counters.
        talk = chat.today(db) if write and data.get('op') == 'station' else None
        reply = evaluate(raw, int(who == 'dog'), action, talk)
        if 'error' in reply:
            code = 409 if data['rev'] != rev else 400
            body = reply
        else:
            body, code = reply['view'], 200
            if write:
                if letter:
                    pet_journal.persist(db,media,reply['raw'])
                if story:
                    saved=json.loads(reply['raw'])
                    for state in (saved,body):
                        state['companions']['cards'][0].update(text=story,ai=True)
                        state['companions']['log'][0]['text']='AI 爪印日记收好啦'
                    reply['raw']=json.dumps(saved,ensure_ascii=False)
                db.execute('UPDATE arcade SET revision=?,state=? WHERE id=1',
                           (body['rev'], reply['raw']))
    if write and code==200 and data.get('op')=='invite':
        notifications.notify(handler.server,who,'invite')
    # Both miners see the same board. Never relay the surrounding player's
    # view (hands, unopened mail, private guesses, etc.) to a peer.
    frame = None
    if write and code == 200 and data.get('op') == 'move':
        game = body.get('game')
        if game and game['kind'] == 'mine' and not game.get('result'):
            frame = {'rev': body['rev'], 'game': game}
    handler.reply(code, json.dumps(body, ensure_ascii=False, separators=(',', ':')).encode(), mine=frame)
