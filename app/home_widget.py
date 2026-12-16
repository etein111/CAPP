"""Read-only iPhone status widget. No browser identity is exported to Scriptable."""
import base64
from functools import lru_cache
import hashlib
from io import BytesIO
from pathlib import Path
import json
import re
import secrets
import sqlite3
import time
from urllib.parse import parse_qs, urlsplit


@lru_cache(maxsize=32)
def portrait(pose, head, body, sparkle):
    """Compose the current closet, including mixed outfits, at widget scale."""
    from PIL import Image  # Other features can still start before dependencies are updated.
    if not re.fullmatch('[a-z]+-[a-z]+', pose):
        raise ValueError('Invalid pose')
    with Image.open(Path(__file__).parent / 'widget-art' / (pose + '.webp')) as atlas:
        size = atlas.height // (4 if pose.endswith('-idle') else 3)

        def tile(row, col):
            return atlas.crop((col*size, row*size, (col+1)*size, (row+1)*size))

        image = tile(0, body)
        if head:
            image.alpha_composite(tile(3 if body >= 5 and pose.endswith('-idle') else 1, head))
        if sparkle:
            image.alpha_composite(tile(2, sparkle))
    out = BytesIO()
    image.save(out, 'PNG')
    return base64.b64encode(out.getvalue()).decode('ascii')


def dressed(pair, life):
    # Same role-indexed slots and legacy blind-box override as Living.look.
    for i, role in enumerate(('cat', 'dog')):
        look = list(life.get('looks', [[0]*3, [0]*3])[i])
        if life.get('worn', [False, False])[i]:
            look[i] = 4
        try:
            pair[role]['png'] = portrait(pair[role]['pose'], *look)
        except (ImportError, OSError):  # Keep live status even if artwork is missing.
            pass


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
        db.execute('BEGIN')
        me = db.execute('SELECT role FROM widget_keys WHERE credential=?',
                        (digest(match[1]),)).fetchone()
        if not me:
            return handler.reply(401)
        pair = {role: {'name': name, 'pose': pose}
                for role, name, pose in db.execute('SELECT role,name,pose FROM pets')}
        # Keep old installs compatible; read the action and its start in one snapshot.
        query = parse_qs(urlsplit(handler.path).query)
        if query.get('duration') == ['1']:
            for role, started in db.execute('SELECT role,started_ms FROM activity_starts'):
                pair[role]['since'] = started
        images = query.get('portraits') == ['1']
        if images:
            raw, = db.execute('SELECT state FROM arcade WHERE id=1').fetchone()
    if images:
        dressed(pair, json.loads(raw or '{}').get('life', {}))
    handler.reply(200, json.dumps({'me': me[0], **pair}).encode())
