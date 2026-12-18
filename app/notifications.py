"""Private, opt-in Web Push. No message text or identities in the payload."""
import base64
import chat
import json
import re
import sqlite3
import threading
from urllib.parse import urlsplit

try:
    from pywebpush import Vapid, webpush, WebPushException
    from cryptography.hazmat.primitives import serialization
    from cryptography.hazmat.primitives.asymmetric import ec
    import requests
except ImportError:
    webpush = None


def init(db):
    db.execute('CREATE TABLE IF NOT EXISTS push_keys(id INTEGER PRIMARY KEY, pem BLOB)')
    db.execute('CREATE TABLE IF NOT EXISTS subscriptions(endpoint TEXT PRIMARY KEY, role TEXT, record TEXT)')


def keypair(db):
    row = db.execute('SELECT pem FROM push_keys WHERE id=1').fetchone()
    if not row:
        key = Vapid()
        key.generate_keys()
        db.execute('INSERT OR IGNORE INTO push_keys VALUES(1,?)',(key.private_pem(),))
        row = db.execute('SELECT pem FROM push_keys WHERE id=1').fetchone()
    return Vapid.from_pem(row[0])


def decode(text, size):
    if not isinstance(text,str) or not re.fullmatch('[a-zA-Z0-9_-]+',text):
        raise ValueError
    data=base64.urlsafe_b64decode(text+'='*(-len(text)%4))
    if len(data)!=size:
        raise ValueError
    return data


def subscription(data):
    endpoint=data['endpoint']
    if not isinstance(endpoint,str) or len(endpoint)>2048 or not endpoint.isascii() or not endpoint.isprintable():
        raise ValueError
    parts=urlsplit(endpoint)
    if (parts.scheme!='https' or not parts.path.startswith('/') or
        parts.netloc not in {'web.push.apple.com','fcm.googleapis.com','updates.push.services.mozilla.com'}):
        raise ValueError
    auth,point=data['keys']['auth'],data['keys']['p256dh']
    decode(auth,16)
    ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(),decode(point,65))
    return dict(endpoint=endpoint,keys=dict(auth=auth,p256dh=point))


def preferences(db, role, sub, options, activities):
    # Legacy subscriptions retain chat + invitations. Registering again on
    # startup must not reset an individual phone's opt-in or role.
    alerts={'messages':True,'actions':[]}
    db.execute('BEGIN IMMEDIATE')
    row=db.execute('SELECT record FROM subscriptions WHERE endpoint=? AND role=?',
                   (sub['endpoint'],role)).fetchone()
    if row:
        stored=json.loads(row[0])
        if stored['keys']==sub['keys']:
            alerts.update(stored.get('alerts',{}))
    if not isinstance(options,dict) or set(options)-set(alerts)-{'morning'}:
        raise ValueError
    alerts.update(options)
    actions=alerts['actions']
    if (type(alerts.get('morning',False)) is not bool or type(alerts['messages']) is not bool or not isinstance(actions,list)
            or len(actions)>len(activities) or not set(actions)<=activities
            or len(set(actions))!=len(actions)):
        raise ValueError
    return alerts


def request(handler, write):
    role=handler.identity()
    if not role:
        return handler.reply(401)
    if not webpush:
        return handler.reply(503)
    try:
        with sqlite3.connect(handler.server.db) as db:
            if not write:
                point=keypair(db).public_key.public_bytes(serialization.Encoding.X962,
                                                          serialization.PublicFormat.UncompressedPoint)
                result={'publicKey':base64.urlsafe_b64encode(point).rstrip(b'=').decode()}
            else:
                size=int(handler.headers.get('Content-Length','0'))
                if not 1<=size<=4096:
                    return handler.reply(413)
                data=json.loads(handler.rfile.read(size))
                sub=subscription(data['subscription'])
                result={'ok':True}
                if data['op']=='subscribe':
                    alerts=preferences(db,role,sub,data.get('alerts',{}),handler.server.activities)
                    result['alerts']=alerts
                    db.execute('INSERT OR REPLACE INTO subscriptions VALUES(?,?,?)',
                               (sub['endpoint'],role,json.dumps(dict(sub,alerts=alerts))))
                    db.execute('''DELETE FROM subscriptions WHERE role=? AND rowid NOT IN
                        (SELECT rowid FROM subscriptions WHERE role=? ORDER BY rowid DESC LIMIT 5)''',(role,role))
                elif data['op']=='unsubscribe':
                    db.execute('DELETE FROM subscriptions WHERE role=? AND endpoint=?',(role,sub['endpoint']))
                else:
                    raise ValueError
    except (ValueError, TypeError, KeyError, RecursionError):
        return handler.reply(400)
    handler.reply(200,json.dumps(result).encode())


def deliver(path, rows, event):
    if not webpush or not rows:
        return
    with sqlite3.connect(path) as db:
        key=keypair(db)
    sent=set()
    with requests.Session() as session:
        session.max_redirects=0
        for endpoint,record in rows:
            try:
                status=event['kind']=='status'
                webpush(subscription(json.loads(record)),data=json.dumps(event),vapid_private_key=key,
                        vapid_claims={'sub':'mailto:etein111@users.noreply.github.com'},
                        timeout=8,ttl=120 if status else 3600,requests_session=session,
                        headers={'Topic':'little-home-status'} if status else None)
                sent.add(endpoint)
            except WebPushException as error:
                if getattr(error.response,'status_code',None) in (404,410):
                    with sqlite3.connect(path) as db:
                        db.execute('DELETE FROM subscriptions WHERE endpoint=? AND record=?',(endpoint,record))
            except (ValueError,requests.RequestException,OSError):
                continue
    return sent


def notify(server, sender, kind='chat', action=None):
    if not webpush:
        return
    try:
        with sqlite3.connect(server.db,timeout=.2) as db:
            peer='dog' if sender=='cat' else 'cat'
            event={'kind':kind}
            if kind=='chat':
                event['unread']=chat.status(db,peer)['unread']
                if not event['unread']:return
            if kind=='status':
                current=db.execute('SELECT pose FROM pets WHERE role=?',(sender,)).fetchone()[0]
                if current.split('-')[1]!=action:return
                event['action']=action
            rows=[]
            for endpoint,record in db.execute('SELECT endpoint,record FROM subscriptions WHERE role=?',(peer,)):
                alerts=json.loads(record).get('alerts',{})
                enabled=action in alerts.get('actions',[]) if kind=='status' else alerts.get('messages',True)
                if enabled:rows.append((endpoint,record))
    except sqlite3.Error:
        return
    if rows and server.push_slots.acquire(blocking=False):
        def task():
            try:
                deliver(server.db,rows,event)
            finally:
                server.push_slots.release()
        threading.Thread(target=task,daemon=True).start()
