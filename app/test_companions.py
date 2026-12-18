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

    def test_shared_trips_relay_and_once_only_rewards(self):
        self.act('adopt',0,'米糕');self.act('adopt',1,'糯米')
        self.act('invitePet',0,0)
        self.act('joinPet',0,0,expect=400)
        self.act('explore',0,0,None,False,expect=400)
        duo=self.act('joinPet',0,0,role='dog')['companions']
        self.assertTrue(duo['cards'][0]['family'])
        self.assertEqual(duo['bag'][2],3)
        self.act('joinPet',0,0,role='dog',expect=400)
        self.act('invitePet',0,1,expect=400)
        self.act('pairPets',0,1,0)
        self.act('pairPets',1,0,0,expect=400)
        self.act('explore',0,0,1,False,expect=400)
        self.act('pairPets',1,0,2)
        c=self.act('explore',0,0,1,True)['companions']
        trip=c['pets'][0]['trip'];key=trip['serial']
        self.assertEqual(trip,c['pets'][1]['trip'])
        self.act('detour',1,key,1,role='dog')
        self.act('detour',0,key,0,expect=400)
        self.act('feed',0,expect=400)
        self.act('collect',1,key,expect=400)
        with sqlite3.connect(self.path) as db:
            state=json.loads(db.execute('select state from arcade').fetchone()[0])
            for pet in state['companions']['pets'][:2]:
                self.assertEqual(pet['trip']['choice'],1)
                pet['trip']['end']-=60001
            db.execute('update arcade set state=?',(json.dumps(state),))
        got=self.act('collect',1,key,role='dog')['companions']
        self.assertGreaterEqual(sum(got['bag']),sum(c['bag'])+2)
        self.assertEqual(got['cards'][0]['ids'],[0,1])
        for pet in got['pets'][:2]:
            self.assertNotIn('trip',pet);self.assertEqual(pet['destinations'],[0])
        self.act('collect',0,key,expect=400)
        self.assertTrue(self.act('pin',0,got['cards'][0]['serial'])['companions']['cards'][0]['pinned'])

    def test_postbox_attachment_auth_and_diary_privacy(self):
        import base64, http.client, io
        from unittest.mock import patch
        from PIL import Image
        def get(role,serial,status):
            conn=http.client.HTTPConnection(*self.app.server_address,timeout=3)
            try:
                conn.request('GET','/api/pet-media/'+str(serial),headers={'Authorization':'Bearer '+self.app.tokens.get(role,'no')})
                res=conn.getresponse();self.assertEqual(res.status,status);return res.read()
            finally:
                conn.close()
        self.act('adopt',2,'幼崽')
        data=io.BytesIO();Image.new('RGB',(800,640)).save(data,format='JPEG')
        src='data:'+'image/jpeg;base64,'+base64.b64encode(data.getvalue()).decode()
        self.act('letter',2,'秘密',1,'photo:1',expect=400)
        self.act('letter',2,'秘密',1,'data:audio/webm;base64,AA==',expect=400)
        sent=self.act('letter',2,'秘密',1,src)
        rev=sent['rev'];msg=sent['companions']['post'][0]
        self.assertEqual(msg['media'],'photo:'+str(rev))
        get('invalid',rev,401);get('dog',rev,404)
        self.assertEqual(Image.open(io.BytesIO(get('cat',rev,200))).size,(480,384))
        self.assertNotIn('text',self.call('dog','/api/play')['companions']['post'][0])
        self.act('openLetter',2,msg['serial'],expect=400)
        opened=self.act('openLetter',2,msg['serial'],role='dog')['companions']
        self.assertEqual(opened['bag'][1],2);get('dog',rev,200)
        self.act('openLetter',2,msg['serial'],role='dog',expect=400)
        clip=bytes.fromhex('1a45dfa3')+b'test'
        voice=self.act('letter',2,'',None,'data:audio/webm;base64,'+base64.b64encode(clip).decode(),role='dog')
        self.assertEqual(get('dog',voice['rev'],200),clip)
        with patch('memory.api_key',return_value='mock'),patch('memory.complete',return_value={'text':'我送了封信。'}) as complete:
            saved=self.act('saveDay',2,'ai')['companions']['cards'][0]
            self.assertTrue(saved['ai']);self.assertEqual(saved['text'],'我送了封信。')
            self.assertNotIn('秘密',repr(complete.call_args));self.assertNotIn('base64',repr(complete.call_args))
            self.act('saveDay',2,'ai',expect=400);complete.assert_called_once()
        self.act('adopt',3,'棉花');self.act('pet',3)
        with patch('memory.api_key',return_value=''):
            self.assertIn('我是棉花',self.act('saveDay',3,'ai')['companions']['cards'][0]['text'])

    def test_training_gear_and_loot(self):
        self.act('adopt',0,'米糕')
        self.act('train',0,8,[0,1],expect=400)
        self.act('perform',0,8,expect=400)
        for role in ['cat','dog']:
            c=self.act('train',0,8,[0,1]*4,role=role)['companions'];self.assertEqual(c['pets'][0]['skills'][8],1)
        self.act('perform',0,8)
        a=self.act('decorate',0,0,1);b=self.act('decorate',0,0,2)
        self.assertEqual(a['stars'],b['stars'])
        self.act('refill',0);self.act('refill',0,expect=400)
        self.act('wear',0,5,expect=400)
        c=self.act('surprise',0)['companions'];self.assertIn(c['pets'][0]['style'],c['styles'])
