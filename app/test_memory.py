"""Exercise the paired API without touching an actual couple or AI account."""
import base64
from concurrent.futures import ThreadPoolExecutor
import json
import threading
import unittest
from unittest.mock import patch

import memory
import test_chat


class MemoryTest(unittest.TestCase):
    setUp = test_chat.ChatTest.setUp
    tearDown = test_chat.ChatTest.tearDown
    start_server = test_chat.ChatTest.start_server
    call = test_chat.ChatTest.call
    draft = staticmethod(test_chat.ChatTest.draft)

    def memories(self, cmd=None, role='cat', expect=200):
        return self.call(role, '/api/memory', cmd, expect)

    def test_private_pages_marks_restart_and_no_key(self):
        self.memories(role='stranger', expect=401)
        self.call('stranger','/api/memory?after=0',expect=401)
        self.memories({'op':'organize'},'stranger',401)
        self.memories({'op':'star','id':99},expect=400)
        first = self.call('cat',data=self.draft(1))
        second = self.call('dog',data=self.draft(2))
        self.call('cat','/api/memory?after=-1',expect=400)
        self.assertEqual(self.call('dog','/api/memory?after=1')['items'],[second])
        self.memories({'op':'star','id':first['id']})
        self.tearDown();self.start_server()
        self.assertEqual(self.memories(role='dog')['marks'],{'1':'star'})
        with patch.object(memory,'api_key',return_value=''),patch.object(memory,'complete') as model:
            self.assertFalse(self.memories()['ready'])
            self.memories({'op':'organize'},expect=503)
            model.assert_not_called()
        self.assertEqual(self.memories({'op':'hide','id':1})['pending'],1)
        self.assertEqual(self.memories({'op':'reset','id':1})['pending'],2)
        self.assertEqual(self.call('cat')['items'],[first,second])

    @patch.object(memory,'api_key',return_value='test-only-key')
    def test_incremental_ai_request_and_removal(self,_):
        photo=base64.b64encode(b'\xff\xd8\xff'+b'picture-only-content'+b'\xff\xd9').decode()
        self.call('dog',data=self.draft(1,'',photo))
        self.call('cat',data=self.draft(2,'不收录这句'))
        self.memories({'op':'hide','id':2})
        self.call('dog',data=self.draft(3,'周末第一次去海边！[爱心]',photo))
        note={'id':3,'topics':['海边','旅行'],'mood':'期待','event':'周末第一次去海边'}
        with patch('memory.http.client.HTTPSConnection') as conn:
            request=conn.return_value
            response=request.getresponse.return_value
            response.status=200
            response.read.return_value=json.dumps({'choices':[{'finish_reason':'stop','message':{
                'content':json.dumps({'notes':[note]})}}]}).encode()
            result=self.memories({'op':'organize'})
            self.assertNotIn('test-only-key',str(result))
            args=request.request.call_args.args
            self.assertEqual(args[:2],('POST','/chat/completions'))
            payload=json.loads(args[2])
            self.assertEqual(payload['model'],'deepseek-flash')
            self.assertEqual(json.loads(payload['messages'][1]['content']),
                             [{'id':3,'sender':'dog','text':'周末第一次去海边！[爱心]'}])
            self.assertEqual(self.memories({'op':'organize'},'dog')['added'],0)
            request.request.assert_called_once()
        self.assertEqual(self.memories(role='dog')['notes']['3']['event'],note['event'])
        self.call('cat',data=self.draft(4,'我也想去！'))
        with patch.object(memory,'complete',return_value={'notes':[]}) as model:
            self.assertEqual(self.memories({'op':'organize'})['processed'],2)
            self.assertEqual([r['id'] for r in model.call_args.args[1]],[4])
        self.assertEqual(self.memories({'op':'hide','id':3})['notes'],{})
        after=self.memories({'op':'clear'})
        self.assertEqual((after['processed'],after['pending']),(0,1))
        self.assertEqual(after['marks'],{'2':'hide','3':'hide'})

    @patch.object(memory,'api_key',return_value='test-only-key')
    def test_invalid_or_truncated_output_never_advances(self,_):
        self.call('cat',data=self.draft(1))
        for result in [{}, {'notes':[{'id':9}]}, {'notes':[{'id':1,'mood':'未知'}]},
                       {'notes':[{'id':True}]}, {'notes':[{'id':1,'event':'x'*99}]}]:
            with patch.object(memory,'complete',return_value=result):
                self.memories({'op':'organize'},expect=502)
        with patch.object(memory,'complete',side_effect=TimeoutError('test-only-key')):
            self.assertNotIn('test-only-key',str(self.memories({'op':'organize'},expect=502)))
        self.assertEqual(self.memories()['pending'],1)

    @patch.object(memory,'api_key',return_value='test-only-key')
    def test_in_flight_does_not_block_chat_or_restore_hidden_notes(self,_):
        started,finish=threading.Event(),threading.Event()
        def slow(key,items):
            started.set();finish.wait(timeout=4)
            return {'notes':[{'id':1,'topics':['练字']}]}
        self.call('cat',data=self.draft(1))
        with patch.object(memory,'complete',side_effect=slow), ThreadPoolExecutor(1) as pool:
            first=pool.submit(self.memories,{'op':'organize'})
            self.assertTrue(started.wait(2))
            try:
                self.memories({'op':'organize'},'dog',409)
                self.call('dog',data=self.draft(2))
                self.memories({'op':'hide','id':1},'dog')
            finally:
                finish.set()
            self.assertEqual(first.result()['notes'],{})
            self.assertEqual(self.memories()['pending'],1)
