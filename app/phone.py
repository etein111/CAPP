"""Short-lived installation codes, separate from the permanent desktop links."""
import base64
import hmac
from http.cookies import CookieError, SimpleCookie
import json
import re
import time


def signature(key, purpose):
    return base64.b32encode(hmac.digest(key.encode(), purpose.encode(), 'sha256')).decode().rstrip('=')


def code(key, day):
    return signature(key, f'capp-install:{day}')[:12]


def identify(headers, tokens, cookie_name='capp_device'):
    # The cookie by itself never authenticates a browser request. Cross-origin
    # forms cannot supply our explicit authorization header.
    try:
        cookies = SimpleCookie(headers.get('Cookie', ''))
    except CookieError:
        return None
    value = cookies.get(cookie_name)
    if value and re.fullmatch('[A-Z2-7]{52}',value.value):
        for role, key in tokens.items():
            if hmac.compare_digest(value.value, signature(key, 'capp-device:v1')):
                return role
    return None


def pair(handler):
    if handler.headers.get('Authorization') != 'Bearer install':
        return handler.reply(401)
    try:
        size = int(handler.headers.get('Content-Length','0'))
        if size != 12:
            return handler.reply(400)
        entered = handler.rfile.read(size).decode('ascii')
    except ValueError:
        return handler.reply(400)
    today = int(time.time() // 86400)
    for role, key in handler.server.tokens.items():
        if any(hmac.compare_digest(entered,code(key,d)) for d in (today,today-1)):
            # iOS 17.2+ copies first-party cookies to a new Home Screen app,
            # but does not normally copy Safari's localStorage.
            cookie = (handler.device_cookie + '=' + signature(key, 'capp-device:v1') +
                      '; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=31536000')
            return handler.reply(200,json.dumps({'me':role}).encode(),cookie=cookie)
    return handler.reply(401)
