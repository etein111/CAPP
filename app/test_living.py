"""Two authenticated phones, restarts, stale edits and redemption invariants."""
import unittest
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
