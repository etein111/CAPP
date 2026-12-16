"""Run with python3.11 -m unittest discover -s app. All data stays in a temporary database."""
import base64
from concurrent.futures import ThreadPoolExecutor
import http.client
import json
from pathlib import Path
import tempfile
import threading
import unittest

import server


class ChatTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path = Path(tmp.name) / 'chat.sqlite3'
        self.start_server()

    def start_server(self):
        self.app = server.create('127.0.0.1', 0, self.path)
        threading.Thread(target=self.app.serve_forever, args=(0.02,), daemon=True).start()

    def tearDown(self):
        self.app.shutdown()
        self.app.server_close()

    def call(self, role, path='/api/messages', data=None, expect=200):
        c = http.client.HTTPConnection(*self.app.server_address, timeout=5)
        token = self.app.tokens.get(role, 'invalid')
        try:
            method = 'PUT' if path == '/api/status' else 'POST'
            c.request('GET' if data is None else method, path,
                      body=None if data is None else json.dumps(data),
                      headers={'Authorization': 'Bearer ' + token, 'Content-Type':'application/json'})
            reply = c.getresponse()
            self.assertEqual(reply.status, expect)
            self.assertIn('no-store', reply.getheader('Cache-Control'))
            raw = reply.read()
            if expect == 200 and path.endswith(('/image','/thumb')):
                self.assertEqual(reply.getheader('Content-Type'), 'image/jpeg')
                return raw
            if raw:
                return json.loads(raw)
        finally:
            c.close()

    @staticmethod
    def draft(n, text='练字啦 🐾[拥抱]', image=None):
        return {'clientId': f'{n:032x}', 'text': text, 'image': image}

    def test_daily_poses_are_scoped_to_each_pet_and_survive_restart(self):
        status = '/api/status'
        for activity in ('sleep', 'eat', 'bath', 'toilet', 'cook', 'outing', 'hotpot', 'lesson',
                         'chores', 'miss', 'shopping', 'drowsy', 'subway', 'workout', 'cold'):
            for role, other, pet in [('cat', 'dog', 'cat'), ('dog', 'cat', 'samoyed')]:
                record = {'name': '小团子', 'pose': f'{pet}-{activity}'}
                self.call(role, status, record)
                self.assertEqual(self.call(other, status)[role], record)
                self.call(other, status, record, expect=400)
        self.tearDown()
        self.start_server()
        restored = self.call('cat', status)
        self.assertEqual(restored['cat']['pose'], 'cat-cold')
        self.assertEqual(restored['dog']['pose'], 'samoyed-cold')

    def test_shared_characters_do_not_swap_or_merge_players(self):
        status = '/api/status'
        tokens = self.app.tokens.copy()
        for look in ('pig', 'tusong'):
            for action in ('work', 'game', 'calligraphy', 'school', 'idle',
                           'sleep', 'eat', 'bath', 'toilet', 'cook', 'outing', 'hotpot', 'lesson',
                           'chores', 'miss', 'shopping', 'drowsy', 'subway', 'workout', 'cold'):
                pose = f'{look}-{action}'
                for role, name in [('cat', '芝麻'), ('dog', '米粒')]:
                    record = {'name': name, 'pose': pose}
                    self.assertEqual(self.call(role, status, record)[role], record)
                both = self.call('dog', status)
                self.assertEqual(both['cat'], {'name': '芝麻', 'pose': pose})
                self.assertEqual(both['dog'], {'name': '米粒', 'pose': pose})
        self.call('cat', status, {'name': '芝麻', 'pose': 'pig-work'})
        self.call('cat', status, {'name': '错误', 'pose': 'pig-unknown'}, expect=400)
        self.call('cat', status, {'name': '错误', 'role': 'dog', 'pose': 'pig-eat'}, expect=400)
        self.tearDown()
        self.start_server()
        self.assertEqual(tokens, self.app.tokens)
        both = self.call('dog', status)
        self.assertEqual(both['me'], 'dog')
        self.assertEqual(both['cat'], {'name': '芝麻', 'pose': 'pig-work'})
        self.assertEqual(both['dog'], {'name': '米粒', 'pose': 'tusong-cold'})

    def test_first_visit_retry_and_restart(self):
        self.assertEqual(self.call('cat'), {'items': [], 'more': False})
        data = self.draft(1)
        with ThreadPoolExecutor(2) as pool:
            a,b = pool.map(lambda _: self.call('cat',data=data), range(2))
        self.assertEqual(a,b)
        self.assertEqual(a['sender'], 'cat')
        self.assertEqual(a['text'], data['text'])
        self.assertEqual(self.call('dog','/api/status')['incoming'], a['id'])
        self.assertEqual(self.call('cat','/api/status')['incoming'], 0)
        # Independent devices can use the same nonce.
        reply = self.call('dog', data=self.draft(1,'收到[旺柴]'))
        tokens = self.app.tokens.copy()
        self.tearDown()
        self.start_server()
        self.assertEqual(tokens,self.app.tokens)
        self.assertEqual(self.call('cat')['items'],[a,reply])

    def test_history_directions(self):
        sent = [self.call('cat',data=self.draft(i,str(i))) for i in range(63)]
        page = self.call('dog')
        self.assertTrue(page['more'])
        self.assertEqual(page['items'],sent[-30:])
        earlier = self.call('dog', '/api/messages?before='+str(page['items'][0]['id']))
        self.assertEqual(earlier['items'],sent[3:33])
        later = self.call('dog', '/api/messages?after='+str(sent[1]['id']))
        self.assertTrue(later['more'])
        self.assertEqual(later['items'],sent[2:32])
        self.assertEqual(self.call('dog','/api/messages?after=63'),{'items':[], 'more':False})
        for invalid in ['after=','after=-1','after=1&before=7','before=8&before=9']:
            self.call('dog','/api/messages?'+invalid,expect=400)

    def test_photo_and_private_thread(self):
        jpeg = (Path(__file__).resolve().parents[1]/'design/home-scene-v1/idle.jpg').read_bytes()
        data = self.draft(2,'照片来啦',base64.b64encode(jpeg).decode())
        self.call('stranger',expect=401)
        # Authentication happens before reading large photo bodies.
        self.call('stranger',data=self.draft(3),expect=401)
        self.call('cat',data={**data, 'sender':'dog'},expect=400)
        row = self.call('dog',data=data)
        self.assertTrue(row['hasImage'])
        self.assertNotIn('image',self.call('cat')['items'][0])
        path = f"/api/messages/{row['id']}/image"
        self.call('stranger',path,expect=401)
        self.assertEqual(self.call('cat',path),jpeg)
        from io import BytesIO
        from PIL import Image
        thumb = path.replace('/image','/thumb')
        self.call('stranger',thumb,expect=401)
        with Image.open(BytesIO(self.call('cat',thumb))) as picture:
            self.assertLessEqual(max(picture.size),480)
            picture.verify()
        for bad in [self.draft(3,' '), self.draft(4,'x'*2001),self.draft(5,image='oops')]:
            self.call('cat',data=bad,expect=400)

    def test_receipts_only_advance_for_the_reader_and_survive_restart(self):
        for i in range(3):
            self.call('dog',data=self.draft(i))
        path='/api/messages/read'
        self.call('stranger',path,{'id':2},401)
        for invalid in (0, -1, True, 4, '1'):
            self.call('cat',path,{'id':invalid},400)
        self.assertEqual(self.call('cat','/api/status')['chat']['unread'],3)
        self.assertEqual(self.call('cat',path,{'id':2})['unread'],1)
        self.assertEqual(self.call('cat',path,{'id':1})['seen'],2)
        self.tearDown()
        self.start_server()
        self.assertEqual(self.call('dog','/api/status')['chat']['peerSeen'],2)
        self.assertEqual(self.call('cat','/api/status')['chat']['unread'],1)
        self.call('dog','/api/messages/recall',{'id':3})
        self.assertEqual(self.call('cat','/api/status')['chat']['unread'],0)

    def test_recall_scrubs_photo_quotes_memory_and_duplicate_retries(self):
        import sqlite3
        jpeg=(Path(__file__).resolve().parents[1]/'design/home-scene-v1/idle.jpg').read_bytes()
        draft=self.draft(1,'原始照片',base64.b64encode(jpeg).decode())
        original=self.call('cat',data=draft)
        reply=dict(self.draft(2,'好看'),replyTo=original['id'])
        self.assertEqual(self.call('dog',data=reply)['quote'],original)
        self.call('dog','/api/memory',{'op':'star','id':1})
        self.call('cat','/api/memory',{'op':'like','id':1})
        with sqlite3.connect(self.path) as db:
            db.execute("INSERT INTO memory_notes VALUES(1,'{}')")
            db.execute("INSERT INTO memory_diaries VALUES('2026-01-01','原始照片','[1,2]')")
        route='/api/messages/recall'
        self.call('dog',route,{'id':1},400)
        self.assertEqual(self.call('cat',route,{'id':1})['revision'],1)
        self.assertEqual(self.call('cat',route,{'id':1})['revision'],1)
        self.assertEqual(self.call('dog','/api/messages/recalled?after=0'),[[1,1]])
        self.call('dog','/api/messages/1/image',expect=404)
        self.call('dog','/api/messages/1/thumb',expect=404)
        self.call('dog',data=dict(self.draft(3),replyTo=1),expect=400)
        self.assertTrue(self.call('cat',data=draft)['recalled'])
        self.assertTrue(self.call('dog',data=reply)['quote']['recalled'])
        self.assertNotIn('原始照片',str(self.call('dog')))
        self.assertEqual([m['id'] for m in self.call('dog','/api/memory?after=0')['items']],[2])
        memory=self.call('cat','/api/memory')
        for key in ('notes','diaries','marks','likes'):
            self.assertFalse(memory[key])
        self.call('cat','/api/memory',{'op':'star','id':1},400)
        with sqlite3.connect(self.path) as db:
            db.execute('UPDATE messages SET sent_at=0 WHERE id=2')
        self.call('dog',route,{'id':2},409)
        self.assertEqual(self.call('cat')['items'][1]['text'],'好看')
