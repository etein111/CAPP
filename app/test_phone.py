"""Contract for iOS enrollment and paired API access; no live Tailscale or AI."""
import base64
import http.client
import json
import sqlite3
import time
import unittest
from unittest.mock import patch
from urllib.parse import quote

import deployment
import phone
import server
import test_chat


class PhoneTest(unittest.TestCase):
    setUp = test_chat.ChatTest.setUp
    tearDown = test_chat.ChatTest.tearDown
    start_server = test_chat.ChatTest.start_server

    def call(self,path,auth='',cookie='',body=None,expect=200,*,scheme='Bearer'):
        c=http.client.HTTPConnection(*self.app.server_address,timeout=4)
        try:
            headers={'Cookie':cookie}
            if auth:
                headers['Authorization']=scheme+' '+auth
            c.request('POST' if body is not None else 'GET',path,body,headers)
            r=c.getresponse()
            self.assertEqual(r.status,expect)
            if path.startswith('/api/'):
                self.assertIn('no-store',r.getheader('Cache-Control'))
            return r.read(),r.headers
        finally:
            c.close()

    def enroll(self,role):
        pin=phone.code(self.app.tokens[role],int(time.time()//86400))
        data,headers=self.call('/api/pair','install',body=pin)
        self.assertEqual(json.loads(data)['me'],role)
        value=headers['Set-Cookie']
        for flag in ('HttpOnly','Secure','SameSite=Lax'):
            self.assertIn(flag,value)
        self.assertNotIn(self.app.tokens[role],value)
        return value.split(';')[0]

    def test_paired_home_screen_after_restart(self):
        cat,dog=self.enroll('cat'),self.enroll('dog')
        msg=json.dumps(test_chat.ChatTest.draft(1,'到家了'))
        self.call('/api/messages','phone-cat',cat,msg)
        self.tearDown()
        self.start_server()
        identity,_=self.call('/api/pair','install',dog)
        self.assertEqual(json.loads(identity)['me'],'dog')
        for route in ('/api/messages','/api/memory?after=0'):
            result,_=self.call(route,'phone-dog',dog)
            row=json.loads(result)['items'][0]
            self.assertEqual((row['sender'],row['text']),('cat','到家了'))
        self.call('/api/play','phone-dog',dog)
        self.call('/api/status','phone-cat',cat)

    def test_cookie_does_not_authorize_implicit_or_wrong_role_requests(self):
        cat=self.enroll('cat')
        for auth,cookie in [('',cat),('phone-dog',cat),('phone-cat',''),('phone-cat',cat+'X')]:
            self.call('/api/messages',auth,cookie,expect=401)
        expired=phone.code(self.app.tokens['dog'],int(time.time()//86400)-2)
        _,headers=self.call('/api/pair','install',cat,expired,401)
        self.assertIsNone(headers.get('Set-Cookie'))
        self.call('/api/pair',body=expired,expect=401)
        self.call('/api/pair','install',body='x',expect=400)

    def test_preview_and_live_pairing_can_coexist_on_same_hostname(self):
        from phone_preview import PreviewHandler
        live=self.enroll('cat')
        self.app.RequestHandlerClass=PreviewHandler
        self.call('/api/status','phone-cat',live,expect=401)
        self.call('/api/status','phone-dog',expect=401)
        preview=self.enroll('dog')
        self.assertTrue(preview.startswith('capp_preview_device='))
        both=live+'; '+preview
        for role in ('cat','dog'):
            body,_=self.call('/api/status','phone-'+role,both)
            self.assertEqual(json.loads(body)['me'],role)
        self.assertEqual(json.loads(self.call('/manifest.webmanifest')[0])['name'],'小窝测试版')
        self.assertIn(b'preview-bar',self.call('/')[0])
        self.app.RequestHandlerClass=server.Handler
        self.call('/api/status','phone-dog',preview,expect=401)
        self.call('/api/status','phone-dog',both,expect=401)
        self.call('/api/status','phone-cat',both)
        self.assertNotIn(b'preview-bar',self.call('/')[0])

    def ticket(self,role):
        raw,_=self.call('/api/widget/issue','phone-'+role,self.enroll(role),body='')
        return json.loads(raw)['ticket']

    def redeem(self,ticket,expect=200):
        raw,_=self.call('/api/widget/pair',ticket,body='',expect=expect,scheme='WidgetPair')
        return json.loads(raw)['key'] if raw else None

    def test_widget_can_only_read_names_and_poses(self):
        self.call('/api/widget/issue',body='',expect=401)
        self.call('/api/widget/issue','phone-dog',self.enroll('cat'),body='',expect=401)
        ticket=self.ticket('cat')
        key=self.redeem(ticket)
        self.redeem(ticket,401)
        self.call('/api/widget',ticket,scheme='Widget',expect=401)
        self.call('/api/widget',key,expect=401)
        for path in ('/api/messages','/api/status','/api/changes','/api/play','/api/memory'):
            self.call(path,key,scheme='Widget',expect=401)
            self.call(path,key,expect=401)
        for action in ('issue','revoke'):
            self.call('/api/widget/'+action,key,scheme='Widget',body='',expect=401)
        test_chat.ChatTest.call(self,'dog','/api/status',{'pose':'pig-work','name':'桃子'})
        self.tearDown()
        self.start_server()
        raw,_=self.call('/api/widget',key,scheme='Widget')
        data=json.loads(raw)
        self.assertEqual(set(data),{'me','cat','dog'})
        self.assertEqual(data['me'],'cat')
        self.assertEqual(set(data['cat']),{'name','pose'})
        self.assertEqual(data['dog'],{'name':'桃子','pose':'pig-work'})
        for role in ('cat','dog'):
            self.call('/design/pet-states-v1/'+data[role]['pose']+'.png')
        template,_=self.call('/widget-script.js')
        for secret in (key,ticket,*self.app.tokens.values()):
            self.assertNotIn(secret.encode(),template+raw)

    def test_widget_durations_follow_actions_across_migration_and_restarts(self):
        key = self.redeem(self.ticket('dog'))
        def snapshot():
            raw, _ = self.call('/api/widget?portraits=1&duration=1', key, scheme='Widget')
            return json.loads(raw)

        def save(seconds, pose, name='栗子', **extra):
            with patch('server.time.time_ns', return_value=seconds*10**9):
                test_chat.ChatTest.call(self, 'cat', '/api/status', dict(name=name,pose=pose,**extra))

        self.tearDown()
        with sqlite3.connect(self.path) as db:
            db.execute('DROP TABLE activity_starts')
        with patch('server.time.time_ns', return_value=1000*10**9):
            self.start_server()
        initial = snapshot()
        self.assertEqual([initial[r]['since'] for r in ('cat','dog')], [1000000]*2)
        save(1010,'cat-work')
        working = snapshot()
        self.assertEqual(working['cat']['since'],1010000)
        self.assertIn('png',working['cat'])
        save(1020,'cat-work','松饼')
        save(1030,'tusong-work','松饼')
        self.assertEqual(snapshot()['cat']['since'],1010000)
        # Both changes happen between widget reads.
        save(1040,'tusong-game')
        save(1050,'tusong-work')
        self.assertEqual(snapshot()['cat']['since'],1050000)
        save(1060,'tusong-idle',position=[3,33,79])
        save(1070,'tusong-idle',position=[3,45,79])
        self.tearDown()
        self.start_server()
        final = snapshot()
        self.assertEqual(final['cat']['since'],1060000)
        self.assertEqual(final['dog'],initial['dog'])

    def test_live_widget_tracks_wardrobe_without_pose_change(self):
        key = self.redeem(self.ticket('cat'))
        path = '/api/widget?portraits=1&t=123'
        self.call(path, expect=401)

        def snapshot():
            raw, _ = self.call(path, key, scheme='Widget')
            data = json.loads(raw)
            for role in ('cat', 'dog'):
                self.assertEqual(set(data[role]), {'name', 'pose', 'png'})
                self.assertTrue(base64.b64decode(data[role]['png']).startswith(b'\x89PNG'))
            return data

        before = snapshot()
        def starts():
            raw, _ = self.call('/api/widget?duration=1', key, scheme='Widget')
            return json.loads(raw)
        original = starts()
        play = test_chat.ChatTest.call
        for look in ([7, 7, 7], [7, 6, 7], [7, 6, 8], [3, 6, 8], [0, 0, 0]):
            rev = play(self, 'dog', '/api/play')['rev']
            play(self, 'dog', '/api/play', dict(rev=rev, op='life', v=['dress', 1, *look]))
            after = snapshot()
            self.assertEqual(before['cat'], after['cat'])
            self.assertEqual(before['dog']['pose'], after['dog']['pose'])
            self.assertNotEqual(before['dog']['png'], after['dog']['png'])
            before = after
        self.assertEqual(starts(), original)

    def test_shared_activities_have_matching_motion_clothing_and_widget_layers(self):
        from PIL import Image
        import home_widget
        for pet in ('cat','samoyed','tusong','pig'):
            for action in ('chores','miss','shopping','drowsy','subway','cold','workout'):
                pose=f'{pet}-{action}'
                with self.subTest(pose=pose):
                    with Image.open(server.FILES[f'/design/pet-states-v1/{pose}.png']) as art:
                        self.assertEqual(art.size,(576,576))
                    grid=server.FILES[f'/motion/{pose}.rig'].read_bytes()
                    with Image.open(server.FILES[f'/motion/{pose}.webp']) as loop:
                        self.assertTrue(loop.is_animated)
                        self.assertEqual(grid[1],loop.n_frames)
                        self.assertEqual(len(grid),6+1250*loop.n_frames)
                        self.assertEqual(loop.info['loop'],0)
                    self.assertNotEqual(home_widget.portrait(pose,0,0,0),
                                        home_widget.portrait(pose,7,7,7))

    def test_entry_does_not_reuse_previous_release_scripts(self):
        for path in ('/', '/?app=1', '/?app=1&v=1.8.3'):
            entry, headers = self.call(path)
            self.assertIn('no-store', headers['Cache-Control'])
            for asset in ('app.js', 'phone.css', 'releases.js', 'session.js'):
                url = asset + '?v=' + deployment.VERSION
                self.assertIn(url.encode(), entry)
                self.call('/' + url)

    def test_worker_and_all_boot_assets_agree_on_the_release(self):
        import re
        entry,_=self.call('/?app=1')
        script,_=self.call('/sw.js')
        self.assertIn(("const release='"+deployment.VERSION+"'").encode(),script)
        files=re.findall(r'(?:src|href)="([\w-]+\.(?:js|css)(?:\?[^"]+)?)"',entry.decode())
        self.assertIn('app.js?v='+deployment.VERSION,files)
        for url in files:
            self.assertTrue(url.endswith('?v='+deployment.VERSION))
            data,headers=self.call('/'+url)
            self.assertEqual(headers['X-Capp-Version'],deployment.VERSION)
            self.assertTrue(data)
        self.call('/boot-missing.js',expect=404)

    @patch.object(deployment, 'DEV', False)
    def test_static_cache_variants(self):
        import gzip
        url = '/status.js?v=' + deployment.VERSION
        plain, headers = self.call(url)
        self.assertIn('immutable', headers['Cache-Control'])
        self.assertNotIn('immutable', self.call('/status.js?v=old')[1]['Cache-Control'])
        self.assertIn('no-store', self.call('/api/version')[1]['Cache-Control'])
        self.assertEqual('no-cache', self.call('/sw.js')[1]['Cache-Control'])
        for accept, zipped in [('br, gzip', True), ('gzip;q=0', False)]:
            c = http.client.HTTPConnection(*self.app.server_address, timeout=4)
            try:
                c.request('GET', url, headers={'Accept-Encoding': accept})
                res = c.getresponse()
                body = res.read()
                self.assertEqual(res.getheader('Vary'), 'Accept-Encoding')
                self.assertEqual(res.getheader('Content-Encoding') == 'gzip', zipped)
                self.assertEqual(gzip.decompress(body) if zipped else body, plain)
                self.assertEqual(res.getheader('ETag') != headers['ETag'], zipped)
            finally:
                c.close()

    def test_widget_expiry_replacement_and_independent_revocation(self):
        first=self.redeem(self.ticket('cat'))
        other=self.redeem(self.ticket('dog'))
        ticket=self.ticket('cat')
        with patch('home_widget.time.time',return_value=time.time()+601):
            self.redeem(ticket,401)
        self.call('/api/widget',first,scheme='Widget')
        updated=self.redeem(self.ticket('cat'))
        self.call('/api/widget',first,scheme='Widget',expect=401)
        self.call('/api/widget',updated,scheme='Widget')
        pending=self.ticket('cat')
        self.call('/api/widget/revoke','phone-cat',self.enroll('cat'),body='')
        self.redeem(pending,401)
        self.call('/api/widget',updated,scheme='Widget',expect=401)
        self.call('/api/widget',other,scheme='Widget')

    def test_pwa_entry_is_public_but_contains_no_pairing_data(self):
        raw,headers=self.call('/manifest.webmanifest')
        self.assertEqual(headers['Content-Type'],'application/manifest+json')
        manifest=json.loads(raw)
        self.assertEqual(manifest['display'],'standalone')
        self.assertEqual(manifest['start_url'],'/?app=1')
        for path in [manifest['start_url'],'/icon-180.png','/sw.js','/offline.html',
                     *[icon['src'] for icon in manifest['icons']]]:
            data,_=self.call(path)
            self.assertTrue(data)
            for token in self.app.tokens.values():
                self.assertNotIn(token.encode(),data+raw)
        for path in ('/phone.py','/tools/phone_test.py',quote('/手机配对.html')):
            self.call(path,expect=404)
