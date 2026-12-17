"""Paired surprise station: real requests, private gifts and a single wallet."""
from concurrent.futures import ThreadPoolExecutor
import http.client
import json
import sqlite3
import unittest

import home_widget
import test_chat


class StationTest(unittest.TestCase):
    setUp = test_chat.ChatTest.setUp
    tearDown = test_chat.ChatTest.tearDown
    start_server = test_chat.ChatTest.start_server
    call = test_chat.ChatTest.call
    draft = staticmethod(test_chat.ChatTest.draft)

    def act(self, *v, user='cat', op='station', expect=200):
        rev = self.call(user, '/api/play')['rev']
        return self.call(user, '/api/play', dict(op=op, v=v, rev=rev), expect)

    def test_claim_uses_thread_not_client_or_retry_count(self):
        self.call('cat', data=self.draft(1))
        self.call('cat', data=self.draft(1))
        self.call('dog', data=self.draft(1))
        self.call('dog', data=self.draft(2))
        self.call('dog', '/api/messages/recall', {'id': 3})
        self.act('claim', {'count': 15}, expect=400)
        self.call('dog', data=self.draft(3))
        self.assertEqual(self.act('claim')['station']['coins'], 14)
        self.act('claim', user='dog', expect=400)
        for n in range(2, 15):
            self.call('cat', data=self.draft(n))
        self.assertEqual(self.act('claim', user='dog')['station']['coins'], 22)
        self.act('claim', expect=400)
        with sqlite3.connect(self.path) as db:
            db.execute('UPDATE messages SET sent_at=sent_at-86400000')
        self.assertEqual(self.call('cat','/api/status')['chat']['talk']['count'], 0)

    def test_parcel_private_survives_restart_and_only_opens_once(self):
        secret = '第一场雪一起看'
        self.act('wrap', '   ', expect=400)
        view = self.act('wrap', secret)
        self.assertNotIn(secret, str(view))
        self.assertEqual(view['station']['coins'], 9)
        self.act('wrap', '第二份', expect=400)
        self.act('unwrap', expect=400)
        self.tearDown(); self.start_server()
        self.assertNotIn(secret, str(self.call('dog', '/api/play')))
        station = self.act('unwrap', user='dog')['station']
        self.assertEqual(station['log'][0]['note'], secret)
        self.assertEqual((station['coins'], len(station['album'])), (9, 1))
        self.act('unwrap', user='dog', expect=400)

    def test_same_wallet_race_and_mix_and_match(self):
        for pieces in [(13,0,0),(0,14,0),(0,0,13)]:
            self.act('dress',0,*pieces,op='life',expect=400)
        def buy(user):
            c=http.client.HTTPConnection(*self.app.server_address, timeout=5)
            try:
                c.request('POST','/api/play',json.dumps(dict(rev=0,op='station',v=['box',2])),
                          {'Authorization':'Bearer '+self.app.tokens[user]})
                return c.getresponse().status
            finally:
                c.close()
        with ThreadPoolExecutor(2) as clients:
            self.assertCountEqual(clients.map(buy,['cat','dog']),[200,409])
        w=self.call('dog','/api/play')['station']
        self.assertEqual((w['coins'],len(w['album'])),(3,1))
        self.act('box',2,expect=400)
        suit={20:13,21:14}[w['album'][0]]
        self.act('dress',0,suit,1,suit,op='life')
        self.act('dress',1,2,suit,suit,user='dog',op='life')
        self.tearDown(); self.start_server()
        self.assertEqual(self.call('dog','/api/play')['life']['looks'],[[suit,1,suit],[2,suit,suit]])
        self.assertNotEqual(home_widget.portrait('pig-idle',suit,suit,suit),home_widget.portrait('pig-idle',0,0,0))

    def test_migration_pity_crafting_tickets_and_six_complete_suits(self):
        self.act('feed',op='feed')
        with sqlite3.connect(self.path) as db:
            s=json.loads(db.execute('SELECT state FROM arcade').fetchone()[0])
            s.update(collection=[0,1,2,3,4],draws=4)
            db.execute('UPDATE arcade SET state=?',(json.dumps(s),))
        w=self.act('spin')['station']
        self.assertTrue(w['log'][0]['guarantee'])
        self.assertNotIn(w['log'][0]['item'],range(5))
        self.assertEqual(w['spins'],5)
        card=self.act('redeem',4)['cards'][0]
        self.act('redeem',4,expect=400)
        self.act(card['id'],'done',op='card')
        self.assertEqual(self.act(card['id'],'done',op='card',user='dog')['cards'][0]['status'],'done')
        self.act('craft',16,expect=400)
        with sqlite3.connect(self.path) as db:
            s=json.loads(db.execute('SELECT state FROM arcade').fetchone()[0])
            s['station'].update(coins=63,dust=4)
            db.execute('UPDATE arcade SET state=?',(json.dumps(s),))
        self.act('craft',16,expect=400)
        target=next(i for i in range(16) if i not in w['album'])
        self.assertEqual(self.act('craft',target)['station']['dust'],0)
        for series in range(3):
            self.act('box',series)
            state=self.act('box',series,user='dog')
            self.act('box',series,expect=400)
        self.assertEqual(state['station']['coins'],9)
        self.assertTrue(set(range(16,22)).issubset(state['station']['album']))
        self.assertTrue(all(i<6 for i in state['collection']))
        for suit in range(9,15):
            self.act('dress',0,suit,suit,suit,op='life')

    def test_bubbles_shared_draws_independent_choices_and_old_wallet(self):
        self.act('box',0)
        self.act('box',3,expect=400)  # only three coins left
        with sqlite3.connect(self.path) as db:
            state=json.loads(db.execute('SELECT state FROM arcade').fetchone()[0])
            wallet=state['station']
            suit=wallet['album'][0]
            wallet.pop('bubbles',None)
            wallet['tickets']=wallet['tickets'][:22]
            wallet['coins']=42
            db.execute('UPDATE arcade SET state=?',(json.dumps(state),))
        self.act('bubble',suit,expect=400)
        self.act('bubble',22,expect=400)
        self.act('craft',22,expect=400)
        first=self.act('box',3)['station']
        self.assertEqual(first['bubbles'],[None,None])
        self.assertEqual((first['coins'],first['log'][0]['coins']),(36,-6))
        a=first['log'][0]['item']
        self.act('bubble',a)
        self.act('bubble',a,0,user='dog',expect=400)
        self.assertEqual(self.act('bubble',a,user='dog')['station']['bubbles'],[a,a])
        for _ in range(5):
            w=self.act('box',3,user='dog')['station']
        self.assertEqual(sorted(w['album']),[suit,*range(22,28)])
        b=w['log'][0]['item']
        self.act('bubble',b,user='dog')
        self.act('box',3,expect=400)
        self.tearDown();self.start_server()
        for role in ('cat','dog'):
            w=self.call(role,'/api/play')['station']
            self.assertEqual((w['coins'],w['spins'],w['bubbles']),(6,0,[a,b]))
        self.assertEqual(self.act('bubble',None)['station']['bubbles'],[None,b])
