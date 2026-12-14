"""Optional two-device status server. No external packages; tokens are private bearer links."""
import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json, mimetypes, os, secrets, sqlite3
from pathlib import Path
from urllib.parse import urlsplit

APP=Path(__file__).resolve().parent
POSES={'cat':('cat-work','cat-game','cat-idle'),'dog':('samoyed-calligraphy','samoyed-school','samoyed-idle')}
FILES={'/':APP/'index.html', **{'/'+f:APP/f for f in ['status.js','status.css','session.js','app.css','app.js','apartment.js','apartment.webp','game-desk.webp','game-computer.webp','work-desk.webp','ink-desk.webp']}}
for choices in POSES.values():
    for k in choices:
        FILES['/motion/'+k+'.webp']=APP/'motion'/(k+'.webp')
        FILES['/design/pet-states-v1/'+k+'.png']=APP.parent/'design'/'pet-states-v1'/(k+'.png')
FILES['/home.png']=APP/'home.png'

class Handler(BaseHTTPRequestHandler):
    def reply(self,code,body=b'',mime='application/json; charset=utf-8'):
        self.send_response(code);self.send_header('Content-Type',mime);self.send_header('Content-Length',str(len(body)))
        self.send_header('Cache-Control','no-store' if mime.startswith('application/json') else 'no-cache');self.send_header('Referrer-Policy','no-referrer');self.send_header('X-Content-Type-Options','nosniff');self.end_headers();self.wfile.write(body)
    def do_GET(self):
        path=urlsplit(self.path).path
        if path=='/api/status':return self.status(False)
        f=FILES.get(path)
        if not f or not f.is_file():return self.reply(404)
        mime=mimetypes.guess_type(f.name)[0] or 'application/octet-stream'
        self.reply(200,f.read_bytes(),mime+'; charset=utf-8' if mime.startswith('text/') else mime)
    def do_PUT(self):
        if self.path!='/api/status':return self.reply(404)
        self.status(True)
    def status(self,write):
        auth=self.headers.get('Authorization','')
        me=next((p for p,k in self.server.tokens.items() if secrets.compare_digest(auth.encode(),('Bearer '+k).encode())),None)
        if not me:return self.reply(401)
        if write:
            try:
                length=int(self.headers.get('Content-Length','0'))
                if not 1<=length<=1024:raise ValueError
                data=json.loads(self.rfile.read(length))
                if not isinstance(data,dict) or set(data)!={'name','pose'} or not isinstance(data['name'],str) or data['pose'] not in POSES[me]:raise ValueError
                name=data['name'].strip();name.encode('utf-8')
                if not 1<=len(name)<=8 or not name.isprintable():raise ValueError
            except (ValueError,TypeError,UnicodeError):return self.reply(400)
        with sqlite3.connect(self.server.db) as db:
            if write:db.execute('UPDATE pets SET name=?,pose=? WHERE role=?',(name,data['pose'],me))
            pair={p:{'name':n,'pose':s} for p,n,s in db.execute('SELECT role,name,pose FROM pets')}
        self.reply(200,json.dumps({'me':me,**pair}).encode())
    def log_message(self,*args):pass

def create(host,port,dbfile):
    server=ThreadingHTTPServer((host,port),Handler);server.db=dbfile
    with sqlite3.connect(dbfile) as db:
        db.execute('CREATE TABLE IF NOT EXISTS pets (role TEXT PRIMARY KEY, name TEXT, pose TEXT, token TEXT)')
        for p,n in [('cat','三花'),('dog','萨摩耶')]:
            db.execute('INSERT OR IGNORE INTO pets VALUES (?,?,?,?)',(p,n,POSES[p][0],secrets.token_urlsafe(32)))
        server.tokens=dict(db.execute('SELECT role,token FROM pets'))
    return server

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--host',default='127.0.0.1');parser.add_argument('--port',type=int,default=8787)
    args=parser.parse_args();os.umask(0o077)
    folder=Path.home()/'.capp';folder.mkdir(mode=0o700,exist_ok=True);server=create(args.host,args.port,folder/'presence.sqlite3')
    for role,token in server.tokens.items():print(('三花' if role=='cat' else '萨摩耶')+f'专属链接：http://{args.host}:{server.server_port}/#join={token}',flush=True)
    server.serve_forever()
