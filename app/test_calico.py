"""Exercise the companion over authenticated HTTP with temporary chat storage."""
import base64
import io
import json
import threading
import time
import unittest
from unittest.mock import patch
from concurrent.futures import ThreadPoolExecutor

import calico
import test_chat
from PIL import Image


def photo(color):
    buf=io.BytesIO()
    Image.new('RGB',(120,120),color).save(buf,'JPEG')
    return base64.b64encode(buf.getvalue()).decode()


class CalicoTest(unittest.TestCase):
    setUp = test_chat.ChatTest.setUp
    tearDown = test_chat.ChatTest.tearDown
    start_server = test_chat.ChatTest.start_server
    call = test_chat.ChatTest.call
    draft = staticmethod(test_chat.ChatTest.draft)

    def response(self, i):
        for _ in range(100):
            rows = self.call('dog', '/api/calico?ids='+str(i))
            if rows and not rows[0].get('pending'):
                return rows[0]
            time.sleep(.01)
        self.fail('三花没有回复')

    @patch('calico.memory.api_key', return_value='fake')
    @patch('calico.memory.complete', return_value={'text':'好呀！'})
    def test_only_mentions_and_duplicate_delivery(self, complete, key):
        self.call('guest','/api/calico',expect=401)
        self.call('cat',data=self.draft(1,'私人对话'))
        draft = self.draft(2,'不用分享 @三花 你好')
        with ThreadPoolExecutor(2) as pool:
            a,b = pool.map(lambda _:self.call('cat',data=draft),range(2))
        self.assertEqual(a,b)
        self.assertEqual(self.response(a['id'])['text'],'好呀！')
        self.call('dog',data=self.draft(3,'＠三花 再见'))
        self.response(3)
        self.assertEqual(complete.call_count,2)
        self.assertEqual(complete.call_args_list[0].args[1]['message'],'你好')
        self.assertEqual(complete.call_args.args[1]['history'],[['cat','你好','好呀！']])
        self.assertEqual(len(self.call('cat')['items']),3)
        self.assertEqual(self.call('cat')['items'][2]['calico']['text'],'好呀！')

    @patch('calico.memory.api_key',return_value='fake')
    def test_recall_while_provider_busy(self,key):
        started,finish = threading.Event(),threading.Event()
        def slow(*args,**kwargs):
            started.set();finish.wait(3)
            return {'text':'不应显示'}
        with patch('calico.memory.complete',side_effect=slow):
            self.call('cat',data=self.draft(1,'@三花 你好'))
            try:
                self.assertTrue(started.wait(2))
                self.call('cat','/api/messages/recall',{'id':1})
                self.call('dog',data=self.draft(2,'@三花 陪玩'))
            finally:
                finish.set()
            self.assertEqual(self.response(2)['kind'],'chat')
            self.assertEqual(self.call('dog','/api/calico?ids=1'),[])
            self.assertNotIn('calico',self.call('dog')['items'][0])

    @patch('calico.memory.api_key',return_value=None)
    def test_shared_tasks_conflict_and_recall(self,key):
        self.call('cat',data=self.draft(1,'@三花 任务 买菜、做饭'))
        t=self.response(1)
        cmd={'id':1,'step':1,'stamp':t['stamp']}
        self.call('dog','/api/calico',cmd)
        self.call('cat','/api/calico',cmd,expect=409)
        self.assertEqual(self.call('cat','/api/calico')[0]['done'],[None,'dog'])
        self.call('cat','/api/messages/recall',{'id':1})
        self.assertEqual(self.call('dog','/api/calico'),[])
        self.call('cat',data=self.draft(2,'@三花 任务 拍照'))
        self.assertEqual(self.response(2)['steps'],['拍照'])

    @patch('calico.memory.api_key',return_value='fake')
    @patch('calico.memory.complete',side_effect=[{'query':'苏州博物馆 开放时间'},{'text':'请看官网 [1]'}])
    def test_web_toggle_uses_only_generated_terms(self,complete,key):
        with patch('calico.http.client.HTTPSConnection') as conn:
            res=conn.return_value.getresponse.return_value
            res.status=200
            res.read.return_value=b'''<rss><channel>
                <item><title>bad</title><link>javascript:alert(1)</link></item>
                <item><title>good</title><link>https://example.org</link></item>
                </channel></rss>'''
            draft=dict(self.draft(1,'私聊 @三花 苏州博物馆几点开门？'),webSearch=True)
            self.call('cat',data=draft)
            reply=self.response(1)
            self.assertEqual(reply['text'],'请看官网 [1]')
            self.assertEqual(complete.call_args_list[0].args[1]['question'],'苏州博物馆几点开门？')
            self.assertNotIn('history',complete.call_args_list[0].args[1])
            self.assertEqual(complete.call_args.args[1]['sources'],[{'title':'good','url':'https://example.org','snippet':''}])
            links=reply['links']
            self.assertEqual([i['url'] for i in links],['https://example.org'])
            conn.assert_called_once_with('cn.bing.com',timeout=8)
            from urllib.parse import parse_qs,urlsplit
            url=conn.return_value.request.call_args.args[1]
            self.assertEqual(parse_qs(urlsplit(url).query)['q'],['苏州博物馆 开放时间'])
            self.call('cat',data=dict(draft,webSearch=False))
            self.assertEqual(self.response(1),reply)

    @patch('calico.search')
    @patch('calico.memory.api_key',return_value='fake')
    @patch('calico.memory.complete',return_value={'text':'普通对话'})
    def test_search_is_opt_in_and_only_for_questions(self,complete,key,search):
        self.call('cat',data=dict(self.draft(1,'普通聊天'),webSearch=True))
        self.call('cat',data=dict(self.draft(2,'@三花 搜索 苏州'),webSearch=False))
        self.assertEqual(self.response(2)['kind'],'chat')
        self.call('cat',data=dict(self.draft(3,'@三花 任务 买菜、做饭'),webSearch=True))
        self.assertEqual(self.response(3)['kind'],'task')
        self.call('cat',data=dict(self.draft(5,'@三花 你好'),webSearch='false'),expect=400)
        self.assertEqual(complete.call_count,1)
        search.assert_not_called()

    @patch('calico.memory.api_key',return_value='fake')
    @patch('calico.memory.complete',return_value={'text':'普通回答'})
    def test_game_words_are_only_questions(self,complete,key):
        for i,text in enumerate(['陪玩','大富翁','开一局 2+1','写一篇关于玩游戏的论文','任务：写一个关于自然的论文'],1):
            self.call('cat',data=self.draft(i,'@三花 '+text))
            r=self.response(i)
            self.assertEqual((r['kind'],r['text']),('chat','普通回答'))
            self.assertEqual(complete.call_args.args[1]['message'],text)
        self.assertTrue(all(not room['game'] for room in self.call('cat','/api/calico/game').values()))

    @patch('calico.memory.api_key',return_value='fake')
    @patch('calico.memory.http.client.HTTPSConnection')
    def test_long_prose_and_continuation(self,conn,key):
        res=conn.return_value.getresponse.return_value
        res.status=200
        for i,reason in enumerate(['stop','length'],1):
            text='摘要\\n'+'自然与人类社会。'*300+'结语'
            res.read.return_value=json.dumps({'choices':[{'finish_reason':reason,'message':{'content':text}}]}).encode()
            self.call('cat',data=self.draft(i,'@三花 写论文'))
            answer=self.response(i)['text']
            body=json.loads(conn.return_value.request.call_args.args[2])
            self.assertNotIn('response_format',body)
            if i==1:self.assertEqual(answer,text)
            else:
                self.assertTrue(answer.startswith(text))
                self.assertIn('@三花 继续',answer)
                self.assertEqual(json.loads(body['messages'][-1]['content'])['history'][0][2],text)

    @patch('calico.memory.api_key',return_value='fake')
    @patch('calico.memory.complete')
    @patch('calico.search',return_value=[])
    @patch('calico.fetch')
    def test_research_then_rewrite(self,fetch,search,complete,key):
        article='引言\\n'+'生态系统。'*300+'结论 [1]'
        complete.side_effect=[{'mode':'research','academic':'biodiversity','query':'生态多样性'},
                              {'text':article},{'mode':'direct'}, {'text':'修改后的结论'}]
        fetch.return_value=json.dumps({'message':{'items':[{'title':['Biodiversity'],'DOI':'10.1234/abc',
            'author':[{'family':'Lee'}],'published':{'date-parts':[[2021]]},'container-title':['Journal']} ]}}).encode()
        self.call('cat',data=dict(self.draft(1,'@三花 查资料写论文'),webSearch=True))
        result=self.response(1)
        self.assertEqual(result['text'],article)
        self.assertIn('2021',result['links'][0]['snippet'])
        self.assertIn('biodiversity',fetch.call_args.args[1])
        self.call('dog',data=dict(self.draft(2,'@三花 修改结论'),webSearch=True))
        self.assertEqual(self.response(2)['text'],'修改后的结论')
        self.assertNotIn('history',complete.call_args_list[2].args[1])
        previous=complete.call_args.args[1]['history'][0][2]
        self.assertIn(article,previous)
        self.assertIn('https://doi.org/10.1234/abc',previous)
        search.assert_called_once_with('生态多样性')

    @patch('calico.search',return_value=[])
    @patch('calico.fetch')
    def test_news_requires_publisher_date(self,fetch,search):
        from email.utils import format_datetime
        now=calico.datetime.now(calico.BEIJING)
        dates=['unknown']+[format_datetime(now+calico.timedelta(days=d)) for d in [1,-8,0]]
        items=''.join(f'<item><title>{i}</title><link>https://example.org/{i}</link><pubDate>{dt}</pubDate></item>' for i,dt in enumerate(dates))
        fetch.return_value=f'<rss><channel>{items}</channel></rss>'.encode()
        results=calico.sources_for({'mode':'news','section':'tech'},'科技')
        self.assertEqual([r['title'] for r in results],['3'])
        self.assertEqual(results[0]['published'],now.strftime('%Y-%m-%d %H:%M'))
        self.assertEqual(results[0]['publisher'],'IT之家')

    @patch('calico.memory.api_key',return_value='fake')
    @patch('calico.memory.complete',return_value={'text':'图片描述','query':'不应搜索'})
    @patch('calico.search')
    def test_vision_requires_mention_and_recall_clears_derived_answers(self,search,complete,key):
        red,blue=photo('red'),photo('blue')
        self.call('cat',data=self.draft(1,'私人照片',red))
        self.call('dog',data=dict(self.draft(2,'@三花 看图'),replyTo=1))
        self.assertEqual(self.response(2)['kind'],'vision')
        self.assertEqual(complete.call_count,1)
        self.assertEqual(complete.call_args.kwargs['image'],base64.b64decode(red))
        self.assertNotIn('私人照片',str(complete.call_args.args[1]))
        self.call('dog',data=dict(self.draft(3,'＠三花',blue),replyTo=1))
        self.assertEqual(self.response(3)['text'],'图片描述')
        self.assertEqual(complete.call_args.kwargs['image'],base64.b64decode(blue))
        self.call('cat','/api/messages/recall',{'id':1})
        items=self.call('dog')['items']
        self.assertNotIn('calico',items[1])
        self.assertEqual(items[2]['calico']['kind'],'vision')
        search.assert_not_called()

    @patch('calico.memory.api_key',return_value='fake')
    @patch('calico.memory.complete',side_effect=[{'text':'熊猫','query':'大熊猫 食物'},{'text':'竹子 [1]'}])
    @patch('calico.search',return_value=[dict(title='科普',url='https://example.org',snippet='竹子')])
    def test_vision_search_only_sends_keywords(self,search,complete,key):
        self.call('cat',data=dict(self.draft(1,'@三花 这是什么？吃什么？',photo('white')),webSearch=True))
        self.assertEqual(self.response(1)['text'],'竹子 [1]')
        search.assert_called_once_with('大熊猫 食物')
        self.assertIn('image',complete.call_args_list[0].kwargs)
        self.assertNotIn('image',complete.call_args.kwargs)

    @patch('calico.memory.api_key',return_value='fake')
    @patch('calico.memory.http.client.HTTPSConnection')
    def test_vision_provider_payload_contains_decodable_jpeg(self,conn,key):
        res=conn.return_value.getresponse.return_value
        res.status=200
        res.read.return_value=b'{"choices":[{"finish_reason":"stop","message":{"content":"{\\\"text\\\":\\\"blue\\\"}"}}]}'
        image=photo('blue')
        self.call('cat',data=self.draft(1,'@三花 什么颜色？',image))
        self.assertEqual(self.response(1)['text'],'blue')
        body=json.loads(conn.return_value.request.call_args.args[2])
        content=body['messages'][-1]['content']
        self.assertEqual(json.loads(content[0]['text'])['question'],'什么颜色？')
        header,encoded=content[1]['image_url']['url'].split(',',1)
        self.assertEqual(header,'data:'+'image/jpeg;base64')
        self.assertEqual(base64.b64decode(encoded,validate=True),base64.b64decode(image))

    def test_solo_separation_three_seats_join_and_turns(self):
        route='/api/calico/game'
        self.call('guest',route,expect=401)
        start=dict(op='start',room='dog',rev=0,world='sea',days=12,level='smart')
        self.call('cat',route,start,expect=400)
        solo=self.call('dog',route,start)['dog']['game']
        self.assertEqual(solo['players'],['dog','bot'])
        self.assertNotIn('deck',solo)
        self.assertNotIn('dog',self.call('cat',route))
        self.call('dog',route,dict(start,room='pair'))
        move=dict(room='pair',rev=1,op='move',v='roll')
        self.call('dog',route,move,expect=400)
        self.call('dog',route,dict(move,op='join'),expect=400)
        game=self.call('cat',route,dict(move,op='join'))['pair']['game']
        self.assertEqual(game['players'],['dog','cat','bot'])
        self.call('dog',route,move,expect=409)
        move['rev']=2
        self.call('cat',route,move,expect=400)
        self.call('dog',route,dict(move,op='bot'),expect=400)
        state=self.call('dog',route,move)
        self.assertEqual(state['dog']['game'],solo)
        self.assertEqual(state['pair'],self.call('cat',route)['pair'])
        self.assertEqual(state['pair']['game']['phase'],'walk')
