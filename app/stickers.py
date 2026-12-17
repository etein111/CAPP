"""Paired sticker library. Only public WeChat article links enter the importer."""
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from html import unescape
from html.parser import HTMLParser
from io import BytesIO
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit
from urllib.request import build_opener, HTTPRedirectHandler, Request
from zipfile import ZipFile
import gzip
import http.client
import json
import re
import sqlite3
import threading
import time

from PIL import Image


class ImportProblem(ValueError):
    pass


def canonical(raw, media=False, *, redirect=False):
    if not isinstance(raw, str) or len(raw)>2048 or re.search(r'[\s\\\x00-\x1f]',raw):
        raise ImportProblem('请粘贴完整的公众号文章链接。')
    try:
        u=urlsplit(raw)
    except ValueError:
        raise ImportProblem('链接格式不对。') from None
    if media:
        ok=u.netloc in ('mmbiz.qpic.cn','mmbiz.qlogo.cn','mmbiz.qpic.com') and u.path.startswith('/')
    else:
        ok=u.netloc=='mp.weixin.qq.com' and (re.fullmatch(r'/s/[\w-]{5,128}',u.path,re.ASCII) or (u.path=='/s' and u.query))
    if not ok or u.scheme not in ('http','https') or not raw.isascii():
        raise ImportProblem('请使用 mp.weixin.qq.com 的公众号文章链接。')
    query=u.query
    if not media:
        # Drop tracking and share parameters; persist only the public article identity.
        keys=('__biz','mid','idx','sn','chksm')
        params=dict(parse_qsl(query)) if u.path=='/s' else {}
        if u.path=='/s' and not (params.get('__biz') and params.get('mid')):
            raise ImportProblem('请使用公众号文章的完整分享链接。')
        # WeChat can add transient parameters on its own redirects (e.g. nwr_flag).
        if not redirect:query=urlencode([(key,params[key]) for key in keys if key in params])
    return urlunsplit(('https',u.netloc,u.path,query,''))


class ArticleRedirect(HTTPRedirectHandler):
    max_redirections=3

    def redirect_request(self,req,fp,code,msg,headers,newurl):
        try:
            target=canonical(newurl,req.host!='mp.weixin.qq.com',redirect=True)
        except ImportProblem:
            raise ImportProblem('微信要求验证或链接已变更，请在微信打开原文后重新复制链接。') from None
        return super().redirect_request(req,fp,code,msg,headers,target)


def fetch(url,media=False):
    url=canonical(url,media)
    limit=4_000_000 if media else 8_000_000
    req=Request(url,headers={'User-Agent':'Mozilla/5.0 (compatible; CAPP/1.14; WeChat article reader)',
                             'Accept-Language':'zh-CN,zh;q=0.9','Accept-Encoding':'gzip'})
    try:
        with build_opener(ArticleRedirect()).open(req,timeout=9) as res:
            data=res.read(limit+1)
            if res.headers.get('Content-Encoding')=='gzip' or data.startswith(b'\x1f\x8b'):
                data=gzip.GzipFile(fileobj=BytesIO(data)).read(limit+1)
    except (OSError,EOFError,http.client.HTTPException) as exc:
        raise ImportProblem('微信暂时无法访问，请检查文章能否打开，稍后重试。') from exc
    if len(data)>limit:
        raise ImportProblem('网页或图片太大了。')
    return data


class Article(HTMLParser):
    """Only consider images inside the author's body, not avatars or recommendations."""
    def __init__(self):
        super().__init__()
        self.field=None
        self.tag=None
        self.depth=0
        self.title=self.author=''
        self.photos=[]
        self.after_code=False

    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if not self.field:
            self.field={'activity-name':'title','js_name':'author','js_content':'body'}.get(a.get('id'))
            if self.field:self.tag=tag;self.depth=1
            return
        if tag==self.tag:self.depth+=1
        if self.field!='body' or tag!='img' or len(self.photos)>=160:return
        src=a.get('data-src') or a.get('src') or ''
        if self.after_code:
            self.after_code=False
            return
        if re.search('二维码|扫码|关注公众号|qrcode|wx_fmt=bmp',src+(a.get('alt') or ''),re.I):return
        try:
            url=canonical(src,True)
            ratio=float(a.get('data-ratio') or 1)
            width=int(a.get('data-w') or 0)
        except ValueError:return
        if .72<=ratio<=1.4 and (not width or 80<=width<=1280):
            self.photos.append((url,width))

    def handle_endtag(self,tag):
        if self.field and tag==self.tag:
            self.depth-=1
            if not self.depth:self.field=None

    def handle_data(self,text):
        if self.field=='title':self.title+=text
        if self.field=='author':self.author+=text
        if self.field=='body' and re.search('二维码|扫码领取|长按识别',text):self.after_code=True


def parse(source,url):
    doc=Article();doc.feed(source);doc.close()
    title=' '.join(doc.title.split())[:120];author=' '.join(doc.author.split())[:60]
    if not title or not author:
        raise ImportProblem('微信没有返回文章正文，可能需要验证或文章已失效。')
    widths=Counter(w for _,w in doc.photos if w)
    common,count=widths.most_common(1)[0] if widths else (0,0)
    images=list(dict.fromkeys(src for src,w in doc.photos if not w or count<4 or w==common or 'wx_fmt=gif' in src))
    if not images:raise ImportProblem('这篇文章没有找到适合的表情图片。')
    if len(images)>64:raise ImportProblem('单篇最多提取 64 张，请选择分期文章。')
    issue_pattern=re.compile(r'(?:系列|第|合集|VOL\.?|No\.?|Part)\s*([0-9]{1,5})|([0-9]{1,5})\s*(?:期|弹|辑|套)',re.I)
    issue=issue_pattern.search(title)
    number=int(issue[1] or issue[2]) if issue else 0
    series=re.match(r'[【\[]([^】\]]+)',title)
    label=series[1] if series else (title[:issue.start()] if issue else title)
    internal=issue_pattern.search(label)
    if internal:label=label[:internal.start()]
    label=label.strip(' ！!：:｜|-·') or author
    previous=None
    m=re.search(r'''\bpre_article_link['"]?\s*:\s*['"]([^'"]{1,2048})['"]''',source)
    if m:
        link=unescape(m[1].replace(r'\x26','&').replace(r'\u0026','&').replace(r'\/','/'))
        try:previous=canonical(link)
        except ImportProblem:pass
    return dict(author=author,title=title,series=label,number=number,url=url,previous=previous,images=images)


def checked(data):
    try:
        with Image.open(BytesIO(data),formats=['PNG','JPEG','GIF','WEBP']) as im:
            w,h=im.size
            if min(w,h)<60 or max(w,h)>1280 or not .7<=w/h<=1.43:return None
            # Validate the entire animation, with a total decoded pixel budget.
            frames=0
            for frame in range(241):
                try:im.seek(frame)
                except EOFError:break
                if frame==240 or (frame+1)*w*h>24_000_000:return None
                im.load();frames+=1
            return sha256(data).hexdigest(),Image.MIME[im.format],frames>1,data
    except (Image.DecompressionBombError,ValueError,OSError,IndexError,SyntaxError,KeyError):return None


def init(db):
    db.execute('''CREATE TABLE IF NOT EXISTS sticker_packs (
        id INTEGER PRIMARY KEY, source TEXT UNIQUE, author TEXT, series TEXT,
        number INTEGER, title TEXT, previous TEXT, count INTEGER, complete INTEGER DEFAULT 0)''')
    db.execute('''CREATE TABLE IF NOT EXISTS stickers (
        id INTEGER PRIMARY KEY, pack INTEGER REFERENCES sticker_packs(id),
        ordinal INTEGER, digest TEXT UNIQUE, mime TEXT, animated INTEGER, data BLOB)''')
    db.execute('CREATE INDEX IF NOT EXISTS sticker_order ON stickers(pack,ordinal)')
    for n,count in enumerate([14,17,24],1):
        source=f'builtin:pig:{n}'
        if db.execute('SELECT 1 FROM sticker_packs WHERE source=?',(source,)).fetchone():continue
        with ZipFile(Path(__file__).with_name('pig-stickers.zip')) as z:
            images=[checked(z.read(f'{n}-{i:02}.png')) for i in range(1,count+1)]
        if not all(images):raise ValueError('Invalid built-in sticker')
        save(db,dict(url=source,author='蜡笔小糊',series='猪猪大壮',number=n,title='猪猪大壮'+str(n)),images)


def save(db,info,images):
    db.execute('INSERT OR IGNORE INTO sticker_packs(source,author,series,number,title) VALUES(?,?,?,?,?)',
               tuple(info[k] for k in ('url','author','series','number','title')))
    pack=db.execute('SELECT id FROM sticker_packs WHERE source=?',(info['url'],)).fetchone()[0]
    added=failed=0
    for index,image in enumerate(images):
        if not image:
            failed+=1;continue
        added+=db.execute('INSERT OR IGNORE INTO stickers(pack,ordinal,digest,mime,animated,data) VALUES(?,?,?,?,?,?)',
                          (pack,index,*image)).rowcount
    db.execute('UPDATE sticker_packs SET complete=?, previous=?, count=? WHERE id=?',
               (not failed,info.get('previous'),len(images),pack))
    return dict(pack=pack,added=added,failed=failed,duplicates=len(images)-added-failed)


def catalog(db):
    result=[]
    for pid,author,series,num,title in db.execute('SELECT id,author,series,number,title FROM sticker_packs ORDER BY author,series,number DESC,id DESC'):
        ids=list(db.execute('SELECT id,animated FROM stickers WHERE pack=? ORDER BY ordinal',(pid,)))
        if ids:result.append(dict(id=pid,author=author,series=series,number=num,title=title,items=[i for i,_ in ids],animated=sum(a for _,a in ids)))
    return result


class Importer:
    def __init__(self):
        self.cache={}
        self.lock=threading.Lock()
        self.slots=threading.BoundedSemaphore(2)

    def article(self,link):
        url=canonical(link)
        with self.lock:
            ts,info=self.cache.get(url,(0,None))
        if info and time.monotonic()-ts<900:return info
        info=parse(fetch(url).decode('utf-8','replace'),url)
        with self.lock:
            if len(self.cache)>=48:self.cache.pop(next(iter(self.cache)))
            self.cache[url]=(time.monotonic(),info)
        return info

    def run(self,db,link,save_now):
        if not self.slots.acquire(False):raise ImportProblem('有两篇文章正在处理，稍后重试。')
        try:
            url=canonical(link)
            existing=db.execute('SELECT id,author,series,number,title,previous,count FROM sticker_packs '
                                'WHERE source=? AND complete=1',(url,)).fetchone()
            if existing:
                pack,author,series,number,title,previous,count=existing
                if save_now:return dict(pack=pack,added=0,duplicates=count,failed=0)
                return dict(author=author,series=series,number=number,title=title,url=url,
                            previous=previous,count=count,saved=True)
            info=self.article(url)
            if not save_now:
                return dict({k:v for k,v in info.items() if k!='images'},count=len(info['images']),saved=False)
            if db.execute('SELECT count(*) FROM stickers').fetchone()[0]+len(info['images'])>3000:
                raise ImportProblem('共享库最多存放 3000 张表情。')
            deadline=time.monotonic()+65
            def download(src):
                if time.monotonic()>deadline:return None
                try:return checked(fetch(src,True))
                except ImportProblem:return None
            images=[];size=0
            with ThreadPoolExecutor(max_workers=4) as pool:
                for start in range(0,len(info['images']),4):
                    for image in pool.map(download,info['images'][start:start+4]):
                        if image:size+=len(image[-1])
                        if size>48_000_000:raise ImportProblem('单篇图片总量超过 48 MB。')
                        images.append(image)
            if not any(images):raise ImportProblem('没有下载到可用的表情，请稍后重试。')
            db.execute('BEGIN IMMEDIATE')
            # Another device may have finished the same article during download.
            done=db.execute('SELECT id,count FROM sticker_packs WHERE source=? AND complete=1',(url,)).fetchone()
            if done:return dict(pack=done[0],added=0,duplicates=done[1],failed=0)
            if db.execute('SELECT count(*) FROM stickers').fetchone()[0]+len(images)>3000:
                raise ImportProblem('共享库最多存放 3000 张表情。')
            return save(db,info,images)
        finally:self.slots.release()


def request(handler,write):
    if not handler.identity():return handler.reply(401)
    path=urlsplit(handler.path).path
    try:
        with sqlite3.connect(handler.server.db) as db:
            if not write and path=='/api/stickers':result=catalog(db)
            elif not write:
                m=re.fullmatch(r'/api/stickers/([0-9]{1,18})',path)
                if not m:return handler.reply(404)
                row=db.execute('SELECT data,mime FROM stickers WHERE id=?',(int(m[1]),)).fetchone()
                if not row:return handler.reply(404)
                return handler.reply(200,*row)
            elif path in ('/api/stickers/scan','/api/stickers/import'):
                size=int(handler.headers.get('Content-Length','0'))
                if not 1<=size<=4096:return handler.reply(413)
                body=json.loads(handler.rfile.read(size))
                if not isinstance(body,dict) or set(body)!={'url'}:raise ValueError
                result=handler.server.sticker_importer.run(db,body['url'],path.endswith('/import'))
            else:return handler.reply(404)
    except ImportProblem as exc:return handler.reply(422,json.dumps({'error':str(exc)}).encode())
    except (TypeError,ValueError,RecursionError):return handler.reply(400)
    return handler.reply(200,json.dumps(result,ensure_ascii=False).encode())
