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

    @patch('calico.memory.api_key',return_value='fake')
    @patch('calico.memory.complete',return_value={'text':'好呀'})
    def test_shared_name_history_and_restart(self,complete,key):
        route='/api/calico'
        cmd=dict(op='rename',name='团子7',nameRev=0)
        self.call('guest',route,cmd,expect=401)
        for invalid in ('','@小猫','两 个','小猫猫猫猫猫猫猫猫','<b>',None):
            self.call('cat',route,dict(cmd,name=invalid),expect=400)
        self.call('cat',data=self.draft(1,'@三花 夏天去哪'))
        self.response(1)
        self.assertEqual(self.call('dog',route,cmd),dict(name='团子7',nameRev=1))
        self.call('cat',route,dict(cmd,name='小白'),expect=409)
        self.tearDown()
        self.start_server()
        self.assertEqual(self.call('cat','/api/status')['chat']['calico']['name'],'团子7')
        self.call('dog',data=self.draft(2,'@三花 不要触发 @团子77 测试'))
        self.call('cat',data=self.draft(3,'私聊 ＠团子7：继续'))
        self.response(3)
        self.assertEqual(complete.call_count,2)
        self.assertIn('你是团子7',complete.call_args.args[2])
        self.assertEqual(complete.call_args.args[1]['history'],[['cat','夏天去哪','好呀']])
        self.call('dog',data=self.draft(4,'@团子7 任务 读书、做饭'))
        self.assertEqual(self.response(4)['steps'],['读书','做饭'])
        self.call('cat',route,dict(cmd,name='三花',nameRev=1))
        self.call('dog',data=dict(self.draft(5,'@三花 再推荐一个'),webSearch=True))
        self.response(5)
        self.assertEqual(complete.call_args.args[1]['history'][-1],['cat','继续','好呀'])
        self.assertEqual([m['id'] for m in self.call('dog')['items'] if 'calico' in m],[1,3,4,5])

    @patch('calico.memory.api_key',return_value='fake')
    def test_queued_photo_keeps_name_while_renaming(self,key):
        started,finish=threading.Event(),threading.Event()
        def slow(*args,**kwargs):
            started.set()
            finish.wait(4)
            return {'text':'回答'}
        with patch('calico.memory.complete',side_effect=slow) as complete:
            self.call('cat','/api/calico',dict(op='rename',name='Mimi',nameRev=0))
            self.call('cat',data=self.draft(1,'@Mimi 写诗'))
            self.assertTrue(started.wait(2))
            try:
                self.call('dog',data=self.draft(2,'a@Mimi.com'))
                self.call('dog',data=self.draft(3,'@Mimi 看图',photo('red')))
                self.call('cat','/api/calico',dict(op='rename',name='布丁',nameRev=1))
            finally:finish.set()
            self.assertEqual(self.response(3)['text'],'回答')
            self.assertEqual(complete.call_count,2)
            self.assertEqual(complete.call_args.args[1]['question'],'看图')
            self.assertIn('Mimi',complete.call_args.args[2])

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
    @patch('calico.memory.http.client.HTTPSConnection')
    def test_native_search_sends_original_question_and_maps_citations(self,conn,key):
        res=conn.return_value.getresponse.return_value
        res.status=200
        question='杭州滨江区有没有好喝的奶茶店推荐'
        url='https://example.org/shop'
        source=dict(title='门店',url=url,snippet='营业信息',site_name='商场',published_at='2026-01-01T18:00:00Z')
        def citation(end,link=url):
            return dict(type='url_citation',url_citation=dict(start_index=0,end_index=end,url=link))
        message=dict(content='🍵推荐甲店。推荐乙店。',annotations=[citation(5),citation(5),citation(10),
            citation(10,'https://example.org/second'),citation(4,'javascript:alert(1)'),citation(999)],
            server_tool_calls=[{'calls':[dict(status='completed',sources=[source],signature='private')]}])
        res.read.return_value=json.dumps(dict(choices=[dict(message=message,finish_reason='stop')])).encode()
        draft=dict(self.draft(1,'私聊 @三花 '+question),webSearch=True)
        self.call('cat',data=draft)
        reply=self.response(1)
        self.assertEqual(reply['webStatus'],'searched')
        self.assertEqual(reply['text'],'🍵推荐甲店[1]。推荐乙店[1][2]。')
        self.assertEqual([s['url'] for s in reply['links']],[url,'https://example.org/second'])
        self.assertEqual(reply['links'][0]['published'],'2026-01-02 02:00')
        self.assertNotIn('private',str(reply))
        conn.assert_called_once()
        self.assertEqual(conn.call_args.args[0],'api.deepseek.com')
        method,path,raw,_=conn.return_value.request.call_args.args
        self.assertEqual((method,path),('POST','/chat/completions'))
        body=json.loads(raw)
        self.assertEqual(body['tools'],[{'type':'deepseek_web_search'}])
        self.assertNotIn('response_format',body)
        self.assertEqual(body['messages'][-1],{'role':'user','content':question})
        self.call('cat',data=dict(draft,webSearch=False))
        self.assertEqual(self.response(1),reply)
        conn.assert_called_once()

    @patch('calico.memory.api_key',return_value='fake')
    @patch('calico.memory.complete',return_value={'text':'普通对话'})
    def test_search_is_opt_in_and_only_for_questions(self,complete,key):
        self.call('cat',data=dict(self.draft(1,'普通聊天'),webSearch=True))
        self.call('cat',data=dict(self.draft(2,'@三花 搜索 苏州'),webSearch=False))
        self.assertEqual(self.response(2)['kind'],'chat')
        self.call('cat',data=dict(self.draft(3,'@三花 任务 买菜、做饭'),webSearch=True))
        self.assertEqual(self.response(3)['kind'],'task')
        self.call('cat',data=dict(self.draft(5,'@三花 你好'),webSearch='false'),expect=400)
        self.assertEqual(complete.call_count,1)
        self.assertFalse(complete.call_args.kwargs.get('web'))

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
    @patch('calico.memory.http.client.HTTPSConnection')
    def test_web_follow_up_and_unavailable_tool(self,conn,key):
        res=conn.return_value.getresponse.return_value
        res.status=200
        def response(text,calls):
            msg=dict(content=text,server_tool_calls=[dict(calls=calls)])
            return json.dumps(dict(choices=[dict(message=msg,finish_reason='stop')])).encode()
        res.read.side_effect=[response('滨江宝龙城',[dict(status='completed',sources=[dict(url='https://example.org')])]),
            response('在滨江区',[]),response('暂时查不到',[dict(status='failed')]),b'{"error":{"code":"server_error"}}']
        self.call('cat',data=self.draft(1,'私人消息'))
        for i,(question,status) in enumerate([('奶茶店','searched'),('在哪个区','unused'),('有新店吗','failed')],2):
            self.call('dog',data=dict(self.draft(i,'@三花 '+question),webSearch=True))
            self.assertEqual(self.response(i)['webStatus'],status)
            if i==3:
                messages=json.loads(conn.return_value.request.call_args.args[2])['messages']
                self.assertEqual([m['role'] for m in messages],['system','user','assistant','user'])
                self.assertNotIn('私人消息',str(messages))
                self.assertIn('滨江宝龙城',messages[-2]['content'])
                self.assertEqual(messages[-1]['content'],'在哪个区')
        self.call('dog',data=dict(self.draft(5,'@三花 还有呢'),webSearch=True))
        self.assertTrue(self.response(5)['failed'])
        self.assertEqual(conn.call_count,4)
        self.assertTrue(all(c.args[0]=='api.deepseek.com' for c in conn.call_args_list))

    @patch('calico.memory.api_key',return_value='fake')
    @patch('calico.memory.complete',return_value={'text':'图片描述','query':'不应搜索'})
    def test_vision_requires_mention_and_recall_clears_derived_answers(self,complete,key):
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
        self.assertFalse(complete.call_args.kwargs.get('web'))

    @patch('calico.memory.api_key',return_value='fake')
    @patch('calico.memory.http.client.HTTPSConnection')
    def test_native_vision_search_in_one_request(self,conn,key):
        res=conn.return_value.getresponse.return_value
        res.status=200
        msg=dict(content='竹子',server_tool_calls=[dict(calls=[dict(kind='image_search',status='completed',
            sources=[dict(url='https://example.org',title='食物',image_url='omitted')])])])
        res.read.return_value=json.dumps(dict(choices=[dict(message=msg,finish_reason='stop')])).encode()
        self.call('cat',data=dict(self.draft(1,'@三花 这是什么？吃什么？',photo('white')),webSearch=True))
        reply=self.response(1)
        self.assertEqual(reply['webStatus'],'searched')
        self.assertNotIn('image_url',str(reply))
        conn.assert_called_once()
        body=json.loads(conn.return_value.request.call_args.args[2])
        self.assertEqual(body['tools'],[{'type':'deepseek_web_search'}])
        text,image=body['messages'][-1]['content']
        self.assertEqual(text['text'],'这是什么？吃什么？')
        self.assertEqual(image['type'],'image_url')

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
        self.assertNotIn('tools',body)
        content=body['messages'][-1]['content']
        self.assertEqual(json.loads(content[0]['text'])['question'],'什么颜色？')
        header,encoded=content[1]['image_url']['url'].split(',',1)
        self.assertEqual(header,'data:'+'image/jpeg;base64')
        self.assertEqual(base64.b64decode(encoded,validate=True),base64.b64decode(image))

    def test_solo_separation_three_seats_join_and_turns(self):
        route='/api/calico/game'
        self.call('guest',route,expect=401)
        start=dict(op='start',room='dog',rev=0,world='sea',days=100,level='smart')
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
