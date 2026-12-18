import base64
from concurrent.futures import ThreadPoolExecutor
from datetime import date,timedelta
import http.client
import json
import sqlite3
import unittest
from unittest.mock import patch

import deployment
import maintenance
import notifications
import test_chat


class Services(unittest.TestCase):
    setUp=test_chat.ChatTest.setUp
    tearDown=test_chat.ChatTest.tearDown
    start_server=test_chat.ChatTest.start_server
    call=test_chat.ChatTest.call
    draft=staticmethod(test_chat.ChatTest.draft)

    def test_release_notes_are_complete_and_newest_first(self):
        app=deployment.ROOT/'app'
        icons=(app/'keepsakes.svg').read_text(encoding='utf-8')
        previous=None
        for note in deployment.RELEASES:
            self.assertRegex(note['version'],r'^\d+\.\d+\.\d+$')
            current=tuple(map(int,note['version'].split('.')))
            published=date.fromisoformat(note['date'])
            if previous:
                self.assertLess(current,previous[0])
                self.assertLessEqual(published,previous[1])
            previous=(current,published)
            self.assertIn(f'id="{note["icon"]}"',icons)
            self.assertTrue(note['title'].strip())
            self.assertIsInstance(note['changes'],list)
            self.assertTrue(note['changes'] and all(line.strip() for line in note['changes']))

    def test_release_reads_are_private_persistent_and_do_not_change_chat_or_games(self):
        path='/api/releases/read'
        before=self.call('cat','/api/status')
        latest,older=deployment.VERSIONS[:2]
        self.call('stranger',path,[older],401)
        for data in ([],{'role':'dog','versions':[older]},[older,'unknown'],[None],[{}]):
            self.call('cat',path,data,400)
        self.assertEqual(self.call('cat','/api/status'),before)
        cursor=self.app.cursor
        self.call('cat',path,[older])
        self.assertNotEqual(cursor,self.app.cursor)
        cursor=self.app.cursor
        self.call('cat',path,[older])
        self.assertEqual(cursor,self.app.cursor)
        self.tearDown()
        self.start_server()
        self.assertEqual(self.call('cat','/api/status'),dict(before,readReleases=[older]))
        self.call('cat',path,[older,latest])
        self.assertCountEqual(self.call('cat','/api/status')['readReleases'],[latest,older])
        self.assertEqual(self.call('dog','/api/status')['readReleases'],[])

    def test_snapshot_includes_photos_and_identity_never_overwrites(self):
        image=b'\xff\xd8\xff'+b'photo-bytes'*10+b'\xff\xd9'
        self.call('cat',data=self.draft(1,'照片',base64.b64encode(image).decode()))
        upgrade=maintenance.snapshot(self.path,upgrade=True)
        target=self.path.with_name('restored.sqlite3')
        self.call('dog',data=self.draft(2))
        self.assertEqual(maintenance.snapshot(self.path,upgrade=True),upgrade)
        maintenance.copy_checked(upgrade,target)
        self.assertFalse(target.stat().st_mode&0o077)
        with self.assertRaises(FileExistsError):
            maintenance.copy_checked(upgrade,self.path)
        with sqlite3.connect(target) as db:
            self.assertEqual(db.execute('SELECT image FROM messages').fetchall(),[(image,)])
            self.assertEqual(dict(db.execute('SELECT role,token FROM pets')),self.app.tokens)
        for i in range(16):
            maintenance.snapshot(self.path,day=date(2026,1,1)+timedelta(days=i))
        self.assertEqual(len(list(upgrade.parent.glob('daily-*'))),14)
        self.assertTrue(upgrade.exists())

    def test_authenticated_changes_after_commit_and_restart(self):
        self.call('stranger','/api/changes',expect=401)
        first=self.call('dog','/api/changes')
        self.assertEqual(first['version'],deployment.VERSION)
        def listen():
            client=http.client.HTTPConnection(*self.app.server_address,timeout=3)
            try:
                client.request('GET','/api/changes',headers={
                    'Authorization':'Bearer '+self.app.tokens['dog'],'X-Cursor':first['cursor']})
                return json.loads(client.getresponse().read())['cursor']
            finally:
                client.close()
        with ThreadPoolExecutor(1) as pool:
            peer=pool.submit(listen)
            self.call('cat',data=self.draft(1))
            self.assertNotEqual(first['cursor'],peer.result())
            self.assertEqual(self.call('dog','/api/status')['incoming'],1)
        self.tearDown();self.start_server()
        self.assertNotEqual(self.call('cat','/api/changes')['cursor'],peer.result())

    def test_changes_status_is_scoped_to_the_requesting_role(self):
        self.call('cat',data=self.draft(1))
        self.call('cat','/api/releases/read',[deployment.VERSIONS[0]])
        self.assertNotIn('status',self.call('cat','/api/changes'))
        for role in ('cat','dog'):
            with self.subTest(role=role):
                client=http.client.HTTPConnection(*self.app.server_address,timeout=3)
                self.addCleanup(client.close)
                client.request('GET','/api/changes',headers={
                    'Authorization':'Bearer '+self.app.tokens[role],'X-With-Status':'1'})
                response=client.getresponse()
                self.assertIn('no-store',response.getheader('Cache-Control'))
                snapshot=json.loads(response.read())['status']
                self.assertEqual(snapshot,self.call(role,'/api/status'))
                self.assertEqual(snapshot['chat']['unread'],int(role=='dog'))

    def subscribe(self):
        point=self.call('cat','/api/push')['publicKey']
        self.assertEqual(self.call('dog','/api/push')['publicKey'],point)
        sub=dict(endpoint='https://web.push.apple.com/fake',keys={'auth':'A'*22,'p256dh':point})
        self.call('dog','/api/push',dict(op='subscribe',subscription=sub))
        return sub

    def test_push_filter_and_opt_out(self):
        self.call('stranger','/api/push',expect=401)
        sub=self.subscribe()
        for endpoint in ['https://web.push.apple.com.example.org/x','http://web.push.apple.com/fake',
                         'https://127.0.0.1/x','https://web.push.apple.com@localhost/x']:
            self.call('dog','/api/push',dict(op='subscribe',subscription=dict(sub,endpoint=endpoint)),400)
        self.call('dog','/api/push',dict(op='unsubscribe',subscription=sub))
        with sqlite3.connect(self.path) as db:
            self.assertFalse(db.execute('SELECT endpoint FROM subscriptions').fetchall())

    def test_status_push_is_per_device_opt_in_and_only_for_a_new_action(self):
        sub=self.subscribe()
        request=dict(op='subscribe',subscription=sub)
        self.assertEqual(self.call('dog','/api/push',request)['alerts'],{'messages':True,'actions':[]})
        for bad in ({'actions':['bogus']},{'actions':'miss'},{'messages':1},{'actions':[{}]}):
            self.call('dog','/api/push',dict(request,alerts=bad),400)
        chosen={'messages':False,'actions':['miss','idle']}
        self.call('dog','/api/push',dict(request,alerts=chosen))
        # The second phone keeps only chat & invites. Neither it nor the
        # sender's own phone should receive the status event.
        other=dict(sub,endpoint=sub['endpoint']+'2')
        own=dict(sub,endpoint=sub['endpoint']+'3')
        self.call('dog','/api/push',dict(request,subscription=other))
        self.call('cat','/api/push',dict(request,subscription=own,alerts=chosen))
        self.tearDown();self.start_server()
        self.assertEqual(self.call('dog','/api/push',request)['alerts'],chosen)
        jobs=[]
        with patch.object(notifications,'deliver',side_effect=lambda _,rows,event:jobs.append((rows,event))):
            def save(pose,**data):
                self.call('cat','/api/status',{'name':'栗子','pose':pose,**data})
            with ThreadPoolExecutor(2) as pool:
                list(pool.map(save,['cat-miss','cat-miss']))
            save('tusong-miss',name='小栗子')
            save('tusong-idle',position=[1,32,73])
            save('tusong-shopping')
            self.call('cat',data=self.draft(1))
            notifications.notify(self.app,'cat','invite')
            for _ in range(3):
                self.assertTrue(self.app.push_slots.acquire(timeout=2))
            for _ in range(3):self.app.push_slots.release()
            self.assertEqual(len(jobs),3)
            delivered={event['kind']:([row[0] for row in rows],event) for rows,event in jobs}
            self.assertEqual(delivered['status'],([sub['endpoint']],{'kind':'status','action':'miss'}))
            for kind in ('chat','invite'):
                self.assertEqual(delivered[kind][0],[other['endpoint']])
            self.call('dog','/api/push',dict(request,alerts={'actions':[]}))
            save('cat-miss')
            for _ in range(3):self.assertTrue(self.app.push_slots.acquire(timeout=2))
            self.assertEqual(len(jobs),3)

    def test_push_encryption_retry_deduplication_and_gone(self):
        self.subscribe()
        from requests import Response
        response=Response()
        response.status_code=410
        response._content=b'gone'
        jobs=[]
        deliver=notifications.deliver
        with patch.object(notifications,'deliver',side_effect=lambda *a:jobs.append(a)):
            for _ in range(2):
                self.call('cat',data=self.draft(1,'只有小窝里看得见'))
            self.call('dog',data=self.draft(2))
            for _ in range(3):
                self.assertTrue(self.app.push_slots.acquire(timeout=1))
        self.assertEqual(len(jobs),1)
        with patch('requests.Session.post',return_value=response) as send:
            deliver(*jobs[0])
            send.assert_called_once()
            self.assertNotIn('只有小窝里看得见',str(send.call_args))
            self.assertIn('aes128gcm',str(send.call_args))
        with sqlite3.connect(self.path) as db:
            self.assertIsNone(db.execute('SELECT endpoint FROM subscriptions').fetchone())
        self.assertEqual(len(self.call('dog')['items']),2)
