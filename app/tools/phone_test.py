"""Mac-only test launcher. The dashboard and any login URLs stay on the Mac."""
from contextlib import ExitStack
from datetime import datetime
import fcntl
from html import escape
import http.client
import json
import os
from pathlib import Path
import re
import signal
import sqlite3
import subprocess
import sys
import threading
import time

import segno

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import phone
import server
import deployment

HOME_DIR = deployment.DATA
PHONE = HOME_DIR / 'phone'
DB = HOME_DIR / 'presence.sqlite3'
PANEL = PHONE / '手机配对.html'
SOCKET = PHONE / 'node.sock'
CLI = ['tailscale', '--socket=' + str(SOCKET)]
HOST, PORT = '127.0.0.1', deployment.PORT


def dashboard(origin, tokens):
    day = int(time.time() // 86400)
    expires = datetime.fromtimestamp((day + 2) * 86400).strftime('%m 月 %d 日 %H:%M')
    cards = ''
    for role, name in [('cat', '三花猫'), ('dog', '萨摩耶')]:
        pin = phone.code(tokens[role], day)
        link = f'{origin}/?app=1#pair={pin}'
        qr = segno.make_qr(link, error='m').png_data_uri(scale=7, dark='#432e25')
        grouped = ' '.join(pin[i:i+4] for i in range(0,12,4))
        cards += f'''<section class="{role}"><b>{name}</b>
          <img src="{qr}" alt="{name}专属配对二维码"><strong>{grouped}</strong>
          <a href="{escape(link)}">右键复制{name}的专属链接</a></section>'''
    return f'''<!doctype html><html lang="zh-CN"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <meta name="referrer" content="no-referrer"><title>我们的小窝 · 手机配对</title>
    <style>
    body{{background:#faf6ee;color:#594339;font:16px/1.65 system-ui;text-align:center;margin:3vh auto;padding:12px;max-width:720px}}
    h1{{font:600 28px 'Songti SC',serif;margin:10px 0}} main{{display:flex;gap:18px;flex-wrap:wrap;justify-content:center;margin:22px 0}}
    section{{background:#f9e8d6;border-radius:28px;padding:20px;width:min(246px,74vw)}}.dog{{background:#e1ebda}}
    img{{width:95%;display:block;border-radius:18px;margin:12px auto}}b{{font-size:19px}}
    strong{{font:600 19px ui-monospace,monospace;display:block;letter-spacing:1px}}a{{color:#82483e;font-size:14px;display:inline-block;padding-top:12px}}
    small{{color:#785d50;display:block}}p{{margin:8px}}
    </style><h1>我们的小窝 · 手机配对</h1>
    <p>两台 iPhone 先连接同一个 Tailscale 私网，再用相机扫码。</p>
    <small>异地时，只把对应的专属链接私发给对方，在 Safari 打开。</small>
    <main>{cards}</main>
    <p>Safari → 分享 → 添加到主屏幕 → 添加</p>
    <small>配对码有效至 {expires}，已经配好的手机可继续使用。请勿公开此页。</small>
    <small>配对入口：{escape(origin)} · 保持 Mac 唤醒和手机测试运行。</small></html>'''


def local_service(stack):
    # Reuse the existing local app if it supports phone pairing.
    client = http.client.HTTPConnection(HOST, PORT, timeout=4)
    try:
        client.request('GET','/api/pair',headers={'Authorization':'Bearer install'})
        response = client.getresponse()
        if response.status != 200 or response.read() != b'{"me": null}':
            raise RuntimeError(f'{PORT} 已被占用。请先退出旧的小窝服务，再双击手机测试。')
    except ConnectionRefusedError:
        app = server.create(HOST,PORT,DB,managed=True)
        stack.callback(app.jobs.set)
        stack.callback(app.server_close)
        threading.Thread(target=app.serve_forever,daemon=True).start()
        stack.callback(app.shutdown)
        return app.tokens
    finally:
        client.close()
    with sqlite3.connect(DB.as_uri()+'?mode=ro',uri=True) as db:
        return dict(db.execute('SELECT role,token FROM pets'))


def stop(proc):
    if proc.poll() is None:
        proc.terminate()
        try:
            proc.wait(timeout=4)
        except subprocess.TimeoutExpired:
            proc.kill()
            proc.wait()


def start(stack, args, **opts):
    proc = subprocess.Popen(args, **opts)
    stack.callback(stop, proc)
    return proc


def show(path):
    subprocess.run(['open',str(path)],check=True)


def begin(stack, args):
    proc = start(stack, CLI + args, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    # Tailscale prints an interactive login or Serve consent link on first run.
    # Do not log it or open arbitrary URLs from CLI output.
    def prompts():
        for line in proc.stdout:
            url = line.strip()
            if re.fullmatch(r'https://login\.tailscale\.com/[^\s]+', url):
                print('请在浏览器里完成 Tailscale 登录或启用私网 HTTPS。',flush=True)
                show(url)
    threading.Thread(target=prompts,daemon=True).start()
    return proc


def status():
    result = subprocess.run(CLI+['status','--json'],capture_output=True,timeout=8)
    return json.loads(result.stdout) if result.returncode == 0 else {}


def run(stack):
    tokens = local_service(stack)
    daemon = start(stack,['tailscaled','--tun=userspace-networking','--statedir='+str(PHONE),
                          '--socket='+str(SOCKET),'--no-logs-no-support'],
                   stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    for _ in range(50):
        if daemon.poll() is not None:
            raise RuntimeError('小窝私网节点启动失败。请检查是否已在运行。')
        if SOCKET.exists() and status():
            break
        time.sleep(.2)
    else:
        raise RuntimeError('无法连接本机 Tailscale。')
    print('正在连接 Tailscale 私人网络…',flush=True)
    hostname = 'capp-preview' if deployment.DEV else 'capp-home'
    login = begin(stack,['up','--accept-dns=false','--accept-routes=false','--hostname='+hostname])
    if login.wait():
        raise RuntimeError('Tailscale 未完成登录，请检查网络后重试。')
    node = status()
    name = node.get('Self',{}).get('DNSName','').rstrip('.')
    if node.get('BackendState')!='Running' or not re.fullmatch(r'[a-z0-9.-]+\.ts\.net',name):
        raise RuntimeError('请在 Tailscale 控制台开启 MagicDNS 并确认设备在线，再试一次。')
    print('正在开启私网 HTTPS…',flush=True)
    serve = begin(stack,['serve','--https=443',f'http://{HOST}:{PORT}'])
    while True:
        time.sleep(1)
        if daemon.poll() is not None or serve.poll() is not None:
            raise RuntimeError('无法开启私网 HTTPS。请在 Tailscale 控制台检查 HTTPS Certificates 和 Serve 权限。')
        active = subprocess.run(CLI+['serve','status','--json'],capture_output=True,timeout=8)
        if active.returncode==0 and f'{name}:443' in active.stdout.decode():
            break
    print('小窝已连接。请保持 Mac 唤醒，按 Control+C 结束本次测试。',flush=True)
    last_day = None
    while daemon.poll() is None and serve.poll() is None:
        day = int(time.time() // 86400)
        if day != last_day:
            PANEL.write_text(dashboard('https://'+name,tokens), encoding='utf-8')
            if last_day is None:
                show(PANEL)
            last_day = day
        time.sleep(2)
    raise RuntimeError('Tailscale 已中断，请重新打开手机测试。')


def main():
    os.umask(0o077)
    PHONE.mkdir(parents=True,exist_ok=True)
    lock_path = PHONE/'launcher.lock'
    if sys.argv[1:]==['--stop']:
        holders = subprocess.run(['/usr/sbin/lsof','-t',str(lock_path)],capture_output=True,text=True)
        for pid in holders.stdout.split():
            cmd = subprocess.run(['ps','-p',pid,'-o','command='],capture_output=True,text=True)
            if cmd.stdout.strip().endswith(' -B app/tools/phone_test.py'):
                os.kill(int(pid),signal.SIGTERM)
                print('正在关闭手机测试。已配对的手机下次可继续使用。')
                return
        print('手机测试未运行。')
        return
    with lock_path.open('a') as lock, ExitStack() as stack:
        try:
            fcntl.flock(lock,fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            if PANEL.is_file():
                show(PANEL)
            else:
                print('小窝正在等待 Tailscale 登录或连接，请检查浏览器。')
            return
        PANEL.unlink(missing_ok=True)
        stack.callback(PANEL.unlink,missing_ok=True)
        run(stack)


if __name__=='__main__':
    for sig in (signal.SIGTERM,signal.SIGHUP):
        signal.signal(sig,lambda *_:sys.exit(0))
    try:
        main()
    except KeyboardInterrupt:
        print('已结束手机测试。')
    except RuntimeError as exc:
        sys.exit(str(exc))
