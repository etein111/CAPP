"""Two-device pet care: ownership, shared inventory and old-save upgrades."""
import json
import sqlite3
import unittest

import test_chat


class CompanionTest(unittest.TestCase):
    setUp = test_chat.ChatTest.setUp
    tearDown = test_chat.ChatTest.tearDown
    start_server = test_chat.ChatTest.start_server
    call = test_chat.ChatTest.call

    def read(self):
        return self.call('cat', '/api/play')

    def act(self, *v, role='cat', op='companion', expect=200, rev=None):
        if rev is None:
            rev=self.read()['rev']
        return self.call(role, '/api/play', dict(op=op, v=v, rev=rev), expect)

    def test_both_players_share_a_pet_but_not_the_same_walk_or_duplicate_gifts(self):
        a=self.act('adopt',0,'云朵')
        self.act('adopt',0,'另一个',role='dog',expect=400)
        self.act('follow',0,role='dog',expect=400)
        self.act('fetch',0,expect=400)
        b=self.act('brush',0)
        self.act('pet',0,role='dog',rev=a['rev'],expect=409)
        self.assertEqual(b['companions']['pets'][0]['xp'],4)
        c=self.act('pet',0,role='dog')
        self.assertEqual(sum(c['companions']['bag']),10)
        self.assertEqual(c['life']['xp'],[1,1])
        d=self.act('pet',0,role='dog')
        self.assertEqual(d['companions']['bag'],c['companions']['bag'])
        self.assertEqual(d['companions']['pets'][0]['xp'],6)
        self.act('adopt',2,'吐司',role='dog')
        self.tearDown();self.start_server()
        self.assertEqual(self.read()['companions']['follow'],[0,2])
        self.act('follow',0)
        self.assertEqual(self.act('follow',0,role='dog')['companions']['follow'],[None,0])

    def test_full_needs_refuse_waste_and_malformed_commands_never_spend_stars(self):
        self.act('adopt',3,'云朵')
        self.act('use',3,0)
        self.act('pet',3);self.act('pet',3)
        initial=self.read()
        for v in [('use',3,0),('buy',-1),('buy','0'),('use',3,9),('name',3,'  '),('toString',3),('play',-1)]:
            self.act(*v,expect=400)
        self.assertEqual(self.read(),initial)
        bought=self.act('buy',3)
        self.assertEqual(bought['stars'],initial['stars']-3)
        used=self.act('use',3,3,role='dog')['companions']
        expected=bought['companions']['bag'].copy()
        expected[3]-=1
        expected[used['log'][0]['bonus']]+=1
        self.assertEqual(used['bag'],expected)

    def test_elapsed_time_level_cap_next_day_and_blind_box_bonus(self):
        initial=self.act('box',1,op='station')
        self.assertEqual(sum(initial['companions']['bag']),10)
        self.assertEqual(len(initial['station']['album']),1)
        self.act('adopt',2,'年糕')
        for op in ['play','feed','nap','pet','brush','fetch','play']:
            latest=self.act(op,2)
        self.assertEqual(latest['companions']['pets'][2]['xp'],14)
        self.assertEqual(sum(latest['companions']['bag']),11)
        self.act('play',2,role='dog');self.act('brush',2,role='dog')
        with sqlite3.connect(self.path) as db:
            state=json.loads(db.execute('select state from arcade').fetchone()[0]);pet=state['companions']['pets'][2]
            self.assertEqual(pet['xp'],18)
            pet['at']-=7*86400000;pet['daily']['day']='2000-01-01'
            db.execute('update arcade set state=?',(json.dumps(state),))
        self.act('play',2,expect=400)
        back=self.act('feed',2)['companions']['pets'][2]
        self.assertEqual(back['values'],[30,0,0,0]);self.assertEqual(back['xp'],20)
        self.assertEqual(back['days'],2)
        self.act('nap',2);self.act('play',2)

    def test_meeting_is_shared_without_awarding_care_and_explicit_walk_is_exclusive(self):
        adopted=self.act('adopt',1,'团团',2)['companions']
        self.assertEqual(adopted['pets'][1]['arrival'],2)
        for point in ([5,50,72],[1,8,71],[1,50,100],[0,50,80,0],None):
            self.act('meet',1,point,expect=400)
        self.act('meet',1,[2,46,76],role='dog')
        met=self.read()['companions']
        self.assertEqual(met['log'],adopted['log'])
        self.assertEqual(met['pets'][1]['stay']['point'],[2,46,76])
        self.assertEqual(met['pets'][1]['counts'],[0,0])
        fed=self.act('feed',1,[2,46,76])['companions']['pets'][1]
        self.assertEqual(fed['xp'],4)
        walk=self.act('lead',1,role='dog')['companions']
        self.assertEqual(walk['walk'],[False,True])
        self.assertNotIn('stay',walk['pets'][1])
        self.act('lead',1,expect=400)
        self.act('meet',1,[3,32,78],expect=400)
        released=self.act('lead',1,[3,32,78],role='dog')['companions']
        self.assertEqual(released['walk'],[False,False])
        self.assertEqual(released['pets'][1]['stay']['point'],[3,32,78])
