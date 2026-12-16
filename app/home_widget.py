"""Read-only iPhone status widget. No browser identity is exported to Scriptable."""
import hashlib
import json
import re
import secrets
import sqlite3
import time


def init(db):
    db.execute('''CREATE TABLE IF NOT EXISTS widget_keys (
        role TEXT PRIMARY KEY, ticket TEXT, expires INTEGER, credential TEXT)''')


def digest(value):
    return hashlib.sha256(value.encode('ascii')).hexdigest()


def request(handler, action):
    # A fresh ticket does not disable a working widget until the new install succeeds.
    if action in ('issue', 'revoke'):
        role = handler.identity()
        if not role:
            return handler.reply(401)
        with sqlite3.connect(handler.server.db) as db:
            if action == 'revoke':
                db.execute('DELETE FROM widget_keys WHERE role=?', (role,))
                result = {'revoked': True}
            else:
                ticket = secrets.token_urlsafe(24)
                db.execute('''INSERT INTO widget_keys(role,ticket,expires) VALUES(?,?,?)
                              ON CONFLICT(role) DO UPDATE SET
                              ticket=excluded.ticket,expires=excluded.expires''',
                           (role, digest(ticket), int(time.time()) + 600))
                result = {'ticket': ticket}
        return handler.reply(200, json.dumps(result).encode())

    auth = handler.headers.get('Authorization', '')
    if action == 'pair':
        match = re.fullmatch(r'WidgetPair ([\w-]{32})', auth, re.ASCII)
        if not match:
            return handler.reply(401)
        key = secrets.token_urlsafe(32)
        with sqlite3.connect(handler.server.db) as db:
            # Single atomic update: two concurrent redemptions cannot both succeed.
            changed = db.execute('''UPDATE widget_keys SET ticket=NULL, expires=NULL,
                                    credential=? WHERE ticket=? AND expires>?''',
                                 (digest(key), digest(match[1]), int(time.time())))
        if changed.rowcount != 1:
            return handler.reply(401)
        return handler.reply(200, json.dumps({'key': key}).encode())

    match = re.fullmatch(r'Widget ([\w-]{43})', auth, re.ASCII)
    if not match:
        return handler.reply(401)
    with sqlite3.connect(handler.server.db) as db:
        me = db.execute('SELECT role FROM widget_keys WHERE credential=?',
                        (digest(match[1]),)).fetchone()
        if not me:
            return handler.reply(401)
        pair = {role: {'name': name, 'pose': pose}
                for role, name, pose in db.execute('SELECT role,name,pose FROM pets')}
    handler.reply(200, json.dumps({'me': me[0], **pair}).encode())
