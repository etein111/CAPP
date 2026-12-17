"""Exercise the paired library through the same HTTP API used on phones."""
import base64
import http.client
from io import BytesIO
import unittest
from unittest.mock import patch
from PIL import Image
import stickers
import test_chat


ARTICLE = 'https://mp.weixin.qq.com/s/test_123'
CDN = 'https://mmbiz.qpic.cn/'
HTML = r'''<h1 id="activity-name"><span>【水豚噜噜表情包】系列13＆系列14更新啦~</span></h1>
<a id="js_name"> 水豚噜噜 </a><img src="https://mmbiz.qpic.cn/avatar">
<div id="js_content"><img data-src="https://mmbiz.qpic.cn/first" data-w="240">
<img data-src="https://mmbiz.qpic.cn/first"><img src="https://mmbiz.qpic.cn/copy">
<img data-src="https://mmbiz.qpic.cn/second"><img src="http://localhost/bad">
<img data-ratio="0.25" src="https://mmbiz.qpic.cn/ad">扫描以下二维码<img src="https://mmbiz.qpic.cn/qr"></div>
<script>pre_article_link: 'http://mp.weixin.qq.com/s?__biz=foo\x26amp;mid=123'</script>'''.encode()


class StickerTest(unittest.TestCase):
    setUp = test_chat.ChatTest.setUp
    start_server = test_chat.ChatTest.start_server
    tearDown = test_chat.ChatTest.tearDown
    call = test_chat.ChatTest.call

    def image(self, role, sid):
        conn = http.client.HTTPConnection(*self.app.server_address, timeout=5)
        try:
            conn.request('GET', '/api/stickers/'+str(sid), headers={'Authorization':'Bearer '+self.app.tokens[role]})
            res = conn.getresponse()
            self.assertEqual(res.status, 200)
            self.assertIn('no-store', res.getheader('Cache-Control'))
            return Image.open(BytesIO(res.read()))
        finally:
            conn.close()

    def test_shared_static_packs_message_history_and_recall(self):
        packs = self.call('cat','/api/stickers')
        self.assertEqual([(p['number'],len(p['items']),p['animated']) for p in packs],[(3,24,0),(2,17,0),(1,14,0)])
        sid = packs[0]['items'][0]
        self.assertEqual(self.image('dog',sid).size,(239,239))
        self.call('guest','/api/stickers',expect=401)
        self.call('guest',f'/api/stickers/{sid}',expect=401)
        self.call('guest','/api/stickers/import',dict(url=ARTICLE),expect=401)
        draft = dict(test_chat.ChatTest.draft(1,''),sticker=sid)
        for change in (dict(sticker=99999),dict(sticker=True),dict(text='x'),dict(image='bad')):
            self.call('cat',data={**draft,**change},expect=400)
        sent = self.call('cat',data=draft)
        self.assertEqual(self.call('cat',data=draft),sent)
        self.assertEqual(self.call('dog')['items'],[sent])
        self.assertEqual(sent['sticker'],sid)
        reply = dict(test_chat.ChatTest.draft(2),replyTo=sent['id'])
        self.assertEqual(self.call('dog',data=reply)['quote'],sent)
        self.tearDown()
        self.start_server()
        self.assertEqual(self.call('dog','/api/stickers'),packs)
        self.assertEqual(self.call('dog')['items'][0],sent)
        self.call('cat','/api/messages/recall',dict(id=sent['id']))
        original,answer = self.call('dog')['items']
        for item in (original,answer['quote']):
            self.assertTrue(item['recalled'])
            self.assertNotIn('sticker',item)
        self.assertEqual(self.image('dog',sid).format,'PNG')

    def test_scan_partial_retry_dedup_and_offline_history(self):
        gif = BytesIO()
        Image.new('RGB',(90,90),'red').save(gif,'GIF',save_all=True,append_images=[Image.new('RGB',(90,90),'blue')])
        png = BytesIO()
        Image.new('RGB',(90,90),'green').save(png,'PNG')
        data = {ARTICLE:HTML, CDN+'first':gif.getvalue(), CDN+'copy':gif.getvalue(), CDN+'second':b'bad'}
        link = dict(url=ARTICLE+'?share_token=private#wechat_redirect')
        scan = '/api/stickers/scan'
        add = '/api/stickers/import'
        with patch('stickers.fetch',side_effect=lambda url,media=False:data[url]):
            meta = self.call('cat',scan,link)
            self.assertEqual((meta['series'],meta['number'],meta['count']),('水豚噜噜表情包',13,3))
            self.assertEqual(meta['url'],ARTICLE)
            self.assertEqual(meta['previous'],'https://mp.weixin.qq.com/s?__biz=foo&mid=123')
            self.assertFalse(meta['saved'])
            result = self.call('cat',add,link)
            self.assertEqual((result['added'],result['duplicates'],result['failed']),(1,1,1))
            data[CDN+'second'] = png.getvalue()
            result = self.call('dog',add,link)
            self.assertEqual((result['added'],result['duplicates'],result['failed']),(1,2,0))
        self.app.sticker_importer = stickers.Importer()
        with patch('stickers.fetch',side_effect=AssertionError('should not fetch saved articles')):
            self.assertEqual(self.call('dog',scan,link),dict(meta,saved=True))
            self.assertEqual(self.call('cat',add,link)['added'],0)
        pack = next(p for p in self.call('cat','/api/stickers') if p['id']==result['pack'])
        self.assertEqual((len(pack['items']),pack['animated']),(2,1))
        self.assertEqual(self.image('dog',pack['items'][0]).n_frames,2)
        self.assertEqual(self.call('dog','/api/status')['chat']['stickers'],max(pack['items']))

    def test_selected_screenshot_tiles_append_and_retry(self):
        def tile(color):
            buf=BytesIO()
            Image.new('RGB',(120,120),color).save(buf,'PNG')
            return base64.b64encode(buf.getvalue()).decode()
        red,blue,green=map(tile,('red','blue','green'))
        url='/api/stickers/upload'
        body=dict(author='我们',series='截图收藏',number=3,tiles=[red,blue,red])
        self.call('guest',url,body,expect=401)
        response=self.call('cat',url,body)
        self.assertEqual((response['added'],response['duplicates']),(2,1))
        self.assertEqual(self.call('dog',url,body)['added'],0)
        for invalid in ([green,'bad'],[red]*9,[]):
            self.call('dog',url,dict(body,tiles=invalid),expect=422 if 'bad' in invalid else 400)
        extra=self.call('dog',url,dict(body,tiles=[green,red]))
        self.assertEqual(extra,dict(pack=response['pack'],added=1,duplicates=1))
        pack=next(p for p in self.call('cat','/api/stickers') if p['id']==extra['pack'])
        self.assertEqual((pack['series'],pack['number'],len(pack['items']),pack['animated']),('截图收藏',3,3,0))
        self.assertEqual(self.image('cat',pack['items'][2]).getpixel((0,0)),(0,128,0))

    def test_wechat_redirect_keeps_transient_query_only_for_network_request(self):
        dest = ARTICLE+'?nwr_flag=1'
        redirected = stickers.ArticleRedirect().redirect_request(stickers.Request(ARTICLE),None,302,'',{},dest)
        self.assertEqual(redirected.full_url,dest)
        self.assertEqual(stickers.canonical(dest),ARTICLE)

    def test_reject_non_articles_and_cross_host_redirects(self):
        with patch('stickers.fetch') as fetch:
            for url in ('file:///etc/passwd','https://mp.weixin.qq.com@example.org/s/hello',CDN+'image',
                        'https://mp.weixin.qq.com/s?redirect=yes','https://mp.weixin.qq.com.evil/s/hello'):
                self.call('cat','/api/stickers/scan',dict(url=url),expect=422)
            fetch.assert_not_called()
        with self.assertRaises(stickers.ImportProblem):
            stickers.ArticleRedirect().redirect_request(stickers.Request(ARTICLE),None,302,'',{},'http://localhost/')
        with self.assertRaises(stickers.ImportProblem):
            stickers.parse('<p>验证</p>',ARTICLE)
