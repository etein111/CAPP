"""Contract for iOS enrollment and paired API access; no live Tailscale or AI."""
import http.client
import json
import time
import unittest
from urllib.parse import quote

import phone
import test_chat


class PhoneTest(unittest.TestCase):
    setUp = test_chat.ChatTest.setUp
    tearDown = test_chat.ChatTest.tearDown
    start_server = test_chat.ChatTest.start_server

    def call(self,path,auth='',cookie='',body=None,expect=200):
        c=http.client.HTTPConnection(*self.app.server_address,timeout=4)
        try:
            headers={'Cookie':cookie}
            if auth:
                headers['Authorization']='Bearer '+auth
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
