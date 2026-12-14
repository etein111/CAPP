"""One couple, one chronological thread. Attachments never enter history responses."""
import base64
import json
import re
import time
from urllib.parse import parse_qs

PAGE = 30
MAX_IMAGE = 1_500_000
FIELDS = 'id, sender, sent_at, body, image IS NOT NULL'


def init(db):
    db.execute('''CREATE TABLE IF NOT EXISTS messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sender TEXT NOT NULL CHECK(sender IN ('cat','dog')),
        client_id TEXT NOT NULL, sent_at INTEGER NOT NULL,
        body TEXT NOT NULL, image BLOB,
        UNIQUE(sender, client_id))''')
    db.execute('CREATE INDEX IF NOT EXISTS messages_sender ON messages(sender, id)')


def encode(row):
    seq, sender, sent_at, text, image = row
    return dict(id=seq, sender=sender, sentAt=sent_at, text=text, hasImage=bool(image))


def history(db, query):
    params = parse_qs(query, strict_parsing=True, keep_blank_values=True) if query else {}
    if not params:
        key, cursor = 'before', 2**63 - 1
    else:
        if len(params) != 1 or not set(params) <= {'before', 'after'}:
            raise ValueError
        key, values = next(iter(params.items()))
        if len(values) != 1 or not re.fullmatch('[0-9]{1,18}', values[0]):
            raise ValueError
        cursor = int(values[0])
    direction = 'id > ? ORDER BY id ASC' if key == 'after' else 'id < ? ORDER BY id DESC'
    rows = db.execute(f'SELECT {FIELDS} FROM messages WHERE {direction} LIMIT ?',
                      (cursor, PAGE + 1)).fetchall()
    items = [encode(row) for row in rows[:PAGE]]
    if key == 'before':
        items.reverse()
    return dict(items=items, more=len(rows) > PAGE)


def send(db, sender, raw):
    data = json.loads(raw)
    if not isinstance(data, dict) or set(data) != {'clientId', 'text', 'image'}:
        raise ValueError
    nonce, text, image = data['clientId'], data['text'], data['image']
    if not isinstance(nonce, str) or not re.fullmatch('[0-9a-f]{32}', nonce):
        raise ValueError
    if not isinstance(text, str) or len(text) > 2000 or '\x00' in text:
        raise ValueError
    text = text.strip()
    text.encode('utf-8')
    if image is not None:
        if not isinstance(image, str):
            raise ValueError
        image = base64.b64decode(image, validate=True)
        if not (20 < len(image) <= MAX_IMAGE and image.startswith(b'\xff\xd8\xff') and image.endswith(b'\xff\xd9')):
            raise ValueError
    elif not text:
        raise ValueError
    # A retried request may have committed even if the sender lost the response.
    db.execute('''INSERT INTO messages(sender, client_id, sent_at, body, image)
                  VALUES (?,?,?,?,?) ON CONFLICT(sender, client_id) DO NOTHING''',
               (sender, nonce, time.time_ns() // 1_000_000, text, image))
    return encode(db.execute(f'SELECT {FIELDS} FROM messages WHERE sender=? AND client_id=?',
                             (sender, nonce)).fetchone())
