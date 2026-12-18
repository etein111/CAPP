"""One couple, one chronological thread. Attachments never enter history responses."""
import base64
import json
import re
import time
from urllib.parse import parse_qs

PAGE = 30
MAX_IMAGE = 1_500_000
FIELDS = 'id, sender, sent_at, body, image IS NOT NULL, reply_to, recalled, sticker'
RECALL_MS = 120_000


def init(db):
    db.execute('''CREATE TABLE IF NOT EXISTS messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sender TEXT NOT NULL CHECK(sender IN ('cat','dog')),
        client_id TEXT NOT NULL, sent_at INTEGER NOT NULL,
        body TEXT NOT NULL, image BLOB,
        UNIQUE(sender, client_id))''')
    db.execute('CREATE INDEX IF NOT EXISTS messages_sender ON messages(sender, id)')
    columns = {r[1] for r in db.execute('PRAGMA table_info(messages)')}
    if 'sticker' not in columns:
        db.execute('ALTER TABLE messages ADD COLUMN sticker INTEGER REFERENCES stickers(id)')
    if 'reply_to' not in columns:
        db.execute('ALTER TABLE messages ADD COLUMN reply_to INTEGER REFERENCES messages(id)')
    if 'recalled' not in columns:
        db.execute('ALTER TABLE messages ADD COLUMN recalled INTEGER NOT NULL DEFAULT 0')
    db.execute('CREATE INDEX IF NOT EXISTS recall_order ON messages(recalled) WHERE recalled>0')
    db.execute('CREATE INDEX IF NOT EXISTS daily_messages ON messages(sent_at) WHERE recalled=0')
    db.execute('CREATE TABLE IF NOT EXISTS chat_reads(role TEXT PRIMARY KEY, through_id INTEGER NOT NULL)')


def today(db):
    now = time.time()
    start = (int((now + 28800) // 86400) * 86400 - 28800) * 1000
    count = db.execute('SELECT count(*) FROM (SELECT 1 FROM messages WHERE recalled=0 '
                       'AND sent_at>=? AND sent_at<? LIMIT 15)', (start, start+86400000)).fetchone()[0]
    return dict(day=time.strftime('%Y-%m-%d', time.gmtime(now+28800)), count=count)


def status(db, me):
    peer = 'dog' if me == 'cat' else 'cat'
    reads = dict(db.execute('SELECT role,through_id FROM chat_reads'))
    seen = reads.get(me, 0)
    unread = db.execute('SELECT count(*) FROM messages WHERE sender=? AND id>? AND recalled=0',
                        (peer, seen)).fetchone()[0]
    return dict(seen=seen, peerSeen=reads.get(peer, 0), unread=unread, talk=today(db),
                latest=db.execute('SELECT max(id) FROM messages').fetchone()[0] or 0,
                revision=db.execute('SELECT max(recalled) FROM messages WHERE recalled>0').fetchone()[0] or 0)


def valid_id(i):
    return type(i) is int and 0 < i < 2**63


def action(db, me, op, raw):
    data = json.loads(raw)
    if not isinstance(data, dict) or set(data) != {'id'} or not valid_id(data['id']):
        raise ValueError
    i = data['id']
    db.execute('BEGIN IMMEDIATE')
    msg = db.execute('SELECT sender,sent_at,recalled FROM messages WHERE id=?',(i,)).fetchone()
    if not msg:
        raise ValueError
    if op == 'read':
        db.execute("""INSERT INTO chat_reads VALUES(?,?) ON CONFLICT(role) DO UPDATE
                      SET through_id=excluded.through_id WHERE through_id<excluded.through_id""", (me,i))
    elif op == 'recall' and msg[0] == me:
        if not msg[2]:
            if time.time_ns() // 1_000_000 - msg[1] > RECALL_MS:
                raise TimeoutError
            # Keep the original id and nonce for references and idempotent retries.
            rev = status(db, me)['revision'] + 1
            db.execute("UPDATE messages SET body='',image=NULL,sticker=NULL,reply_to=NULL,recalled=? WHERE id=?",(rev,i))
            for table in ('memory_marks','memory_likes','memory_notes'):
                db.execute(f'DELETE FROM {table} WHERE id=?',(i,))
            forget_source(db,i)
    else:
        raise ValueError
    return status(db, me)


def forget_source(db,i):
    import memory_context
    memory_context.invalidate(db)
    for table in ('memory_diaries','morning_papers'):
        db.execute(f'DELETE FROM {table} WHERE EXISTS (SELECT 1 FROM json_each(sources) WHERE value=?)',(i,))


def encode(row, db=None):
    seq, sender, sent_at, text, image, reply_to, recalled, sticker = row
    item = dict(id=seq, sender=sender, sentAt=sent_at, text=text, hasImage=bool(image))
    if sticker and not recalled:item['sticker']=sticker
    if recalled:
        item['recalled'] = True
    elif reply_to and db is not None:
        # Resolve a single level on demand. No second copy of private text or images.
        item['quote'] = encode(db.execute(f'SELECT {FIELDS} FROM messages WHERE id=?',(reply_to,)).fetchone())
        item['quote']['text'] = item['quote']['text'][:120]
    return item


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
    items = [encode(row, db) for row in rows[:PAGE]]
    if key == 'before':
        items.reverse()
    return dict(items=items, more=len(rows) > PAGE)


def send(db, sender, data):
    if not isinstance(data, dict) or set(data) - {'replyTo','sticker','webSearch'} != {'clientId', 'text', 'image'}:
        raise ValueError
    if type(data.get('webSearch',False)) is not bool:
        raise ValueError
    nonce, text, image = data['clientId'], data['text'], data['image']
    if not isinstance(nonce, str) or not re.fullmatch('[0-9a-f]{32}', nonce):
        raise ValueError
    if not isinstance(text, str) or len(text) > 2000 or '\x00' in text:
        raise ValueError
    text = text.strip()
    text.encode('utf-8')
    sticker=data.get('sticker')
    if 'sticker' in data:
        if (not valid_id(sticker) or text or image is not None or
                not db.execute('SELECT 1 FROM stickers WHERE id=?',(sticker,)).fetchone()):
            raise ValueError
    elif image is not None:
        if not isinstance(image, str):
            raise ValueError
        image = base64.b64decode(image, validate=True)
        if not (20 < len(image) <= MAX_IMAGE and image.startswith(b'\xff\xd8\xff') and image.endswith(b'\xff\xd9')):
            raise ValueError
    elif not text:
        raise ValueError
    reply = data.get('replyTo')
    db.execute('BEGIN IMMEDIATE')
    # Resolve a retry before checking whether the quoted message was since withdrawn.
    existing = db.execute(f'SELECT {FIELDS} FROM messages WHERE sender=? AND client_id=?',
                          (sender, nonce)).fetchone()
    if existing:
        return encode(existing, db)
    if reply is not None and (not valid_id(reply) or not db.execute(
            'SELECT 1 FROM messages WHERE id=? AND recalled=0', (reply,)).fetchone()):
        raise ValueError
    db.execute('''INSERT INTO messages(sender, client_id, sent_at, body, image, reply_to, sticker)
                  VALUES (?,?,?,?,?,?,?)''',
               (sender, nonce, time.time_ns() // 1_000_000, text, image, reply, sticker))
    return encode(db.execute(f'SELECT {FIELDS} FROM messages WHERE sender=? AND client_id=?',
                             (sender, nonce)).fetchone(), db)


def thumbnail(data):
    # Decode only authenticated messages. Never persist a second photo or EXIF.
    from io import BytesIO
    from PIL import Image, ImageOps
    try:
        with Image.open(BytesIO(data), formats=['JPEG']) as image:
            if max(image.size) > 4096:
                raise ValueError('photo dimensions')
            image.draft('RGB', (480, 480))
            image.thumbnail((480, 480), Image.Resampling.LANCZOS)
            buf = BytesIO()
            ImageOps.exif_transpose(image).convert('RGB').save(buf, 'JPEG', quality=78)
            return buf.getvalue()
    except (Image.DecompressionBombError, OSError) as exc:
        raise ValueError('invalid photo') from exc
