"""Two-device status, chat and arcade server; tokens are private bearer links."""
import gzip
import hashlib
from functools import lru_cache
import argparse, re, threading, time
import chat
import stickers
import calico
import memory
import morning
import play
import phone
import home_widget
import deployment
import maintenance
import notifications
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json, mimetypes, os, secrets, sqlite3
from pathlib import Path
from urllib.parse import urlsplit

APP=Path(__file__).resolve().parent
# A role owns the pairing token and history. Changing the sprite never changes role.
DAILY = ('idle', 'sleep', 'eat', 'bath', 'toilet', 'cook', 'outing', 'hotpot', 'lesson',
         'chores', 'miss', 'shopping', 'drowsy', 'subway', 'cold', 'workout')
SHARED_POSES = tuple(f'{pet}-{action}' for pet in ('tusong', 'pig')
                     for action in ('work', 'game', 'calligraphy', 'school', *DAILY))
POSES = {
    'cat': tuple('cat-' + s for s in ('work', 'game', *DAILY)) + SHARED_POSES,
    'dog': tuple('samoyed-' + s for s in ('calligraphy', 'school', *DAILY)) + SHARED_POSES,
}
FILES={'/':APP/'index.html', **{'/'+f:APP/f for f in ['mine.js','mine-scenes.js','mine-view.js','mine.css','mine-art/crew.png','mine-art/items.webp','mine-art/valley.webp','market-worlds.js','market.js','market-atlas.js','market-scenery.js','shop-model.js','market-bag.js','market-effects.js','market-street.js','market-view.js','market.css','rules.js','tables.js','arcade.js','arcade.css','arcade-art.svg','chat.js','chat.css','stickers.js','screenshot-stickers.js','stickers.css','wechat-emoji.png','wechat-emoji.NOTICE.txt','status.js','status.css','session.js','app.css','app.js','apartment.js','apartment.webp','bathroom.webp','game-desk.webp','game-computer.webp','work-desk.webp','ink-desk.webp']}}
for name in ('world-rules.js','world.js','world-map.js','world-art.js','meadow.js','meadow-stage.js','world.css','pixi.js','pixi.LICENSE.txt'):
    FILES['/'+name]=APP/name
FILES['/arcade-audio.js']=APP/'arcade-audio.js'
FILES['/widget-script.js']=APP/'widget-script.js'
FILES['/releases.js']=APP/'releases.js'
FILES['/markdown-it.js']=APP/'markdown-it.js'
for f in ('calico.js','calico-games.js','calico.css','together.js','duet.js','station.js','station-view.js','station.css','station.webp','treasures.webp','bubble-stamps.svg',
          'memory.css','memory.js','memory-graph.js','memory-index.js',
          'companions.js','companion-art.js','companion-crayon.webp','companion-room.js','companion-view.js','pet-studio.js','pet-training.js','companions.css',
          'pastry-rules.js','pastry-view.js','pastry.css','lock-view.js','lock.css',
          'cafe-rules.js','truth-rules.js','cafe-scene.js','cafe-scene.css','cafe-view.js','cafe.css','truth-view.js','truth.css',
          'extensions.js','advanced.js','arcade-teatime.webp',
          'home-world.png','rooms.png','room-items.png','rooms.css','living.js','theme-skins.js','wardrobe.js','life.js','life.css','keepsakes.svg',
          'phone.js','phone.css','manifest.webmanifest','sw.js','offline.html',
          'icon-180.png','icon-192.png','icon-512.png'):
    FILES['/'+f]=APP/f
for sky in ('day','rain','snow','dusk','night'):
    for suffix in ('','-thumb'):
        name=f'{sky}{suffix}.webp'
        FILES['/weather/'+name]=APP/'weather'/name
for track in ('afternoon', 'window', 'market'):
    FILES[f'/music/{track}.m4a']=APP/'music'/f'{track}.m4a'
for sheet in ('atlas', 'world-shops', 'island', 'promenade', 'shops', 'tokens', 'postcards', 'rank1', 'rank3', 'rank4', 'rank5'):
    FILES[f'/market-art/{sheet}.webp']=APP/'market-art'/f'{sheet}.webp'
for k in set().union(*POSES.values()):
    FILES['/motion/'+k+'.rig']=APP/'motion'/(k+'.rig')
    FILES['/motion/'+k+'.webp']=APP/'motion'/(k+'.webp')
    FILES['/design/pet-states-v1/'+k+'.png']=APP.parent/'design'/'pet-states-v1'/(k+'.png')
FILES['/home.png']=APP/'home.png'
for asset in (APP/'light').glob('*.webp'):
    FILES['/light/'+asset.name]=asset


# index.html is also the standalone file:// entry. On HTTP, group adjacent
# classic scripts/styles in that exact order; never accept a client file list.
def startup_groups():
    source=FILES['/'].read_text(encoding='utf-8')
    groups={}
    for ext,tag,spans in (
        ('css','<link rel="stylesheet" href="{}">',(
            ('life','companions'),('app','memory'),('rooms','calico'))),
        ('js','<script src="{}"></script>',(
            ('status','duet'),('apartment','rules'),('calico','arcade'))),
    ):
        for start,end in spans:
            first=tag.format(start+'.'+ext)
            last=tag.format(end+'.'+ext)
            block=source[source.index(first):source.index(last)+len(last)]
            pattern=re.escape(tag).replace(re.escape('{}'),r'([\w-]+\.'+ext+')')
            if re.sub(pattern,'',block).strip():
                continue  # An intervening tag must stay at its original position.
            files=tuple(FILES['/'+name] for name in re.findall(pattern,block))
            name=f'boot-{start}.{ext}'
            groups['/'+name]=(block,tag.format(name),files)
    return groups


STARTUP=startup_groups()


@lru_cache(maxsize=24)
def bundle(path, sources, zipped):
    sep=b'\n;\n' if path.endswith('.js') else b'\n'
    body=sep.join(file.read_bytes() for file,_ in sources)
    if zipped:body=gzip.compress(body,compresslevel=6,mtime=0)
    return body,'"'+hashlib.sha256(body).hexdigest()+'"'


@lru_cache(maxsize=96)
def compressed_asset(file, mtime, size):
    return gzip.compress(file.read_bytes(), compresslevel=6, mtime=0)


def accepts_gzip(header):
    for entry in header.lower().split(','):
        coding, _, params = entry.strip().partition(';')
        if coding.strip() == 'gzip':
            try:
                return not params or float(params.partition('=')[2]) > 0
            except ValueError:
                return False
    return False

DUET_RULES=(APP/'together.js').read_text(encoding='utf-8')+'''
function encounter(snapshot, previous, who, choice, now) {
    return JSON.stringify(Together.next(JSON.parse(snapshot), JSON.parse(previous),
                                         who, JSON.parse(choice), now));
}
'''


def encounter(pair,previous,who,choice):
    ctx=play.engine(DUET_RULES,.2)
    return ctx.get('encounter')(json.dumps(pair),previous,who,json.dumps(choice),float(time.time_ns()//1_000_000))


class AppServer(ThreadingHTTPServer):
    # Tailscale Serve multiplexes browser HTTP/2 requests into many concurrent
    # backend connections; the default listen backlog of 5 drops bursts with 502s.
    request_queue_size = 256

class Handler(BaseHTTPRequestHandler):
    device_cookie='capp_device'

    def reply(self,code,body=b'',mime='application/json; charset=utf-8',*,cookie=None,etag=None,compressed=False,vary=False,mine=None):
        if code==200 and self.command in ('PUT','POST') and self.path in (
                '/api/messages','/api/play','/api/status','/api/memory','/api/stickers/import','/api/stickers/upload',
                '/api/calico','/api/calico/game'):
            changed(self.server,mine)
        if code==200 and len(body)>1500 and mime.startswith('application/json') and self.path.startswith(
                ('/api/play','/api/changes','/api/memory','/api/messages','/api/calico')):
            vary=True
            if accepts_gzip(self.headers.get('Accept-Encoding','')):
                body=gzip.compress(body,compresslevel=1);compressed=True
        self.send_response(code);self.send_header('Content-Type',mime)
        if self.path=='/api/play':self.send_header('X-Play-Time',str(time.time_ns()//1_000_000))
        if code!=304:self.send_header('Content-Length',str(len(body)))
        if cookie:self.send_header('Set-Cookie',cookie)
        if etag:self.send_header('ETag',etag)
        if vary:self.send_header('Vary','Accept-Encoding')
        if compressed:self.send_header('Content-Encoding','gzip')
        url=urlsplit(self.path)
        if code==200 and (url.path in FILES or url.path in STARTUP):
            self.send_header('X-Capp-Version',deployment.VERSION)
        cache='private, no-store'
        if etag and (url.path in FILES or url.path in STARTUP):
            cache='no-cache'
            if not deployment.DEV and url.path not in ('/sw.js','/widget-script.js'):
                if url.query=='v='+deployment.VERSION and url.path.endswith(('.js','.css')):
                    cache='private, max-age=31536000, immutable'
                elif url.path.endswith(('.png','.webp','.svg','.rig','.m4a')):
                    cache='private, max-age=86400'
        self.send_header('Cache-Control',cache)
        self.send_header('Referrer-Policy','no-referrer')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('X-Frame-Options','DENY')
        self.end_headers();self.wfile.write(body)
    def do_GET(self):
        path=urlsplit(self.path).path
        if path=='/api/widget':return home_widget.request(self,'read')
        if path=='/api/version':
            return self.reply(200,json.dumps(dict(version=deployment.VERSION,dev=deployment.DEV)).encode())
        if path=='/api/push':return notifications.request(self,False)
        if path=='/api/changes':
            me=self.identity()
            if not me:return self.reply(401)
            cursor=self.headers.get('X-Cursor')
            with self.server.signal:
                self.server.signal.wait_for(lambda:self.server.cursor!=cursor,timeout=22)
                update=dict(cursor=self.server.cursor,version=deployment.VERSION)
                if self.server.mine_frame and self.headers.get('X-Mine-Updates')=='1':
                    update['mine']=self.server.mine_frame
            # Take the cursor *before* reading. A write racing this snapshot
            # then wakes the next poll, even if the client was backgrounded.
            if self.headers.get('X-With-Status')=='1' and not ('mine' in update and update['mine']['previous']==cursor):
                update['status']=self.snapshot(me)
            try:
                return self.reply(200,json.dumps(update,ensure_ascii=False,separators=(',',':')).encode())
            except (BrokenPipeError,ConnectionResetError):
                return  # Backgrounding Safari cancels a pending wait.
        if path=='/api/pair':
            if self.headers.get('Authorization')!='Bearer install':return self.reply(401)
            return self.reply(200,json.dumps({'me':phone.identify(self.headers,self.server.tokens,self.device_cookie)}).encode())
        if path.startswith('/api/stickers'):return stickers.request(self,False)
        if path in ('/api/calico','/api/calico/game'):return calico.request(self,False)
        if path=='/api/memory':return memory.request(self,False)
        if path.startswith('/api/pet-media/'):return play.pet_journal.read(self)
        if path=='/api/play':return play.request(self,False)
        if path=='/api/status':return self.status(False)
        if path.startswith('/api/messages'):return self.messages(False)
        if path=='/sw.js':
            # Changing this response triggers the browser's normal worker update.
            # Use the same public branding hook as the preview homepage.
            script=self.public_text(FILES[path]).replace('__CAPP_VERSION__',deployment.VERSION)
            etag='"'+hashlib.sha256(script.encode()).hexdigest()+'"'
            if self.headers.get('If-None-Match')==etag:return self.reply(304,etag=etag)
            return self.reply(200,script.encode(),'text/javascript; charset=utf-8',etag=etag)
        if path in STARTUP:
            sources=tuple((file,file.stat().st_mtime_ns) for file in STARTUP[path][2])
            zipped=accepts_gzip(self.headers.get('Accept-Encoding',''))
            data,etag=bundle(path,sources,zipped)
            if self.headers.get('If-None-Match')==etag:return self.reply(304,etag=etag,vary=True,compressed=zipped)
            mime='text/javascript' if path.endswith('.js') else 'text/css'
            return self.reply(200,data,mime+'; charset=utf-8',etag=etag,compressed=zipped,vary=True)
        f=FILES.get(path)
        if not f or not f.is_file():return self.reply(404)
        if path == '/':
            # Pin every startup file to this release, even for an already-installed PWA.
            html=self.public_text(f)
            for block,tag,_ in STARTUP.values():
                html=html.replace(block,tag)
            html=re.sub(r'((?:src|href)="[\w-]+\.(?:js|css))"',rf'\1?v={deployment.VERSION}"',html)
            body=html.encode()
            zipped=accepts_gzip(self.headers.get('Accept-Encoding',''))
            return self.reply(200, gzip.compress(body) if zipped else body, 'text/html; charset=utf-8',compressed=zipped,vary=True)
        stat=f.stat()
        etag=f'"{stat.st_mtime_ns:x}-{stat.st_size:x}"'
        vary=f.suffix in ('.js','.css','.svg','.html','.webmanifest')
        zipped=vary and accepts_gzip(self.headers.get('Accept-Encoding',''))
        if zipped:etag=etag[:-1]+'-gz"'
        if self.headers.get('If-None-Match')==etag:return self.reply(304,etag=etag,vary=vary,compressed=zipped)
        mime=mimetypes.guess_type(f.name)[0] or 'application/octet-stream'
        if f.suffix=='.webmanifest':mime='application/manifest+json'
        data=compressed_asset(f,stat.st_mtime_ns,stat.st_size) if zipped else f.read_bytes()
        self.reply(200,data,mime+'; charset=utf-8' if mime.startswith('text/') else mime,etag=etag,compressed=zipped,vary=vary)

    def public_text(self,file):
        return file.read_text(encoding='utf-8')

    def do_PUT(self):
        if self.path!='/api/status':return self.reply(404)
        self.status(True)
    def do_POST(self):
        if self.path.startswith('/api/stickers/'):return stickers.request(self,True)
        if self.path=='/api/releases/read':return self.read_releases()
        if self.path in ('/api/widget/issue','/api/widget/pair','/api/widget/revoke'):
            return home_widget.request(self,self.path.rsplit('/',1)[1])
        if self.path=='/api/push':return notifications.request(self,True)
        if self.path=='/api/pair':return phone.pair(self)
        if self.path in ('/api/calico','/api/calico/game'):return calico.request(self,True)
        if self.path=='/api/memory':return memory.request(self,True)
        if self.path=='/api/trail':return self.trail()
        if self.path=='/api/play':return play.request(self,True)
        if self.path not in ('/api/messages','/api/messages/read','/api/messages/recall'):return self.reply(404)
        self.messages(True)

    def identity(self):
        auth=self.headers.get('Authorization','')
        if auth in ('Bearer phone-cat','Bearer phone-dog'):
            role=phone.identify(self.headers,self.server.tokens,self.device_cookie)
            return role if auth=='Bearer phone-'+str(role) else None
        return next((p for p,k in self.server.tokens.items() if secrets.compare_digest(auth.encode(),('Bearer '+k).encode())),None)

    def messages(self,write):
        me=self.identity()
        if not me:return self.reply(401)
        url=urlsplit(self.path)
        try:
            if write:
                length=int(self.headers.get('Content-Length','0'))
                if not 1<=length<=2_030_000:return self.reply(413)
                raw=self.rfile.read(length)
            with sqlite3.connect(self.server.db) as db:
                if write and url.path!='/api/messages':
                    result=chat.action(db,me,url.path.rsplit('/',1)[1],raw)
                    if url.path.endswith('/recall'):
                        # A reply about a quoted picture must disappear with the original.
                        db.execute('''DELETE FROM calico WHERE id=:id OR (kind IN ('vision','vision_web')
                            AND id IN (SELECT id FROM messages WHERE reply_to=:id AND image IS NULL))''',
                            {'id':json.loads(raw)['id']})
                    created=False
                elif write:
                    draft=json.loads(raw)
                    result=chat.send(db,me,draft)
                    created=db.total_changes>0
                    ask=created and calico.enqueue(db,result,draft.get('webSearch',False))
                elif url.path=='/api/messages/recalled':
                    match=re.fullmatch('after=([0-9]{1,18})',url.query)
                    if not match:raise ValueError
                    result=list(db.execute('SELECT recalled,id FROM messages WHERE recalled>? AND recalled>0 ORDER BY recalled',
                                           (int(match[1]),)))
                elif url.path=='/api/messages':
                    db.execute('BEGIN')
                    result=chat.history(db,url.query)
                    calico.attach(db,result['items'])
                else:
                    match=re.fullmatch('/api/messages/([0-9]{1,18})/(image|thumb)',url.path)
                    if not match:return self.reply(404)
                    row=db.execute('SELECT image FROM messages WHERE id=?',(int(match[1]),)).fetchone()
                    if not row or row[0] is None:return self.reply(404)
                    photo=chat.thumbnail(row[0]) if match[2]=='thumb' else row[0]
                    return self.reply(200,photo,'image/jpeg')
        except (ValueError, TypeError, RecursionError):
            return self.reply(400)
        except TimeoutError:
            return self.reply(409)
        if write and url.path!='/api/messages' and db.total_changes:
            changed(self.server)
        if write and created:
            if ask:calico.wake(self.server,changed)
            notifications.notify(self.server,me)
        self.reply(200,json.dumps(result,ensure_ascii=False,separators=(',',':')).encode())

    def read_releases(self):
        me=self.identity()
        if not me:return self.reply(401)
        try:
            length=int(self.headers.get('Content-Length','0'))
            if not 1<=length<=16384:raise ValueError
            versions=json.loads(self.rfile.read(length))
            if (not isinstance(versions,list) or not versions or len(versions)>len(deployment.VERSIONS)
                    or any(v not in deployment.VERSIONS for v in versions)):
                raise ValueError
        except (ValueError,RecursionError):
            return self.reply(400)
        # Only mark the versions visible to this client, even across upgrades.
        with sqlite3.connect(self.server.db) as db:
            db.executemany('INSERT OR IGNORE INTO release_reads VALUES (?,?)',
                           [(me,v) for v in versions])
        if db.total_changes:changed(self.server)
        self.reply(200,b'{}')

    def trail(self):
        # Short-lived outdoor presence must never bump game revisions or
        # overwrite an indoor activity, even on a second device.
        me=self.identity()
        if not me:return self.reply(401)
        try:
            size=int(self.headers.get('Content-Length','0'))
            if not 1<=size<=128:raise ValueError
            point=json.loads(self.rfile.read(size))
            if point is not None:
                if not isinstance(point,list) or len(point)!=3:raise ValueError
                x,y,gesture=point
                if any(type(i)!=int for i in point) or not (0<=x<=2160 and 0<=y<=1440 and (0<=gesture<=5 or 10<=gesture<=20)):raise ValueError
                point.append(time.time_ns()//1_000_000)
        except (ValueError,UnicodeError,TypeError):return self.reply(400)
        with self.server.signal:
            self.server.trails[me]=point
        changed(self.server)
        self.reply(200,b'{}')

    def status(self,write):
        me=self.identity()
        if not me:return self.reply(401)
        result=self.snapshot(me,write)
        if result is not None:self.reply(200,json.dumps(result).encode())

    def snapshot(self,me,write=False):
        choice=None
        new_action=False
        if write:
            try:
                length=int(self.headers.get('Content-Length','0'))
                if not 1<=length<=1024:raise ValueError
                data=json.loads(self.rfile.read(length))
                if isinstance(data,dict) and set(data)=={'duet','room','after'}:
                    if not (all(type(v) is int for v in data.values()) and 0<=data['duet']<3
                            and 0<=data['room']<5 and 0<=data['after']<2**53):raise ValueError
                    if not play.quickjs:return self.reply(503)
                    choice=data
                elif not isinstance(data,dict) or not {'name','pose'} <= set(data) <= {'name','pose','position'} or not isinstance(data['name'],str) or data['pose'] not in POSES[me]:raise ValueError
                if 'position' in data:
                    point=data['position']
                    if (not data['pose'].endswith('-idle') or not isinstance(point,list)
                            or len(point)!=3 or any(type(v) is not int for v in point)
                            or not (0<=point[0]<5 and 14<=point[1]<=86 and 62<=point[2]<=92)):
                        raise ValueError
                if not choice:
                    name=data['name'].strip();name.encode('utf-8')
                    if not 1<=len(name)<=8 or not name.isprintable():raise ValueError
            except (ValueError,TypeError,UnicodeError):return self.reply(400)
        with sqlite3.connect(self.server.db) as db:
            if write:
                # Serialize comparison and update, including simultaneous saves from two phones.
                db.execute('BEGIN IMMEDIATE')
            if write and not choice:
                previous=db.execute('SELECT pose FROM pets WHERE role=?',(me,)).fetchone()[0]
                db.execute('UPDATE pets SET name=?,pose=? WHERE role=?',(name,data['pose'],me))
                action=data['pose'].split('-')[1]
                new_action=action!=previous.split('-')[1]
                if new_action:
                    db.execute('UPDATE activity_starts SET started_ms=? WHERE role=?',
                               (time.time_ns()//1_000_000,me))
                db.execute('DELETE FROM room_positions WHERE role=?',(me,))
                if 'position' in data:
                    db.execute('INSERT INTO room_positions VALUES (?,?,?,?)',(me,*data['position']))
            if not db.in_transaction:db.execute('BEGIN')
            summary=chat.status(db,me)
            summary['calico']=calico.summary(db,me)
            summary['stickers']=db.execute('SELECT max(id) FROM stickers').fetchone()[0] or 0
            read=[v for v, in db.execute('SELECT version FROM release_reads WHERE role=?',(me,))]
            pair={p:{'name':n,'pose':s} for p,n,s in db.execute('SELECT role,name,pose FROM pets')}
            for role,room,x,y in db.execute('SELECT role,room,x,y FROM room_positions'):
                pair[role]['position']=[room,x,y]
            raw=db.execute('SELECT event FROM home_duet WHERE id=1').fetchone()[0]
            if write and play.quickjs:
                updated=encounter(pair,raw,me,choice)
                if choice and updated=='null':return self.reply(409)
                if updated!=raw:
                    db.execute('UPDATE home_duet SET event=? WHERE id=1',(updated,))
                    raw=updated
            if raw!='null':
                pair['duet']=json.loads(raw)
                pair['duetAge']=max(0,time.time_ns()//1_000_000-pair['duet']['at'])
            play_rev=db.execute('SELECT revision FROM arcade WHERE id=1').fetchone()[0]
            incoming=db.execute('SELECT MAX(id) FROM messages WHERE sender=? AND recalled=0',('dog' if me=='cat' else 'cat',)).fetchone()[0]
        if write and new_action and 'position' not in data:
            notifications.notify(self.server,me,'status',action)
        return {'me':me,'playRev':play_rev,'incoming':incoming or 0,
                'chat':summary,'readReleases':read,'mineAim':self.server.mine_aim,
                'trails':self.server.trails.copy(),**pair}
    def log_message(self,*args):pass

def changed(server,mine=None):
    with server.signal:
        server.mine_frame=dict(mine,previous=server.cursor) if mine else None
        server.cursor=secrets.token_hex(8)
        server.signal.notify_all()

def create(host,port,dbfile,*,managed=False):
    if managed:
        maintenance.snapshot(dbfile,upgrade=True)
    server=AppServer((host,port),Handler);server.db=dbfile
    server.push_slots=threading.BoundedSemaphore(3)
    server.activities={pose.split('-')[1] for poses in POSES.values() for pose in poses}
    server.mine_aim=None
    server.trails={'cat':None,'dog':None}
    server.mine_frame=None
    server.signal=threading.Condition()
    server.cursor=secrets.token_hex(8)
    server.memory_lock=threading.Lock()
    server.pet_diary_lock=threading.Lock()
    server.calico_lock=threading.Lock()
    server.calico_running=False
    server.sticker_importer=stickers.Importer()
    with sqlite3.connect(dbfile) as db:
        stickers.init(db)
        chat.init(db)
        calico.init(db)
        db.execute('CREATE TABLE IF NOT EXISTS release_reads(role TEXT, version TEXT, PRIMARY KEY(role, version))')
        memory.init(db)
        play.init(db)
        notifications.init(db)
        home_widget.init(db)
        db.execute('CREATE TABLE IF NOT EXISTS room_positions(role TEXT PRIMARY KEY, room INTEGER, x INTEGER, y INTEGER)')
        db.execute('CREATE TABLE IF NOT EXISTS home_duet(id INTEGER PRIMARY KEY CHECK(id=1),event TEXT NOT NULL)')
        db.execute("INSERT OR IGNORE INTO home_duet VALUES (1,'null')")
        db.execute('CREATE TABLE IF NOT EXISTS pets (role TEXT PRIMARY KEY, name TEXT, pose TEXT, token TEXT)')
        for p,n,pose in [('cat','土松','tusong-idle'),('dog','猪猪','pig-idle')]:
            new=db.execute('INSERT OR IGNORE INTO pets VALUES (?,?,?,?)',(p,n,pose,secrets.token_urlsafe(32)))
            if new.rowcount:
                db.execute('INSERT OR IGNORE INTO room_positions VALUES (?,3,?,79)',(p,33 if p=='cat' else 67))
        # Apply the couple's choice once. Later avatar changes must survive restarts.
        db.execute('CREATE TABLE IF NOT EXISTS home_upgrades (name TEXT PRIMARY KEY)')
        if db.execute("INSERT OR IGNORE INTO home_upgrades VALUES ('tusong-pig')").rowcount:
            for role,pet,old,new_name in [('cat','tusong','三花','土松'),('dog','pig','萨摩耶','猪猪')]:
                db.execute('''UPDATE pets SET pose=?||substr(pose,instr(pose,'-')),
                              name=CASE WHEN name=? THEN ? ELSE name END WHERE role=?''',
                           (pet,old,new_name,role))
        # Older homes did not record start times. Seed once, never on restart.
        db.execute('CREATE TABLE IF NOT EXISTS activity_starts(role TEXT PRIMARY KEY, started_ms INTEGER NOT NULL)')
        db.execute('INSERT OR IGNORE INTO activity_starts SELECT role,? FROM pets',
                   (time.time_ns()//1_000_000,))
        server.tokens=dict(db.execute('SELECT role,token FROM pets'))
    if managed:
        server.jobs=maintenance.start(server,lambda app:memory.hourly(app,changed),morning.dispatch)
    return server

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--host',default='127.0.0.1');parser.add_argument('--port',type=int,default=deployment.PORT)
    args=parser.parse_args();os.umask(0o077)
    folder=deployment.DATA;folder.mkdir(mode=0o700,exist_ok=True);server=create(args.host,args.port,folder/'presence.sqlite3',managed=True)
    for role,token in server.tokens.items():print(('土松' if role=='cat' else '猪猪')+f'专属链接：http://{args.host}:{server.server_port}/#join={token}',flush=True)
    if not play.quickjs:print('双人游乐场需要 quickjs-ng；请按 README 使用 .venv/bin/python3.11 启动。',flush=True)
    server.serve_forever()
