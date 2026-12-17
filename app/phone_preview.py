"""Private, persistent iPhone sandbox. Never install this handler on the live service."""
import os
from urllib.parse import urlsplit

import deployment
import phone
import server


class PreviewHandler(server.Handler):
    # Safari shares cookies across ports. Test enrollment must not replace the live one.
    device_cookie = 'capp_preview_device'

    def identity(self):
        # Only the sandbox lets a paired tester play either side, even in separate tabs.
        auth = self.headers.get('Authorization')
        if auth in ('Bearer phone-cat', 'Bearer phone-dog'):
            if phone.identify(self.headers, self.server.tokens, self.device_cookie):
                return auth.removeprefix('Bearer phone-')
            return None
        return super().identity()

    def homepage(self, file):
        html = super().homepage(file).replace('我们的小窝', '小窝测试版')
        return html.replace('</header>', '''</header>
<div id="preview-bar" hidden>
  <span>测试数据独立保存</span>
  <button type="button" id="preview-role">切换视角 ⇄</button>
</div>''').replace('输入属于你的配对码，连接两个人的小窝。', '请输入测试配对码。这里可以切换双方视角，数据与正式版分开。')

    def do_GET(self):
        path = urlsplit(self.path).path
        mime = {'/manifest.webmanifest': 'application/manifest+json',
                '/sw.js': 'text/javascript', '/offline.html': 'text/html'}.get(path)
        if not mime:
            return super().do_GET()
        text = server.FILES[path].read_text(encoding='utf-8').replace('我们的小窝', '小窝测试版')
        text = text.replace('家里的 Mac 也要保持唤醒，运行着手机测试。', '重新连接后会回到测试版。')
        self.reply(200, text.encode(), mime + '; charset=utf-8')


if __name__ == '__main__':
    if os.environ.get('CAPP_ENV') != 'development' or not deployment.DEV:
        raise SystemExit('手机测试版必须使用 CAPP_ENV=development')
    os.umask(0o077)
    deployment.DATA.mkdir(mode=0o700, exist_ok=True)
    app = server.create('127.0.0.1', deployment.PORT, deployment.DATA/'presence.sqlite3', managed=True)
    app.RequestHandlerClass = PreviewHandler
    app.serve_forever()
