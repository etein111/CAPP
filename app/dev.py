"""Run on loopback only. Development and disposable previews cannot load live data."""
import argparse
import json
import os
from pathlib import Path
import sqlite3
import tempfile
import threading
import urllib.request
import webbrowser

os.environ['CAPP_ENV']='development'
import deployment
import server


def links(url,tokens):
    print('开发小窝 · 本机体验',url+'?preview=1',flush=True)
    for role,token in tokens.items():
        print(('三花' if role=='cat' else '萨摩耶')+'测试标签页：'+url+'#join='+token,flush=True)


def launch(folder,port,temporary,show):
    url=f'http://127.0.0.1:{port}/'
    try:
        app=server.create('127.0.0.1',port,folder/'presence.sqlite3',managed=not temporary)
    except OSError:
        if temporary:
            raise
        with urllib.request.urlopen(url+'api/version',timeout=3) as res:
            if not json.load(res).get('dev'):
                raise RuntimeError('开发端口被其他程序占用。')
        with sqlite3.connect((folder/'presence.sqlite3').as_uri()+'?mode=ro',uri=True) as db:
            links(url,dict(db.execute('SELECT role,token FROM pets')))
        if show:
            webbrowser.open(url+'?preview=1')
        return
    url=f'http://127.0.0.1:{app.server_port}/'
    links(url,{} if temporary else app.tokens)
    if show:
        threading.Timer(.3,webbrowser.open,args=(url+'?preview=1',)).start()
    try:
        app.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        if not temporary:
            app.jobs.set()
        app.server_close()


if __name__=='__main__':
    os.umask(0o077)
    cli=argparse.ArgumentParser()
    cli.add_argument('--open',action='store_true')
    cli.add_argument('--temporary',action='store_true')
    args=cli.parse_args()
    if args.temporary:
        with tempfile.TemporaryDirectory() as tmp:
            launch(Path(tmp),0,True,args.open)
    else:
        deployment.DATA.mkdir(exist_ok=True,mode=0o700)
        launch(deployment.DATA,deployment.PORT,False,args.open)
