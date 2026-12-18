"""Read evidence from the shared graph and a small slice of public match results."""
from datetime import datetime, timezone, timedelta
import json
from pathlib import Path
import re

try:
    import quickjs
except ImportError:
    quickjs = None

ZONE = timezone(timedelta(hours=8))
INDEX = Path(__file__).with_name('memory-index.js').read_text(encoding='utf8')
GAMES = {
    'market': '爪印商街|大富翁|商街', 'truth': '真心话|月光邮局|深夜来信|情侣问答', 'sketch': '你画我猜|画画', 'gomoku': '五子棋|五子',
    'cafe': '甜品小铺|甜品店|咖啡店', 'quiz': '心有灵犀|默契', 'four': '四子落落|四子棋',
    'auction': '暗拍市集|拍卖', 'memory': '点心翻翻乐|翻翻乐', 'reversi': '黑白棋|翻转棋',
    'code': '密码小锁|猜密码', 'puzzle': '小窝拼图|拼图', 'boxes': '围个小院|点格棋',
    'snacks': '最后一块', 'rps': '猫狗猜拳|猜拳|石头剪刀布', 'mine': '爪爪淘金队|淘金|挖矿'}
OUTCOMES = {0:'cat',1:'dog','tie':'平局','team':'合作通关','miss':'合作未过关'}


def init(db):
    db.execute('CREATE TABLE IF NOT EXISTS memory_access (role TEXT PRIMARY KEY)')
    db.execute('CREATE TABLE IF NOT EXISTS memory_epoch (id INTEGER PRIMARY KEY, rev INTEGER)')
    db.execute('INSERT OR IGNORE INTO memory_epoch VALUES(1,1)')


def invalidate(db):
    # Invalidate derived follow-ups when a source is removed or sharing stops.
    db.execute('UPDATE memory_epoch SET rev=rev+1 WHERE id=1')


def access(db):
    return [r[0] for r in db.execute('SELECT role FROM memory_access ORDER BY role')]


def version(db):
    if len(access(db)) == 2:
        return db.execute('SELECT rev FROM memory_epoch WHERE id=1').fetchone()[0]


def local_time(ms):
    return datetime.fromtimestamp(ms/1000,ZONE).strftime('%Y-%m-%d %H:%M')


def game_kinds(question):
    return {kind for kind,aliases in GAMES.items() if re.search(aliases,question)}


def results(db, question='', *, day='', before=None):
    kinds=game_kinds(question)
    if not (day or kinds or re.search('战绩|游戏|玩了|输|赢|胜负|胜率|对局|通关|平局|哪局|几局|上局|上一局|几场|比分|比赛',question)):
        return []
    return recorded_results(db,kinds,day=day,before=before,limit=5)


def recorded_results(db,kinds,*,limit,day='',before=None):
    # Never fetch the game itself, sealed bids, letters, drawings or the all-time totals.
    rows=db.execute("""SELECT json_extract(j.value,'$.kind'),json_extract(j.value,'$.winner'),
                    json_extract(j.value,'$.at'),json_extract(j.value,'$.stars')
                    FROM arcade a,json_each(NULLIF(a.state,''),'$.history') j
                    WHERE a.id=1 ORDER BY j.key LIMIT 20""")
    out=[]
    for kind,winner,stamp,stars in rows:
        if kind not in GAMES or winner not in OUTCOMES or (kinds and kind not in kinds):continue
        if before and stamp and stamp>before:continue
        when=local_time(stamp) if stamp else ''  # pre-upgrade matches have no date
        if day and (not when or when[:10]!=day):continue
        out.append(dict(game=GAMES[kind].split('|')[0],result=OUTCOMES[winner],at=when,stars=stars))
        if len(out)>=min(limit,5):break
    return out


# Match only a direct request for our shared scoreboard. A compound question,
# a date, outside competition or a request for analysis belongs to normal chat.
LAST = re.compile(r'上一?[次局把场盘轮]|最近(?:一[次局把场盘轮])?|刚才|刚刚|最后一[次局把场盘轮]')
COUNT = re.compile(r'(?:最近|近|上)([1-5一二两三四五])[局把场盘]')
PAIR = r'(?:我们(?:俩|两个)?|咱们|我俩|我[和跟](?:他|她|对方)|[他她]和我|小窝)'
OUTCOME = re.compile(
    r'(?:到底)?(?:是?谁(?:赢|输|获胜|胜出|赢得胜利)(?:了|的)?|(?:赢|输|获胜|胜出)了?的是谁|'
    r'(?:赢家|胜者|获胜者|输家)是?谁|谁胜谁负|是?(?:我|他|她|我们|对方)(?:赢|输|通关)了?吗|'
    r'(?:战绩|结果|赛果|胜负|输赢)(?:如何|怎么样|是什么)?)(?:啊|呀|呢|吗|嘛)?')


def score_query(text):
    if len(text)>80:return
    q=re.sub(r'[\s，,。！？!?、：:「」《》~～]','',text)
    q=re.sub(r'^(?:请问|请|能不能|可以)?(?:帮我|给我)?(?:查一下|查查|看看|告诉我|查看|还记得|你还记得)?','',q)
    kinds=game_kinds(q)
    if len(kinds)>1:return
    if kinds:q=re.sub(GAMES[next(iter(kinds))],'游戏',q,count=1)
    count=COUNT.search(q)
    if not (count or LAST.search(q) or '游戏' in q):return
    if not re.search(r'游戏|对局|战绩|[局盘把]|谁赢|谁输|谁获胜|谁胜出|赢家|赢的是谁',q):return
    n=int(count[1].translate(str.maketrans('一二两三四五','122345'))) if count else 1
    q=(COUNT if count else LAST).sub('',q,count=1)
    q=re.sub(PAIR,'',q,count=1)
    q=re.sub(r'^(?:一起)?(?:玩|打|下)?了?的?(?:是什么|什么)?(?:[那一][局场把盘])?','',q)
    q=re.sub(r'(?:小游戏|游戏|对局)的?','',q,count=1)
    if OUTCOME.fullmatch(q):return kinds,n


def score_reply(db,sender,kinds,count):
    # Called in the message write transaction: later matches cannot change the answer.
    games=recorded_results(db,kinds,limit=count)
    if not games:
        title='「'+GAMES[next(iter(kinds))].split('|')[0]+'」' if kinds else '双人游戏'
        return {'text':f'约定簿里还没有{title}的结算记录。进行中或提前结束的对局不计入战绩。'}
    names=dict(db.execute('SELECT role,name FROM pets'))
    def line(game):
        result=game['result']
        if result in names:
            winner=names[result]
            if names['cat']==names['dog']:
                winner+='（提问者）' if result==sender else '（另一位）'
            outcome=winner+'赢了'
        else:
            outcome={'平局':'双方打平了','合作通关':'两人一起通关了','合作未过关':'这次合作没能通关'}[result]
        return f"「{game['game']}」{outcome}。"+(f"（{game['at']}）" if game['at'] else '')
    if count==1:return {'text':'上一局'+line(games[0]),'evidence':{'games':1}}
    return {'text':'\n'.join(line(game) for game in games),'evidence':{'games':len(games)}}


SOURCE = '''SELECT m.id,m.sender,m.sent_at,m.body,n.note,k.mark,l.selected FROM messages m
 LEFT JOIN memory_marks k ON m.id=k.id LEFT JOIN memory_likes l ON m.id=l.id
 LEFT JOIN memory_notes n ON m.id=n.id
 WHERE m.id<? AND m.recalled=0 AND m.body<>'' AND coalesce(k.mark,'')<>'hide'
 AND NOT EXISTS (SELECT 1 FROM calico c WHERE c.id=m.id) '''


def select(db, current, question, sender):
    now, quote = db.execute('SELECT sent_at,reply_to FROM messages WHERE id=?',(current,)).fetchone()
    rows = {}
    def collect(condition, args, cap):
        for i, who, stamp, text, note, mark, like in db.execute(
                SOURCE + condition + ' ORDER BY m.id DESC LIMIT ?', (current,*args,cap)):
            if i not in rows:
                rows[i] = dict(id=i,sender=who,sentAt=stamp,text=text,note=json.loads(note) if note else None,
                               mark=mark,like=like)
    if quote:collect('AND m.id=?', (quote,), 1)
    collect('AND m.sent_at>=?', (now-7*86400000,), 500)
    collect("AND (k.mark='star' OR l.selected=1 OR json_extract(n.note,'$.event')<>'')", (), 350)
    collect('', (), 1100)
    # An older item that matches the question can displace a newer unrelated
    # candidate. Keep the remote model budget independent of archive size.
    if len(rows)>=350:
        terms=list(dict.fromkeys(re.findall(r'(?=([一-鿿]{2}))',question[:100])))
        terms=[t for t in terms if t not in {'我们','记得','那次','对方','说过','什么','之前','喜欢','上次'}][:10]
        if terms:
            collect('AND ('+' OR '.join('instr(m.body,?)' for _ in terms)+')', terms, 160)
    games=results(db,question,before=now)
    result={'games':games} if games else {}
    if not rows:return result
    selected=None
    if quickjs:
        try:
            ctx=quickjs.Context()
            ctx.set_time_limit(1.5)
            ctx.set_memory_limit(48*1024*1024)
            ctx.eval(INDEX)
            pick=ctx.eval('(raw,q,who,now,quote)=>JSON.stringify(MemoryIndex.context(JSON.parse(raw),q,who,now,quote))')
            selected=json.loads(pick(json.dumps(list(rows.values()),ensure_ascii=False),question[:200],sender,float(now),quote))
        except (quickjs.JSException,MemoryError):
            pass
    if selected is None:
        selected={'recent':[i for i,r in rows.items() if r['sentAt']>=now-7*86400000][:12],
                  'lasting':[i for i,r in rows.items() if r['mark']=='star' or r['like']==1][:6]}
    for horizon, ids in selected.items():
        budget=3600 if horizon=='recent' else 2400
        items=[]
        for i in ids:
            r=rows[i]
            if budget<48:break
            text=r['text']
            limit=min(600,budget)
            if len(text)>limit:text=text[:limit-1]+'…'
            budget-=len(text)
            items.append(dict(id=i,sender=r['sender'],time=local_time(r['sentAt']),text=text,
                              starred=r['mark']=='star',confirmedPreference=r['like']==1,quoted=i==quote))
        if items:result[horizon]=sorted(items,key=lambda x:x['id'])
    return result
