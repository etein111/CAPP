"""Simulated conversation, calendar, model and Web Push; never use a paired home."""
from datetime import datetime, timedelta
import json
import sqlite3
import unittest
from unittest.mock import patch

import memory
import memory_context
import morning
import notifications
import test_calico
import test_chat


class MorningTest(unittest.TestCase):
    start_server=test_chat.ChatTest.start_server
    tearDown=test_chat.ChatTest.tearDown
    call=test_chat.ChatTest.call
    draft=staticmethod(test_chat.ChatTest.draft)
    response=test_calico.CalicoTest.response

    def setUp(self):
        test_chat.ChatTest.setUp(self)
        self.enterContext(patch('memory.api_key',return_value='mock'))
        self.today=datetime.now(memory.ZONE).replace(hour=8,minute=0,second=0,microsecond=0)
        self.yesterday=self.today-timedelta(days=1)
        self.day=self.yesterday.date().isoformat()

    def command(self,op,role='cat',**extra):
        return self.call(role,'/api/memory',dict(op=op,**extra))

    def games(self):
        matches=[dict(kind='gomoku',winner=i%2,why='不要泄露',stars=i,
                      at=int((self.yesterday+timedelta(minutes=i)).timestamp()*1000)) for i in range(8)]
        matches.append(dict(kind='market',winner='team',stars=5))
        matches.append(dict(kind='mine',winner='miss',stars=3,at=int(self.today.timestamp()*1000)))
        raw=dict(history=matches[::-1],game={'secret':'未揭晓的出价'},stats=[888,999])
        with sqlite3.connect(self.path) as db:
            db.execute('UPDATE arcade SET state=?',(json.dumps(raw),))

    def test_context_opt_in_question_relevance_five_results_and_no_web_leak(self):
        self.games()
        for i,text in enumerate(['我喜欢薄荷茶','普通旧话','我到南站了','隐藏暗号'],1):
            self.call('dog',data=self.draft(i,text))
        with sqlite3.connect(self.path) as db:
            db.execute('UPDATE messages SET sent_at=sent_at-30*86400000 WHERE id<=2')
        self.command('like',id=1)
        self.command('hide',id=4)
        self.command('connect')
        with patch.object(memory,'complete',return_value={'text':'收到'}) as model:
            def ask(i,q,web=False):
                self.call('cat',data=dict(self.draft(i,'@三花 '+q),webSearch=web))
                self.response(i)
                return model.call_args.args[1]
            self.assertNotIn('memory',ask(5,'她喜欢什么？'))
            self.command('connect','dog')
            model.return_value={'text':'南站和薄荷茶'}
            answer=ask(6,'她喜欢什么？上次五子棋谁赢了？')['memory']
            self.assertEqual([x['id'] for x in answer['recent']],[3])
            self.assertEqual([x['id'] for x in answer['lasting']],[1])
            self.assertEqual([x['stars'] for x in answer['games']],[7,6,5,4,3])
            self.assertEqual(answer['games'][0]['result'],'dog')
            self.assertNotIn('不要泄露',str(answer));self.assertNotIn('未揭晓',str(answer))
            model.return_value={'text':'天气晴'}
            web=ask(7,'帮我查天气',True)
            self.assertNotIn('memory',web);self.assertNotIn('南站',str(web))
            self.command('hide',id=3)
            self.assertNotIn('南站',str(ask(8,'接着说')))
            self.command('disconnect','dog')
            self.assertNotIn('memory',ask(9,'战绩怎么样'))

    def prepare(self):
        self.call('cat',data=self.draft(1,'授权前'))
        for role in ['cat','dog']:self.command('enable',role)
        self.call('dog',data=self.draft(2,'买好了车票！好开心'))
        self.call('cat',data=self.draft(3,'我很期待'))
        self.call('dog',data=self.draft(4,'快到啦'))
        with sqlite3.connect(self.path) as db:
            db.execute('UPDATE messages SET sent_at=?',(int(self.yesterday.timestamp()*1000),))
        self.games()
        self.output=dict(title='下一站，见面',text='等到了车票。',ids=[2],quote=2,
                         events=[dict(id=2,text='买好了车票')],moods=[dict(id=3,mood='期待')])

    def test_paper_uses_yesterday_rejects_unknown_sources_and_clears_derived_content(self):
        self.prepare()
        self.call('cat',data=self.draft(5,'今天才说的话'))
        cmd=dict(op='diary',day=self.day)
        with sqlite3.connect(self.path) as db, patch('memory.complete',return_value=dict(self.output,quote=5)) as model:
            with self.assertRaises(memory.Problem):memory.compose(db,self.app,cmd,True)
            self.assertFalse(morning.archive(db))
            model.return_value=self.output
            memory.compose(db,self.app,cmd,True)
            request=model.call_args.args[1]
            self.assertEqual([m['id'] for m in request['messages']],[2,3,4])
            self.assertNotIn('games',request)
        edition=self.call('dog','/api/memory')['papers'][self.day]
        self.assertEqual(edition['moods'],{'cat':{'id':3,'mood':'期待'}})
        self.assertEqual([g['stars'] for g in edition['games']],[7,6,5,4,3])
        data=self.command('hide',id=4)
        self.assertFalse(data['papers']);self.assertFalse(data['diaries'])

    def test_private_morning_delivery_is_opt_in_and_deduplicated_across_restart(self):
        self.prepare()
        sub={'endpoint':'https://web.push.apple.com/demo','keys':{'auth':'A'*22,
             'p256dh':self.call('cat','/api/push')['publicKey']}}
        cfg=dict(op='subscribe',subscription=sub,alerts=dict(morning=True,messages=False))
        self.call('cat','/api/push',cfg)
        self.call('dog','/api/push',dict(op='subscribe',subscription=dict(sub,endpoint=sub['endpoint']+'2')))
        with sqlite3.connect(self.path) as db, patch('memory.complete',return_value=self.output):
            memory.compose(db,self.app,dict(op='diary',day=self.day),True)
        with patch('notifications.deliver',side_effect=[set(),{sub['endpoint']}]) as send:
            morning.dispatch(self.path,self.today-timedelta(seconds=1));send.assert_not_called()
            morning.dispatch(self.path,self.today)
            morning.dispatch(self.path,self.today+timedelta(minutes=1))
            send.assert_called_once();self.assertEqual(send.call_args.args[-1],{'kind':'morning'})
            self.assertEqual([r[0] for r in send.call_args.args[1]],[sub['endpoint']])
            morning.dispatch(self.path,self.today+timedelta(minutes=6))
            self.tearDown();self.start_server()
            morning.dispatch(self.path,self.today+timedelta(minutes=15))
            self.assertEqual(send.call_count,2)
