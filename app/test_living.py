"""Two authenticated phones, restarts, stale edits and redemption invariants."""
import unittest
import json
import sqlite3
from concurrent.futures import ThreadPoolExecutor
import test_chat


class Household(unittest.TestCase):
    setUp=test_chat.ChatTest.setUp
    tearDown=test_chat.ChatTest.tearDown
    start_server=test_chat.ChatTest.start_server
    call=test_chat.ChatTest.call

    def action(self,role,*args,expect=200):
        rev=self.call(role,'/api/play')['rev']
        return self.call(role,'/api/play',dict(rev=rev,op='life',v=args),expect)

    def test_interactions_growth_and_inventory(self):
        self.action('dog','mail',3,'',expect=400)
        mail=self.action('cat','mail',2,'放在你书桌上啦')['life']['mail'][0]
        self.action('cat','read',mail['id'],expect=400)
        self.assertTrue(self.action('dog','read',mail['id'])['life']['mail'][0]['seen'])
        self.action('cat','mail',0,'')
        self.action('cat','snack')
        self.action('cat','snack',expect=400)
        home=self.action('dog','snack')
        self.assertEqual((home['stars'],home['life']['xp']),(18,[4,2]))
        self.action('dog','buy',3,expect=400)
        self.action('dog','buy',8,expect=400)
        self.action('dog','place',0,1,expect=400)
        self.action('dog','wear',0,expect=400)
        self.action('dog','buy',0)
        self.action('cat','buy',0,expect=400)
        self.action('cat','place',0,1)
        self.action('dog','place',0,0)
        self.action('dog','weather',3)
        self.tearDown();self.start_server()
        home=self.call('cat','/api/play')
        self.assertEqual(home['life']['placed'],[0,None,None,None])
        self.assertEqual((home['stars'],home['life']['weather']),(14,3))

    def test_room_migration_and_personal_walk(self):
        self.tearDown()
        with sqlite3.connect(self.path) as db:
            db.execute('DROP TABLE home_upgrades')
            db.execute('DROP TABLE room_positions')
            db.execute("UPDATE pets SET name='松饼',pose='cat-game' WHERE role='cat'")
            db.execute("UPDATE pets SET name='萨摩耶',pose='samoyed-calligraphy' WHERE role='dog'")
        self.start_server()
        url='/api/status'
        before=self.call('cat',url)
        self.assertEqual(before['cat'],dict(name='松饼',pose='tusong-game'))
        self.assertEqual(before['dog'],dict(name='猪猪',pose='pig-calligraphy'))
        point=dict(name='松饼',pose='tusong-idle',position=[2,42,77])
        self.call('cat',url,point)
        for bad in [[1,0,81],[5,50,80],[0,60,30],[True,66,80]]:
            self.call('cat',url,dict(point,position=bad),expect=400)
        self.call('cat',url,dict(point,pose='tusong-cook'),expect=400)
        self.tearDown();self.start_server()
        pair=self.call('dog',url)
        self.assertEqual(pair['cat'],point)
        self.assertEqual(pair['dog'],before['dog'])
        self.assertNotIn('position',self.call('cat',url,before['cat'])['cat'])

    def test_duets_follow_proximity_and_leave_activities_intact(self):
        url='/api/status'
        def move(who,r,x,y=79):
            return self.call(who,url,dict(name=who,pose=('pig' if who=='dog' else 'tusong')+'-idle',position=[r,x,y]))
        for r in range(5):
            move('cat',r,20)
            far=move('dog',r,83)
            self.assertEqual((far.get('duet') or {}).get('room',-1),-1)
            self.call('cat',url,dict(duet=1,room=r,after=(far.get('duet') or {}).get('at',0)),expect=409)
            near=move('cat',r,56)['duet']
            self.assertEqual((near['room'],near['index'],near['by']),(r,0,'cat'))
            self.assertEqual(move('cat',r,57)['duet'],near)
            self.assertEqual(self.call('dog',url)['duet'],near)
            move('cat',r,20)
            self.assertEqual(move('cat',r,56)['duet']['index'],1)
        self.call('cat',url,dict(name='土松',pose='tusong-toilet'))
        self.assertEqual(move('dog',4,57)['duet']['room'],-1)
        self.call('dog',url,dict(name='猪猪',pose='pig-calligraphy'))
        before=move('cat',0,41,77)
        request=dict(duet=2,room=0,after=before['duet']['at'])
        self.call('cat',url,dict(request,duet=True),expect=400)
        self.call('cat',url,dict(request,room=1),expect=409)
        self.call('cat',url,dict(request,duet=3),expect=400)
        with sqlite3.connect(self.path) as db:
            starts=db.execute('SELECT * FROM activity_starts ORDER BY role').fetchall()
            after=self.call('dog',url,request)
            self.assertEqual(starts,db.execute('SELECT * FROM activity_starts ORDER BY role').fetchall())
        self.call('cat',url,request,expect=409)
        for key in ('dog','cat','playRev','chat'):
            self.assertEqual(before[key],after[key])
        self.assertEqual(after['duet']['index'],2)
        self.assertEqual(after['duet'],self.call('cat',url)['duet'])
    def test_shared_layout_conflict_and_inventory(self):
        self.action('cat','buy',0)
        self.action('dog','place',0,1)
        items=[None]*12
        items[0]=[1,15,69,0]
        styles=[[0,n,0] for n in (1,2,0,3,0)]
        old=json.dumps(dict(items=items,styles=styles),separators=(',',':'))
        items[2]=[0,15,70,0]
        self.action('cat','decorate',old,items,styles,expect=400)
        items[2]=None
        items[10]=[1,19,70,1]
        self.action('cat','decorate',old,items,styles,expect=400)
        items[10]=[1,80,70,1]
        styles[4]=[3,2,1]
        self.action('cat','decorate',old,items,styles)
        self.action('dog','decorate',old,[None]*12,styles,expect=400)
        self.tearDown();self.start_server()
        self.assertEqual(self.call('dog','/api/play')['life']['layout'],dict(items=items,styles=styles))

    def test_closet_shared_home_separate_owners(self):
        for invalid in [(1,1,1,1),(0,4,0,0),(0,0,4,0),(0,0,0,4),(0,-1,1,1),(0,True,2,3)]:
            self.action('cat','dress',*invalid,expect=400)
        self.action('cat','dress',0,3,1,2)
        self.assertEqual(self.call('dog','/api/play')['life']['looks'][0],[3,1,2])
        self.action('dog','dress',1,2,2,0)
        self.tearDown();self.start_server()
        self.assertEqual(self.call('cat','/api/play')['life']['looks'],[[3,1,2],[2,2,0]])
        self.action('cat','dress',0,0,0,0)
        self.assertEqual(self.call('dog','/api/play')['life']['looks'],[[0,0,0],[2,2,0]])

    def test_theme_outfits_mix_and_reset(self):
        self.action('dog','dress',1,6,7,8)
        self.action('cat','dress',0,5,5,5)
        self.action('cat','dress',1,5,6,7,expect=400)
        self.action('dog','dress',1,7,4,6,expect=400)
        self.action('cat','dress',0,1000,5,5,expect=400)
        self.assertEqual(self.call('dog','/api/play')['life']['looks'],[[5,5,5],[6,7,8]])
        self.action('cat','dress',0,0,0,0)
        self.assertEqual(self.call('dog','/api/play')['life']['looks'],[[0,0,0],[6,7,8]])

    def test_calendar_and_wishes(self):
        self.action('cat','event',None,'见面',0,'2026-02-29','08:00',expect=400)
        self.action('cat','event',None,'生日',3,'2028-02-29','24:00',expect=400)
        m=self.action('cat','event',None,'高铁站',0,'2028-02-29','08:21')['life']['events'][0]
        self.action('dog','event',m['id'],'车站',0,'2028-02-29','08:30',expect=400)
        self.action('dog','remove',m['id'],'event',expect=400)
        self.action('cat','event',m['id'],'车站',0,'2028-02-29','08:30')
        for _ in range(2):
            w=self.action('cat','wish',None,'去海边','一起看日落')['life']['wishes'][0]
            self.action('dog','fulfil',w['id'],'捡了一个贝壳')
            self.action('dog','confirm',w['id'],expect=400)
            self.action('cat','wish',w['id'],'改掉','',expect=400)
            result=self.action('cat','confirm',w['id'])
            self.action('cat','confirm',w['id'],expect=400)
        self.assertEqual((result['stars'],result['life']['xp']),(20,[8,8]))
        self.assertEqual(result['life']['events'][0]['time'],'08:30')

    def test_stale_concurrent_spending(self):
        def buy(role):
            # Both devices displayed the opening balance, exactly one can spend.
            try:
                return self.call(role,'/api/play',dict(rev=0,op='life',v=['buy',2]))
            except AssertionError as err:
                if '409 != 200' not in str(err):
                    raise
                return None
        with ThreadPoolExecutor(2) as pool:
            results=list(pool.map(buy,['cat','dog']))
        self.assertEqual([r['stars'] for r in results if r],[7])
        self.assertEqual(self.call('cat','/api/play')['life']['owned'],[2])
