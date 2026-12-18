"""End-to-end games over the real authenticated HTTP API, using disposable data."""
from concurrent.futures import ThreadPoolExecutor
import http.client
import json
from pathlib import Path
import sqlite3
import tempfile
import time
import threading
import unittest

import server


class ArcadeTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.path = Path(temp.name) / 'games.sqlite3'
        self.launch()
        self.state = self.call(0)

    def launch(self):
        self.app = server.create('127.0.0.1', 0, self.path)
        threading.Thread(target=self.app.serve_forever, args=(0.01,), daemon=True).start()
        self.addCleanup(self.app.server_close)
        self.addCleanup(self.app.shutdown)

    def call(self, p, data=None, expect=200):
        client = http.client.HTTPConnection(*self.app.server_address, timeout=6)
        token = self.app.tokens[('cat', 'dog')[p]] if p in [0, 1] else 'stranger'
        try:
            client.request('GET' if data is None else 'POST', '/api/play',
                           json.dumps(data) if data is not None else None,
                           {'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json'})
            res = client.getresponse()
            raw = res.read()
            self.assertEqual(res.status, expect, (raw[:200], data))
            self.assertIn('no-store', res.getheader('Cache-Control'))
            return json.loads(raw) if raw else None
        finally:
            client.close()

    @property
    def g(self):
        return self.state['game']

    def command(self, op, v):
        game = self.g or {}
        return dict(rev=self.state['rev'], id=game.get('id'), round=game.get('round'), op=op, v=v)

    def send(self, op, v, p=0):
        self.state = self.call(p, self.command(op, v))
        return self.g

    def move(self, v, p=None):
        return self.send('move', v, self.g['turn'] if p is None else p)

    def start(self, kind):
        self.send('start', kind)
        self.assertFalse(self.g['result'])
        self.before = self.state['stars']
        self.supplies = self.state['companions']['bag'].copy()

    def finished(self, expected=None):
        result = self.g['result']
        self.assertIsNotNone(result)
        if expected is not None:
            self.assertEqual(result['winner'], expected)
        peer = self.call(1)
        self.assertEqual(peer['game']['result'], result)
        self.assertEqual(peer['stars'], self.before+result['stars'])
        self.supplies[result['supply']] += 1
        self.assertEqual(peer['companions']['bag'], self.supplies)
        self.assertEqual(peer['history'][0]['kind'], self.g['kind'])
        cards = [c for c in peer['cards'] if c['match'] == self.g['id']]
        self.assertEqual(len(cards), 2 if result['winner'] in [0, 1] else 1)
        self.assertTrue(all('text' not in card for card in cards))
        self.call(0, self.command('move', 0), 400)
        self.assertEqual(self.call(0)['rev'], peer['rev'])

    def test_truth_consent_sealing_and_discard(self):
        self.send('invite', ['truth', 133])
        self.send('accept', self.state['invite']['id'], 1)
        self.assertEqual(self.g['phase'], 'consent')
        self.move(['yes', 0], 0)
        self.assertNotIn('card', self.call(1)['game'])
        for action in [['yes', 0], ['answer', 0, 'early'], ['skip', 0]]:
            self.call(0, self.command('move', action), 400)
        self.move(['day', 0], 1)
        self.assertEqual(self.g['mode'], 3)
        self.assertLess(self.g['card'], 144)
        first = self.g['card']
        for text in [True, ' ', 'a' * 281, ['a']]:
            self.call(0, self.command('move', ['answer', 1, text]), 400)
        self.move(['answer', 1, 'secret letter'], 0)
        self.assertNotIn('secret letter', json.dumps(self.call(1)))
        self.assertNotIn('truthRecent', self.state)
        self.send('start', 'gomoku')
        other = self.call(1)
        self.assertNotIn('secret letter', json.dumps(other))
        self.assertEqual(other['saved']['truth']['ready'], [True, False])
        self.state = self.call(1, dict(self.command('move', ['skip', 1]), id=other['saved']['truth']['id']))
        self.assertNotEqual(first, self.g['card'])
        self.assertEqual(self.g['round'], 1)
        self.assertEqual(self.g['ready'], [False, False])
        self.call(0, self.command('move', ['answer', 1, 'late']), 400)
        self.send('leave', self.g['id'])
        self.assertFalse(self.state['history'])
        with sqlite3.connect(self.path) as db:
            self.assertNotIn('secret letter', db.execute('SELECT state FROM arcade').fetchone()[0])

    def test_truth_simultaneous_reveal_read_and_settle(self):
        self.start(['truth', 163])
        self.move(['yes', 0], 1)
        self.move(['yes', 0], 0)
        seen = set()
        for n in range(1, 4):
            self.assertTrue(168 <= self.g['card'] < 180)
            seen.add(self.g['card'])
            answers = [f'private-{n}-a', f'private-{n}-b']
            commands = [self.command('move', ['answer', n, text]) for text in answers]
            with ThreadPoolExecutor(max_workers=2) as pool:
                states = list(pool.map(self.call, [0, 1], commands))
            self.state = max(states, key=lambda v: v['rev'])
            self.assertEqual(self.g['answers'], answers)
            self.assertEqual(self.g['ready'], [False, False])
            self.call(1, self.command('move', ['skip', n]), 400)
            stamp = self.command('move', ['stamp', n, 2])
            self.move(['stamp', n, 3], 1)
            self.state = self.call(0, stamp)
            self.assertEqual(self.call(1)['game']['stamps'], [2, 3])
            self.move(['read', n], 1)
            self.assertEqual(self.g['answers'], answers)
            self.call(1, self.command('move', ['read', n]), 400)
            self.move(['read', n], 0)
            with sqlite3.connect(self.path) as db:
                self.assertNotIn('private-', db.execute('SELECT state FROM arcade').fetchone()[0])
        self.assertEqual(len(seen), 3)
        self.finished('team')
        self.assertEqual(self.g['result']['coins'], 5)
        self.assertEqual(self.g['result']['stars'], 10)
        self.start(['truth', 163])
        self.assertEqual(self.g['phase'], 'consent')
        self.move(['yes', 0], 0)
        self.move(['yes', 0], 1)
        self.assertNotIn(self.g['card'], seen)

    def test_world_delivery_retry_and_receipt_privacy(self):
        self.send('world', ['make', 0])
        self.send('world', ['make', 9])
        send = dict(self.command('world', ['send', 0, 1, '给你']), receipt='relay-send-1')
        delivered = self.call(0, send)
        self.assertEqual(self.call(0, send), delivered)
        self.state = self.call(1)
        self.assertNotIn('relay-send-1', self.state['receipts'])
        self.assertEqual(len(self.state['world']['post']), 1)
        gift = self.state['world']['post'][0]
        self.assertNotIn('note', gift)
        self.assertNotIn('item', gift)
        take = dict(self.command('world', ['receive', gift['id']]), receipt='relay-unpack-1')
        with ThreadPoolExecutor(2) as pool:
            result = list(pool.map(lambda _: self.call(1, take), range(2)))
        self.assertEqual(result[0], result[1])
        self.assertEqual(len(result[1]['world']['memories']), 1)
        self.assertEqual(result[1]['life']['xp'], [3,3])
        self.assertEqual(result[1]['rev'], delivered['rev']+1)
        self.state = result[1]
        self.send('world', ['cardMail', 0, '回家啦'])
        self.assertEqual(len(self.call(0)['life']['mail']), 1)
        self.assertEqual(self.call(1, take)['rev'], self.state['rev'])

    def test_world_pair_harvest_race_and_recovery(self):
        self.start('gomoku')
        game = self.g.copy()
        self.send('world', ['plant', 0, 0])
        plot = self.state['world']['plots'][0]
        self.call(1, self.command('world', ['pick', 0]), 400)
        self.call(1, self.command('world', ['plant', 0, 1]), 400)
        self.send('world', ['water', 0], 1)
        self.assertLess(self.state['world']['plots'][0]['ready'], plot['ready'])
        self.send('world', ['feedSoil', 0])
        self.call(1, self.command('world', ['water', 0]), 400)
        with sqlite3.connect(self.path) as db:
            raw = json.loads(db.execute('SELECT state FROM arcade').fetchone()[0])
            raw['world']['plots'][0]['ready'] = 1
            db.execute('UPDATE arcade SET state=?', (json.dumps(raw),))
        cmd = self.command('world', ['pick', 0])
        def pick(p):
            client = http.client.HTTPConnection(*self.app.server_address, timeout=6)
            try:
                token = self.app.tokens[('cat', 'dog')[p]]
                client.request('POST', '/api/play', json.dumps(cmd), {'Authorization':'Bearer '+token})
                return client.getresponse().status
            finally:
                client.close()
        with ThreadPoolExecutor(2) as pool:
            self.assertEqual(sorted(pool.map(pick, [0, 1])), [200, 409])
        self.app.shutdown()
        self.launch()
        saved = self.call(1)
        self.assertEqual(saved['world']['bag']['小麦'], 11)
        self.assertIsNone(saved['world']['plots'][0])
        self.assertEqual(saved['game'], game)

    def test_world_craft_gift_daily_and_fish(self):
        stars = self.state['stars']
        self.send('world', ['make', 0])
        self.send('world', ['make', 9], 1)
        self.assertEqual(self.state['world']['bag']['小麦'], 4)
        self.call(0, self.command('world', ['make', 9]), 400)
        self.send('world', ['send', 0])
        self.assertEqual(self.state['stars'], stars+2)
        gift = self.call(1)['world']['post'][0]
        self.assertEqual(self.state['world']['post'][0]['item'], '草莓蛋糕')
        self.assertNotIn('item', gift)
        self.call(0, self.command('world', ['receive', gift['id']]), 400)
        self.send('world', ['receive', gift['id']], 1)
        self.assertEqual(self.state['world']['memories'][0]['title'], '草莓蛋糕')
        self.assertEqual(self.state['life']['xp'], [3, 3])
        self.call(1, self.command('world', ['receive', gift['id']]), 400)
        self.send('world', ['tree'])
        self.call(0, self.command('world', ['tree']), 400)
        self.send('world', ['tree'], 1)
        self.assertEqual(self.state['world']['bag']['星露'], 1)
        self.send('world', ['cast'])
        line = self.state['world']['lines'][0]['id']
        self.call(1, self.command('world', ['reel', line]), 400)
        self.send('world', ['reel', line])
        self.assertEqual(sum(self.state['world']['caught']), 0)
        self.call(0, self.command('world', ['reel', line]), 400)

    def test_world_trails_are_ephemeral_and_independent_of_play(self):
        def trail(role, point, code=200):
            client = http.client.HTTPConnection(*self.app.server_address, timeout=6)
            try:
                token = self.app.tokens.get(role, 'invalid')
                status = point == 'read'
                client.request('GET' if status else 'POST', '/api/status' if status else '/api/trail',
                               None if status else json.dumps(point), {'Authorization':'Bearer '+token})
                res = client.getresponse()
                self.assertEqual(res.status, code)
                if status:
                    return json.loads(res.read())['trails']
            finally:
                client.close()
        trail('guest', [340, 450, 1], 401)
        for invalid in ([100, 200, 6], [100, 200, 21], [-1, 300, 1], [12, True, 1], [0, 1], {'dog': [1, 2, 3]}):
            trail('cat', invalid, 400)
        point = [340, 450, 1]
        trail('cat', point)
        self.assertEqual(trail('dog', 'read')['cat'][:3], point)
        self.assertIsNone(trail('dog', 'read')['dog'])
        trail('cat', [740, 820, 10])
        self.assertEqual(trail('dog', 'read')['cat'][:3], [740, 820, 10])
        trail('cat', None)
        self.assertIsNone(trail('dog', 'read')['cat'])
        self.assertEqual(self.state['rev'], self.call(1)['rev'])

    def test_gomoku_auth_turn_conflict_and_recovery(self):
        self.call(2, expect=401)
        self.call(2, {'rev': 0}, 401)
        self.start('gomoku')
        first = self.command('move', 0)
        self.call(1, first, 400)
        self.move(0)
        self.call(0, first, 409)
        self.call(1, self.command('move', 0), 400)
        old = self.app.tokens
        self.app.shutdown()
        self.launch()
        self.assertEqual(old, self.app.tokens)
        self.assertEqual(self.g, self.call(1)['game'])
        for i in [1, 14, 2, 28, 3, 42, 4, 56]:
            self.move(i)
        self.finished(0)
        self.assertEqual(self.g['result']['coins'],4)
        self.assertEqual(self.call(1)['station']['coins'],16)
        self.assertEqual(set(self.g['line']), {0, 14, 28, 42, 56})
        self.start('gomoku')
        self.assertEqual(self.state['station']['coins'],16)
        self.assertEqual(self.g['turn'], 1)

    def test_gomoku_and_market_keep_independent_progress(self):
        self.start('market')
        market = self.move('roll')
        self.start(['gomoku', 15])
        board = self.move(112)
        self.assertEqual(self.state['saved']['market'], market)
        self.call(0, self.command('start', 'market'), 400)
        self.call(1, self.command('start', 'gomoku'), 400)

        self.app.shutdown()
        self.launch()
        peer = self.call(1)
        self.assertEqual(peer['game'], board)
        self.assertEqual(peer['saved']['market'], market)
        # The other phone can still play the exact dice it rolled before switching.
        self.state = self.call(0, dict(rev=peer['rev'], op='move', id=market['id'], v=sum(market['dice'])))
        self.assertEqual(self.state['saved']['gomoku'], board)
        moved = self.g
        self.state = self.call(1, dict(rev=self.state['rev'], op='move', id=board['id'], v=113))
        self.assertEqual(self.g['record'], [112, 113])
        self.assertEqual(self.state['saved']['market'], moved)
        self.send('leave', board['id'])
        self.assertEqual(self.g, moved)
        self.assertFalse(self.state['cards'])
        self.assertEqual(self.state['stars'], 15)

    def test_saved_games_keep_secrets_and_settle_only_once(self):
        self.start('code')
        self.start('sketch')
        self.start('rps')
        self.move(2, 0)
        self.start('gomoku')
        saved = self.call(1)['saved']
        self.assertNotIn('secret', saved['code'])
        self.assertNotIn('word', saved['sketch'])
        self.assertNotIn('moves', saved['rps'])
        self.assertIsNone(saved['rps']['mine'])
        self.assertEqual(saved['rps']['ready'], [True, False])
        for cell in [0, 13, 1, 14, 2, 15, 3, 16, 4]:
            self.move(cell)
        self.finished(0)
        won = self.g
        self.start('four')
        self.call(1, dict(rev=self.state['rev'], op='move', id=won['id'], v=17), 400)
        self.assertEqual(self.call(1)['saved']['gomoku'], won)
        self.assertEqual(len(self.state['cards']), 2)
        self.start('gomoku')
        self.assertEqual(self.g['first'], 1)
        self.assertNotIn('gomoku', self.state['saved'])

    def test_four(self):
        self.start('four')
        for col in [0, 1, 0, 1, 0, 2, 0]:
            self.move(col)
        self.finished(0)
        self.assertEqual(set(self.g['line']), {35, 28, 21, 14})

    def test_reversi(self):
        self.start('reversi')
        self.call(0, self.command('move', 0), 400)
        for _ in range(32):
            self.move(self.g['legal'][0])
            self.assertEqual(self.g['score'], [self.g['board'].count(i) for i in (0, 1)])
            if self.g['result']:
                break
        self.finished()
        self.assertFalse(self.g['legal'])

    def test_boxes(self):
        self.start('boxes')
        for i in range(24):
            self.move(i)
        self.finished()
        self.assertEqual(sum(self.g['score']), 9)

    def test_memory(self):
        self.start('memory')
        self.assertEqual(self.g['tiles'], [None]*16)
        seen = {}
        # Learn each pair by actual flips, never by inspecting the hidden deck.
        for i in range(0, 16, 2):
            for j in [i, i+1]:
                self.move(j)
                seen.setdefault(self.g['tiles'][j], []).append(j)
            if self.g['open']:
                self.move('cover')
        for pair in seen.values():
            if self.g['board'][pair[0]] == -1:
                for j in pair:
                    self.move(j)
        self.finished()
        self.assertEqual(sum(self.g['score']), 8)

    def test_snacks(self):
        self.start('snacks')
        self.move(4)
        self.move(1)
        self.call(0, self.command('move', 4), 400)
        while self.g['left']:
            last = self.g['turn']
            self.move(min(3, self.g['left']))
        self.finished(1-last)

    def test_puzzle(self):
        from collections import deque
        self.start('puzzle')
        queue = deque([(tuple(self.g['board']), [])])
        seen = set()
        while queue:
            board, moves = queue.popleft()
            if board == tuple(range(9)):
                break
            if board in seen:
                continue
            seen.add(board)
            h = board.index(8)
            for i in range(9):
                if abs(h//3-i//3) + abs(h%3-i%3) != 1:
                    continue
                new = list(board)
                new[h], new[i] = new[i], new[h]
                queue.append((tuple(new), moves+[i]))
        self.assertTrue(0 < len(moves) <= 12)
        for i in moves:
            self.move(i)
        self.finished('team')

    def test_code(self):
        from itertools import permutations
        self.start('code')
        self.assertNotIn('secret', self.g)
        self.call(0, self.command('move', '222'), 400)
        choices = [''.join(d) for d in permutations('0123456789', 3)]
        for _ in range(12):
            value = choices[0]
            self.move(value)
            row = self.g['tries'][-1]
            if self.g['result']:
                break
            choices = [word for word in choices if sum(a == b for a, b in zip(word, value)) == row['a']
                       and len(set(word) & set(value)) == row['a'] + row['b']]
        self.finished()
        self.assertEqual(self.g['tries'][-1]['a'], 3)

    def test_sketch(self):
        self.start('sketch')
        word = self.g['word']
        drawing = [[0, 2, 30, 50, 90, 222], [1, 0, 210, 212]]
        self.call(0, self.command('move', [[1, 0, 601, 0]]), 400)
        self.move(drawing)
        other = self.call(1)['game']
        self.assertEqual(other['strokes'], drawing)
        self.assertNotIn('word', other)
        self.move(word)
        self.move('next')
        self.assertNotIn('word', self.call(0)['game'])
        self.move(drawing)
        for wrong in ['x', 'y', 'z']:
            self.move(wrong)
        self.finished('team')
        self.assertEqual([r['hit'] for r in self.g['rounds']], [True, False])

    def fixture(self, **fields):
        # Pin chance outcomes in the disposable DB, then exercise the public API.
        with sqlite3.connect(self.path) as db:
            raw = json.loads(db.execute('SELECT state FROM arcade').fetchone()[0])
            raw['game'].update(fields)
            db.execute('UPDATE arcade SET state=?', (json.dumps(raw),))
        self.state = self.call(0)

    def test_mine_push_only_shares_current_board_and_detects_gaps(self):
        def changes(opt_in=True):
            client = http.client.HTTPConnection(*self.app.server_address, timeout=3)
            headers = {'Authorization': 'Bearer ' + self.app.tokens['dog']}
            if opt_in:
                headers['X-Mine-Updates'] = '1'
            try:
                client.request('GET', '/api/changes', headers=headers)
                return json.loads(client.getresponse().read())
            finally:
                client.close()
        self.start('sketch')
        self.start(['mine', 103, False, 'sea'])
        before = changes()
        self.move([0, -1])
        frame = changes()['mine']
        self.assertEqual(frame, dict(rev=self.state['rev'], previous=before['cursor'],
                                     game=self.call(1)['game']))
        self.assertNotIn('mine', changes(False))
        self.move([0, -1])
        self.assertNotEqual(changes()['mine']['previous'], before['cursor'])
        self.start('memory')
        self.assertNotIn('mine', changes())

    def test_mine_cast_validation_and_coop(self):
        self.start(['mine', 3])
        first = self.command('move', [0, -1])
        self.call(1, first, 400)
        for bad in [[73, -1], [0, 2], [0, False], [1.5, 0], [0, 0, 999], 'ready', 3]:
            self.call(0, self.command('move', bad), 400)
        self.assertEqual(self.call(1)['game'], self.g)
        self.move([0, -1])
        self.call(0, first, 409)
        # Aim down a known seam; both clients must agree through each camp.
        for stage in range(1, 4):
            self.assertEqual(self.g['round'], stage)
            self.assertEqual(self.call(1)['game'], self.g)
            self.fixture(rocks=[dict(id=i, k=3, x=200, y=135+45*i) for i in range(8)])
            for _ in range(8):
                self.move([0, -1])
            if stage < 3:
                self.move('ready')
                self.move('ready')
        self.finished('team')

    def test_mine_contact_tools_key_and_relay(self):
        self.start('mine')
        def field(*items):
            return [dict(id=i, k=k, x=x, y=y) for i, (k, x, y) in enumerate(items)]
        self.fixture(rocks=field((3, 200, 360), (2, 200, 170), (0, 130, 340)))
        self.move([0, 1])
        self.assertEqual(self.g['score'], [260, 0])
        self.move([0, -1])
        self.assertEqual(self.g['score'], [260, 10])
        self.call(0, self.command('move', [0, 1]), 400)
        self.fixture(rocks=field((6, 200, 290), (7, 100, 180), (4, 100, 250), (0, 300, 200)))
        self.move([0, -1])
        self.assertTrue(self.g['last']['locked'])
        self.assertEqual(len(self.g['rocks']), 4)
        self.move([-45, 0])
        self.assertEqual([r['k'] for r in self.g['last']['taken']], [7, 4])
        self.assertEqual(self.g['double'], [True, False])
        self.move([0, -1])
        self.assertEqual(self.g['last']['points'], 840)
        self.assertEqual(self.g['double'], [False, False])
        self.assertEqual(self.call(1)['game'], self.g)

    def test_mine_camp_and_race(self):
        self.start(['mine', 103])
        self.fixture(left=[1, 0], coins=[5, 12], rocks=[dict(id=0, k=1, x=200, y=330)])
        self.move([72, -1])
        self.assertEqual(self.g['phase'], 'camp')
        self.call(0, self.command('move', 2), 400)
        self.move(2)
        self.move(4)
        self.assertEqual(self.g['coins'][1], 0)
        self.call(1, self.command('move', 0), 400)
        self.move('ready')
        self.move(3)
        self.move('ready')
        self.assertEqual(self.g['turn'], 1)
        self.assertEqual(self.g['left'], [10, 11])
        self.assertEqual(self.g['gear'][1][2:], [1, 0, 0])
        self.assertEqual(self.g['gear'][0][3], 1)
        self.fixture(rocks=[dict(id=0, k=1, x=200, y=330)])
        self.move([0, -1])
        self.assertEqual(self.g['last']['points'], 280)
        self.move('ready')
        self.move('ready')
        self.fixture(rocks=[dict(id=0, k=1, x=200, y=330)])
        for _ in range(20):
            self.move([72, -1])
        self.finished(1)

    def test_mine_shop_turn_balance_and_gilded_delivery(self):
        self.start('mine')
        self.fixture(rocks=[dict(id=i,k=k,x=200,y=160+70*i) for i,k in enumerate([2,0,0,1])])
        purchase=self.command('move',['buy',5])
        self.call(1,purchase,400)
        for invalid in [-1,9,False,'5',1.5]:
            self.call(0,self.command('move',['buy',invalid]),400)
        self.move(['buy',5])
        self.call(0,purchase,409)
        self.call(0,self.command('move',['buy',5]),400)
        self.assertEqual((self.g['coins'],self.g['turn'],self.g['left']),([2,5],0,[10,10]))
        self.assertEqual(self.call(1)['game'],self.g)
        self.move([0,5])
        self.assertEqual((self.g['gear'][0][5],self.g['last']['points']),(0,200))
        self.move([0,-1])
        self.assertEqual(self.g['coins'],[5,8])  # Each got a find and a shared bounty.
        self.call(0,self.command('move',[0,5]),400)
        self.move([0,-1])
        self.assertEqual(self.g['coins'],[6,8])
        self.assertEqual(self.state['stars'],self.before)

    def test_mine_rebound_and_auto_unlock_on_last_hook(self):
        self.start('mine')
        self.fixture(left=[1,0],double=[True,False],chain=[2,0],coins=[6,5],gain=[0,600],score=[0,600],
                     rocks=[dict(id=0,k=6,x=200,y=300)])
        self.move(['buy',7])
        self.move([0,-1])
        self.assertEqual(self.g['last']['points'],0)
        self.assertEqual(self.g['left'],[1,0])
        self.assertEqual(self.g['chain'],[2,0])
        self.assertEqual(self.g['gear'][0][7],0)
        self.move(['buy',6])
        self.move([0,-1])
        self.assertTrue(self.g['key'])
        self.assertEqual(self.g['gear'][0][6],0)
        self.assertEqual(self.g['score'],[920,600])
        self.assertEqual(self.g['phase'],'camp')

    def test_mine_race_private_orders_and_extension_limit(self):
        self.start(['mine',103])
        self.fixture(coins=[24,5],rocks=[dict(id=i,k=k,x=200,y=160+60*i)
                                        for i,k in enumerate([0,1,1,3,3])])
        self.move(['buy',4])
        self.assertEqual(self.g['left'],[11,10])
        self.call(0,self.command('move',['buy',4]),400)
        self.move(['buy',8])
        self.call(0,self.command('move',['buy',8]),400)
        for _ in range(3):self.move([0,-1])
        self.assertEqual(self.g['coins'],[15,6])
        self.move([0,-1]);self.move([0,-1])
        self.assertEqual(self.g['last']['points'],370)
        self.assertEqual(self.g['coins'],[18,9])
        self.move('ready');self.move(4);self.move('ready')
        self.assertEqual(self.g['left'],[11,10])
        self.move([72,-1])
        self.call(0,self.command('move',['buy',4]),400)
        self.assertEqual(self.call(1)['game'],self.g)

    def test_mine_out_of_hooks(self):
        self.start('mine')
        self.fixture(rocks=[dict(id=0, k=1, x=200, y=330)])
        for _ in range(20):
            self.move([72, -1])
        self.finished('miss')
        self.assertEqual(self.g['result']['stars'], 2)

    def test_mine_moving_catch_uses_tap_time_and_shared_aim(self):
        self.start(['mine',3,False,'sea'])
        self.assertEqual(self.g['left'],[10,10])
        self.assertEqual({r['k'] for r in self.g['rocks'] if 'fly' in r},{12,13,14})
        cue=dict(self.command('mineAim',32),casts=0)
        self.call(1,cue,409)
        self.call(0,dict(cue,v=73),400)
        self.call(0,cue)
        self.assertEqual(self.call(1)['rev'],self.state['rev'])
        at=int(time.time()*1000)-1200
        fish=dict(id=1,k=12,x=200,y=202,fly=dict(speed=.001,phase=0,rx=150,ry=18,orbit=False))
        self.fixture(rocks=[fish,dict(id=2,k=0,x=200,y=360)],resumeAt=at,fishing=[1,0])
        self.call(0,self.command('move',[0,-1,at-6000]),400)
        self.move([0,-1,at])
        self.assertEqual(self.g['last']['taken'][0]['x'],200)
        self.assertEqual(self.g['last']['points'],260)
        self.assertEqual([r['id'] for r in self.g['rocks']],[2])
        self.assertEqual(self.call(1)['game'],self.g)
        self.call(0,cue,409)

    def test_mine_route_invitation_and_star_gate(self):
        self.call(0,self.command('start',['mine',3,False,'invalid']),400)
        self.send('invite',['mine',103,False,'space'])
        self.send('accept',self.state['invite']['id'],1)
        self.assertEqual(self.g['world'],'space')
        self.assertEqual({r['k'] for r in self.g['rocks'] if 'fly' in r},{15,16,17})
        self.fixture(rocks=[dict(id=0,k=15,x=205,y=200)])
        self.move([0,-1])
        self.assertEqual(self.g['last']['points'],295)
        self.move('ready');self.move('ready')
        self.assertEqual({r['k'] for r in self.g['rocks'] if 'fly' in r},{20,21,22})

    def test_mine_sprint_crossing_casts_and_deadline(self):
        self.start(['mine',245,False,'forest'])
        self.assertEqual([sum(r['k']==k for r in self.g['rocks']) for k in (18,19)],[2,2])
        ready=self.command('move','ready')
        self.call(0,ready);self.state=self.call(1,ready)
        self.assertEqual(self.g['endsAt']-self.g['resumeAt'],45000)
        self.call(0,self.command('move','finish'),400)
        now=int(time.time()*1000)
        self.fixture(resumeAt=now-1000,rocks=[dict(id=1,k=18,x=200,y=201)])
        cmds=[self.command('move',['cast',0,angle,now]) for angle in (30,-30)]
        with ThreadPoolExecutor(2) as pool:
            list(pool.map(self.call,[0,1],cmds))
        self.state=self.call(0)
        caught=next(i for i,h in enumerate(self.g['hooks']) if h['rock'])
        self.assertTrue(self.g['hooks'][1-caught]['lost'])
        self.call(caught,cmds[caught],409)
        hooks=self.g['hooks'];hooks[caught]['end']=now-1
        self.fixture(hooks=hooks,endsAt=now)
        self.move('finish',0)
        self.assertEqual(self.g['score'][caught],40)
        self.assertEqual(self.g['packs'][caught],[2,1])
        self.finished(caught)

    def test_mine_sprint_weights_ice_boost_and_late_delivery(self):
        self.start(['mine',260,False,'candy'])
        self.move('ready',0);self.move('ready',1)
        now=int(time.time()*1000)
        self.fixture(resumeAt=now-5000,rocks=[dict(id=p,k=k,x=130+140*p,y=320) for p,k in enumerate([1,3])])
        self.move(['cast',0,0,now],0);self.move(['cast',0,0,now],1)
        a,b=self.g['hooks']
        self.assertGreater(a['end']-a['resume'],b['end']-b['resume'])
        self.call(0,self.command('move',['cast',1,10,now]),400)
        a.update(contact=now-200,resume=now-100)
        self.fixture(hooks=[a,b]);self.move(['ice',1,a['id']],1)
        frozen=self.g['hooks'][0]
        self.assertEqual(frozen['end'],a['end']+1800)
        self.assertEqual(self.g['packs'][1],[1,0])
        self.call(1,self.command('move',['ice',2,a['id']]),400)
        self.move(['boost',1,a['id']],0)
        boosted=self.g['hooks'][0]
        self.assertLess(boosted['end'],a['end'])
        self.assertAlmostEqual(boosted['base'],frozen['base'])
        self.assertEqual(self.g['packs'][0],[0,1])
        self.fixture(endsAt=now-1)
        self.move('finish',1);self.finished('tie')
        self.assertEqual(self.g['score'],[0,0])

    def test_mine_forest_collection_and_candy_streak(self):
        self.start(['mine',103,False,'forest'])
        for kinds,bonus in [([20,21,22],360),([23,24,25],140)]:
            self.fixture(rocks=[dict(id=i,k=k,x=200,y=140+i*60) for i,k in enumerate(kinds)],left=[5,0],turn=0)
            for _ in kinds:self.move([0,-1])
            self.assertIn('+'+str(bonus),self.g['last']['events'][0])
            self.move('ready');self.move('ready')

    def test_market_worlds_keep_separate_turns_and_decks(self):
        self.start('market')
        old = self.move('roll')
        for invalid in [['market', 80, False, 'unknown'], ['market', 40, False, []],
                        ['gomoku', 13, False, 'sea']]:
            self.call(1, self.command('start', invalid), 400)
        sea = self.send('start', ['market', 80, False, 'sea'], 1)
        self.fixture(phase='walk', dice=[2, 3], deck=[[16], []])
        self.move(5)
        self.move('draw')
        self.start(['market', 40, False, 'space'])
        self.call(0, self.command('start', ['market', 40, False, 'sea']), 400)
        other = self.call(1)
        self.assertEqual(other['saved']['market'], old)
        paused = other['saved']['market:sea']
        self.assertEqual((paused['id'], paused['card'], paused['turn']), (sea['id'], 16, 1))
        self.assertNotIn('deck', paused)
        cmd = dict(id=paused['id'], rev=other['rev'], op='move', v=['resolve', 1])
        self.call(0, cmd, 400)
        self.state = self.call(1, cmd)
        self.assertEqual((self.g['world'], self.g['pos'][1], self.g['shield'][1]), ('sea', 17, 1))
        self.assertEqual(self.g['album'][0]['label'], '前进 12 格 · 海星滩')
        self.assertEqual(self.state['saved']['market:space']['days'], 40)
        self.assertEqual(self.call(0), self.state)
        self.send('leave', self.g['id'])
        self.assertEqual(self.g['world'], 'space')
        self.assertEqual(self.state['saved']['market'], old)

    def test_market_world_stations_and_card_landings(self):
        self.start(['market', 80, False, 'space'])
        self.fixture(phase='walk', pos=[28, 0], dice=[1, 1], deck=[[], [30, 3]])
        self.move(2)
        self.assertEqual(self.g['phase'], 'station')
        self.move('special')
        self.assertEqual((self.g['phase'], self.g['pos'][0]), ('draw', 34))
        self.move('draw')
        self.move(['resolve', 1])  # Next Galactic Post passes home and draws again.
        self.assertEqual((self.g['phase'], self.g['pos'][0], self.g['cash'][0]), ('draw', 4, 1400))
        self.move('draw')
        self.assertEqual(self.g['card'], 3)
        self.start(['market', 80, False, 'sea'])
        self.fixture(phase='station', pos=[10, 0], shield=[2, 0])
        self.move('special')
        self.assertEqual((self.g['cash'][0], self.g['shield'][0]), (1340, 2))
        self.start(['market', 80, False, 'grove'])
        self.fixture(phase='station', pos=[30, 0], coupon=[70, 0])
        self.move('special')
        self.assertEqual(self.g['coupon'], [100, 0])
        self.fixture(phase='walk', dice=[2, 3], deck=[[19], []])
        self.move(5)
        self.move('draw')
        self.move(['resolve', 1])
        self.assertEqual((self.g['reroll'], self.g['coupon']), ([0, 1], [100, 60]))
        self.assertEqual([x['key'] for x in self.g['motion']['items']], ['coupon', 'reroll'])

    def test_market(self):
        self.start(['market', 40])
        self.assertEqual(len(self.g['level']), 40)
        for _ in range(550):
            g = self.g
            self.assertNotIn('deck', g)
            self.assertGreaterEqual(min(g['cash']), 0)
            if g['result']:
                break
            p = g['turn']
            action = {'roll': 'roll', 'walk': sum(g['dice']), 'buy': 'auction',
                      'auction': 'pass', 'rest': 'end', 'draw': ['draw', 0], 'letter': ['resolve', 0],
                      'station': 'cash', 'debt': 'bankrupt'}[g['phase']]
            if g['phase'] == 'buy' and g['cash'][p] >= 650:
                action = 'buy'
            if g['phase'] == 'debt':
                if g['cash'][p] >= g['debt']['amount']:
                    action = 'pay'
                else:
                    for i, owner in enumerate(g['owner']):
                        if p == owner and not g['lien'][i]:
                            action = ['loan', i]
                            break
            self.move(action)
        self.finished()
        if self.g['step'] == 80 and self.g['result']['why'].startswith('40'):
            a, b = self.g['score']
            self.assertEqual(self.g['result']['winner'], 'tie' if a == b else int(b > a))

    def test_market_auction_mortgage_and_trade(self):
        self.start('market')
        self.fixture(phase='walk', dice=[2, 2])
        self.call(0, self.command('move', 3), 400)
        self.move(4)
        self.assertEqual(self.g['travel'], {'id': 1, 'p': 0, 'from': 0, 'steps': 4})
        self.move('auction')
        self.call(1, self.command('move', ['bid', 69]), 400)
        self.move(['bid', 70])
        self.move(['bid', 90])
        self.move('pass')
        self.assertEqual(self.g['owner'][4], 0)
        self.assertEqual(self.g['receipt'], dict(kind='build', i=4, p=0, before=0, cost=90))
        self.assertEqual(self.g['cash'], [1110, 1200])
        self.assertEqual(self.g['turn'], 1)
        self.call(1, self.command('move', ['loan', 4]), 400)
        self.move(['trade', None, 4, 150])
        self.call(1, self.command('move', 'yes'), 400)
        self.move('yes')
        self.assertEqual(self.g['cash'], [1260, 1050])
        self.assertEqual(self.g['motion']['trade'], [4])
        self.assertEqual(self.g['motion']['entries'][0]['delta'], [150, -150])
        self.assertEqual(self.g['owner'][4], 1)
        self.move(['loan', 4])
        self.assertEqual(self.g['score'][1], 1183)
        self.call(1, self.command('move', ['loan', 4]), 400)
        self.call(1, self.command('move', ['build', 4]), 400)
        self.move(['redeem', 4])
        self.assertEqual(self.g['cash'][1], 1043)
        self.move(['build', 4])
        self.call(1, self.command('move', ['build', 4]), 400)
        self.move(['sell', 4])
        self.assertEqual(self.g['cash'][1], 1019)
        self.assertEqual(self.g['level'][4], 1)

    def test_market_debt_rescue_and_bankruptcy(self):
        self.start('market')
        owners, levels = self.g['owner'], self.g['level']
        owners[1], levels[1], owners[4], levels[4] = 0, 2, 1, 3
        self.fixture(owner=owners, level=levels, cash=[12, 700], phase='walk', dice=[2, 2])
        self.move(4)
        self.assertEqual(self.g['debt']['amount'], 104)
        self.assertNotIn('receipt', self.g)
        self.assertEqual(self.g['cash'], [12, 700])
        self.assertEqual(self.g['motion']['entries'], [])
        for bad in ['pay', 'bankrupt', 'roll', ['loan', 1]]:
            self.call(0, self.command('move', bad), 400)
        self.move(['sell', 1])
        self.move(['loan', 1])
        self.move('pay')
        self.assertEqual(self.g['receipt'], dict(kind='rent', i=4, p=0, to=1, amount=104))
        self.assertEqual(self.g['cash'], [4, 804])
        self.assertEqual(self.g['turn'], 1)
        self.fixture(phase='walk', dice=[1, 2])
        self.move(1)
        self.assertEqual(self.g['phase'], 'rest')  # mortgaged shops collect no rent
        self.assertNotIn('receipt', self.g)
        self.move('end')
        self.fixture(phase='walk', pos=[0, 1], dice=[2, 2])
        self.move(4)
        self.assertEqual(self.g['result']['closed'], 'bankrupt')
        self.assertEqual(self.g['cash'], [0, 808])
        self.finished(1)

        self.call(1, self.command('extend', 30), 400)

    def test_market_legacy_days_and_new_presets(self):
        for days in (12, 24, 50):
            self.call(0, self.command('start', ['market', days]), 400)
        self.start('market')
        self.assertEqual(self.g['days'], 40)
        self.fixture(mode=12, days=12, step=24, phase='rest', actor=1, turn=1)
        self.send('invite', ['market', 40, False, 'island'])
        self.send('accept', self.state['invite']['id'], p=1)
        self.assertEqual(self.g['days'], 12)
        self.move('end')
        self.send('extend', 30)
        self.assertEqual((self.g['days'], self.g['step']), (42, 25))

    def test_market_extend_same_world_no_double_rewards(self):
        self.start(['market', 100])
        self.call(0, self.command('extend', 20), 400)
        owner, level, lien = self.g['owner'], self.g['level'], self.g['lien']
        owner[1], level[1], lien[1] = 0, 1, True
        owner[2], level[2] = 1, 3
        self.fixture(phase='rest', step=200, actor=1, turn=1, pos=[3, 2],
                     owner=owner, level=level, lien=lien, deck=[[35, 37], [40]],
                     cash=[950, 1500], nextShock=101, policy=[1, 2])
        self.move('end')
        old = self.g
        self.assertNotIn('nextShock', old)
        rewards = self.call(0)
        for n in [0, True, 6, 12, 24, '20']:
            self.call(1, self.command('extend', n), 400)
        cmd = self.command('extend', 20)
        self.send('extend', 20, 1)
        self.call(0, cmd, 409)
        self.assertEqual(self.call(0)['game'], self.g)
        self.assertEqual((self.g['days'], self.g['step'], self.g['turn'], self.g['phase']), (120, 201, 0, 'roll'))
        for k in ('id', 'pos', 'cash', 'owner', 'level', 'lien', 'policy', 'score'):
            self.assertEqual(self.g[k], old[k])
        self.fixture(phase='draw')
        self.move(['draw', 1])
        self.assertEqual(self.g['card'], 37)
        self.fixture(step=240, phase='rest', actor=1, turn=1, cash=[3000, 400])
        self.move('end')
        self.assertEqual(self.g['result']['winner'], 0)
        self.assertTrue(self.g['result']['continuation'])
        again = self.call(0)
        for k in ('history', 'stars', 'cards', 'companions', 'station'):
            self.assertEqual(again[k], rewards[k])
        self.send('extend', 50)
        self.assertEqual(self.g['days'], 170)
        self.assertEqual([entry['day'] for entry in self.g['seasons']], [120, 100])

    def test_market_deck_pass_home_and_district(self):
        self.start('market')
        owners, levels = self.g['owner'], self.g['level']
        owners[1], levels[1] = 0, 4
        self.fixture(owner=owners, level=levels)
        self.call(0, self.command('move', ['build', 1]), 400)
        owners[2], levels[2] = 0, 1
        self.fixture(owner=owners, level=levels)
        self.move(['build', 1])
        self.assertEqual(self.g['level'][1], 5)
        self.fixture(pos=[36, 0], phase='walk', dice=[1, 1], deck=[0])
        self.move(2)
        self.assertNotIn('deck', self.call(1)['game'])
        self.move('draw')
        self.assertEqual(self.g['card'], 0)
        self.move('resolve')
        self.assertEqual(self.g['pos'][0], 3)
        self.assertEqual(self.g['cash'][0], 1340)
        self.assertEqual(self.g['phase'], 'draw')
        self.fixture(deck=[8])
        self.move('draw')
        self.move('resolve')
        self.assertEqual(self.g['shield'], [1, 0])
        self.fixture(phase='walk', dice=[1, 2])
        self.move(1)
        self.assertEqual(self.g['cash'], [1588, 952])  # ceil(120 × 1.65 × 1.25)

    def test_market_only_landing_draws_and_the_partner_decides(self):
        self.start('market')
        self.call(0, self.command('move', ['draw', 0]), 400)
        self.fixture(phase='walk', dice=[4, 4], deck=[[3], [4, 21, 28]])
        self.move(4)  # Pass over a wind card without drawing it.
        self.assertEqual((self.g['phase'], self.g['drawn']), ('buy', 0))
        self.call(0, self.command('move', 'draw'), 400)
        self.move('buy')
        self.fixture(phase='walk', dice=[4, 4])
        self.move(8)
        self.assertEqual(self.g['fan'], 3)
        self.assertIsNone(self.g['card'])
        self.assertNotIn('deck', self.call(0)['game'])
        for bad in (['draw', -1], ['draw', 3], ['draw', 1.5], 'roll'):
            self.call(1, self.command('move', bad), 400)
        self.move(['draw', 1])
        self.assertEqual((self.g['card'], self.g['turn'], self.g['actor']), (21, 0, 1))
        self.call(1, self.command('move', ['resolve', 0]), 400)
        for bad in ('resolve', ['draw', 0], ['resolve', 2], ['resolve', -1], 'roll'):
            self.call(0, self.command('move', bad), 400)
        choice = self.command('move', ['resolve', 1])
        self.move(['resolve', 1])
        self.call(0, choice, 409)
        self.assertEqual(self.g['cash'], [1120, 1360])
        self.assertEqual(self.g['motion']['entries'][0]['delta'], [60, 160])
        self.assertEqual(self.g['album'][0]['by'], 0)
        self.assertEqual((self.g['phase'], self.g['actor'], self.g['step']), ('roll', 0, 3))
        self.assertEqual(self.g, self.call(1)['game'])

    def test_market_piles_are_separate_secret_and_refill(self):
        self.start('market')
        decks = [set(), set()]
        for cycle in range(25):
            for side, pos in enumerate((3, 8)):
                self.fixture(phase='walk', actor=0, turn=0, pos=[0, 0], dice=[1, 2] if side == 0 else [4, 4])
                self.move(pos)
                self.assertEqual(self.g['fan'], min(3, 24 - cycle % 24))
                self.assertFalse({'deck', 'legacy'} & self.call(1)['game'].keys())
                self.move(['draw', self.g['fan']-1])
                card = self.g['card']
                if cycle < 24:
                    self.assertNotIn(card, decks[side])
                    decks[side].add(card)
                else:
                    self.assertIn(card, decks[side])
                self.move(['resolve', 0])
        self.assertEqual(decks[0] | decks[1], set(range(48)))
        self.assertEqual(len(self.g['album']), 50)

    def test_market_receipt_separates_passing_home_from_boosted_rent(self):
        self.start('market')
        owners, levels = self.g['owner'], self.g['level']
        owners[1], levels[1] = 1, 1
        self.fixture(owner=owners, level=levels, pos=[39, 0], phase='walk', dice=[1, 1], surge=[False, True])
        self.move(2)
        self.assertEqual(self.g['cash'], [1364, 1236])
        motion = self.g['motion']
        self.assertEqual(motion['home'], 1)
        self.assertEqual([e['delta'] for e in motion['entries']], [[200, 0], [-36, 36]])
        self.assertEqual(self.call(1)['game']['motion'], motion)
        self.assertEqual(self.g['receipt'], dict(kind='rent', i=1, p=0, to=1, amount=36))
        self.move('roll')
        self.assertNotIn('receipt', self.g)

    def test_market_ticket_spend_replenish_and_caps(self):
        self.start('market')
        self.fixture(phase='walk', pos=[39, 1], ticket=[3, 2], dice=[1, 4])
        self.move(1)
        self.assertEqual(self.g['ticket'], [3, 2])
        self.assertEqual(self.g['motion']['items'], [dict(key='ticket', p=0, amount=1, home=True)])
        self.fixture(phase='letter', card=12, pos=[0, 8])
        self.move('resolve')
        self.assertEqual(self.g['ticket'], [3, 3])
        self.assertEqual([i['amount'] for i in self.g['motion']['items']], [0, 1])
        self.fixture(phase='letter', card=10, pos=[3, 8], coupon=[85, 0])
        self.move('resolve')
        self.assertEqual(self.g['coupon'], [100, 0])
        self.assertEqual(self.g['motion']['items'][0]['amount'], 15)
        self.move('roll')
        self.assertEqual(self.g['motion']['items'], [])
        self.assertEqual(self.g['motion']['entries'], [])

    def test_market_rent_surge_waits_for_payment_and_debt(self):
        self.start('market')
        owners, levels = self.g['owner'], self.g['level']
        owners[1], levels[1] = 0, 1
        self.fixture(owner=owners, level=levels, phase='walk', dice=[4, 4], deck=[[], [22]], shield=[0, 1])
        self.move(8)
        self.move(['draw', 0])
        self.move(['resolve', 0])
        self.fixture(phase='walk', dice=[1, 1])
        self.move(1)
        self.assertEqual(self.g['shield'], [0, 0])
        self.assertTrue(self.g['surge'][0])
        self.assertEqual(self.g['receipt'], dict(kind='shield', i=1, p=1, amount=36))
        self.fixture(phase='walk', dice=[1, 1], pos=[8, 0], turn=1, actor=1, cash=[1200, 35])
        self.move(1)
        self.assertEqual(self.g['result']['closed'], 'bankrupt')
        self.assertEqual(self.g['surge'], [False, False])
        self.assertEqual(self.g['cash'], [1235, 0])
        self.finished(0)

    def test_market_reroll_and_event_construction(self):
        self.start('market')
        owners, levels = self.g['owner'], self.g['level']
        owners[1], levels[1], owners[5], levels[5] = 0, 4, 0, 2
        self.fixture(owner=owners, level=levels, phase='walk', dice=[1, 2], deck=[[26, 25], []])
        self.move(3)
        self.move(['draw', 0])
        self.call(0, self.command('move', ['resolve', 2]), 400)  # No single-shop landmark.
        self.move(['resolve', 1])
        self.assertEqual((self.g['level'][1], self.g['level'][5]), (4, 3))
        self.assertEqual(self.g['receipt'], dict(kind='build', i=5, p=0, before=2, cost=0))
        self.fixture(phase='walk', dice=[1, 2])
        self.move(3)
        self.move(['draw', 0])
        self.move(['resolve', 0])
        self.assertEqual(self.g['reroll'], [0, 1])
        self.fixture(turn=1, actor=1)
        self.move('roll')
        self.move('reroll')
        self.assertEqual((self.g['reroll'], self.g['rollNo'], self.g['phase']), ([0, 0], 2, 'walk'))
        self.call(1, self.command('move', 'reroll'), 400)

    def test_market_cross_district_partner_and_ramen_growth(self):
        self.start('market')
        owners, levels, liens = self.g['owner'], self.g['level'], self.g['lien']
        # The bakery is in a different district, but is also a food business.
        owners[4], levels[4], liens[4] = 0, 1, True
        owners[24], levels[24] = 0, 4
        self.fixture(owner=owners, level=levels, lien=liens)
        self.call(0, self.command('move', ['build', 24]), 400)
        self.move(['redeem', 4])
        self.move(['build', 24])
        self.assertIn('五星级拉面楼', self.g['notes'][0])
        self.assertEqual(self.g['level'][24], 5)
        before = self.g['cash'][0]
        self.fixture(phase='walk', dice=[2, 2])
        self.move(4)
        self.assertEqual(self.g['cash'][0], before + 90)
        self.move(['sell', 24])
        self.assertIn('匠人拉面楼', self.g['notes'][0])
        self.fixture(phase='walk', pos=[0, 0], dice=[2, 2])
        before = self.g['cash'][0]
        self.move(4)
        self.assertEqual(self.g['cash'][0], before + 45)

    def test_market_business_bonuses_and_craft_discount(self):
        self.start('market')
        owners, levels = self.g['owner'], self.g['level']
        for i in [1, 5, 9, 11, 16]:  # Flowers, shells, surf, stationery, treehouse.
            owners[i], levels[i] = 0, 3
        self.fixture(owner=owners, level=levels, coupon=[55, 0])
        self.move(['build', 1])  # Craft discount first: 60 - 8 leaves 52 to pay with coupons.
        self.assertEqual((self.g['cash'][0], self.g['coupon'][0]), (1200, 3))
        for pos, step, income in [(16, 4, 100 + 5*15 + 55), (6, 4, 35), (38, 2, 225)]:
            self.fixture(turn=0, actor=0, phase='walk', dice=[1, step-1], pos=[pos, 0])
            before = self.g['cash'][0]
            self.move(step)
            self.assertEqual(self.g['cash'][0], before + income)
        self.fixture(turn=0, actor=0, phase='walk', pos=[0, 0], dice=[1, 2], deck=[[3], []])
        before = self.g['cash'][0]
        self.move(3)
        self.assertEqual(self.g['cash'][0], before)
        self.move(['draw', 0])
        self.assertEqual(self.g['cash'][0], before + 15)
        self.move(['resolve', 0])
        self.assertEqual(self.g['cash'][0], before + 15 + 160)

    def sealed(self, a, b):
        self.move(a, 0)
        self.call(0, self.command('move', a), 400)
        peer = self.call(1)['game']
        self.assertEqual(peer['ready'], [True, False])
        self.assertIsNone(peer['mine'])
        self.assertFalse(set(peer).intersection({'deck', 'moves'}))
        self.move(b, 1)
        self.assertEqual(self.g['reveals'][0]['picks'], [a, b])

    def test_quiz(self):
        self.start('quiz')
        for a, b in enumerate([0, 1, 2, 2, 1]):
            self.sealed(a % 4, b)
        self.finished('team')
        self.assertEqual(self.g['score'][0], 3)

    def test_auction(self):
        self.start('auction')
        self.sealed(1, 1)
        self.call(0, self.command('move', 1), 400)
        for i in range(2, 7):
            self.sealed(i, 8-i)
        self.finished()
        self.assertEqual(sum(self.g['score']), 30)

    def test_cafe(self):
        self.start('cafe')
        # Continue a pre-upgrade five-day shop from its stored numeric forecasts.
        with sqlite3.connect(self.path) as db:
            saved = json.loads(db.execute('SELECT state FROM arcade').fetchone()[0])
            game = saved['game']
            del game['bakery'], game['level']
            game['deck'] = [4, 6, 6, 8, 10]
            db.execute('UPDATE arcade SET state=?', (json.dumps(saved),))
        for _ in range(5):
            self.sealed([4, 3], [6, 5])
        self.finished(0)
        self.assertEqual(self.g['score'], [20, 10])

    def test_rps_crossing_requests_and_reward_lifecycle(self):
        self.start('rps')
        for _ in range(3):
            commands = [self.command('move', v) for v in [0, 2]]
            with ThreadPoolExecutor(2) as pool:
                responses = list(pool.map(self.call, [0, 1], commands))
            self.state = max(responses, key=lambda s: s['rev'])
        self.finished(0)
        prize, dare = (c['id'] for c in self.state['cards'])
        self.call(1, self.command('card', [prize, 'open']), 400)
        self.send('card', [prize, 'open'])
        old = self.state['cards'][0]['text']
        self.send('card', [prize, 'swap'])
        self.assertNotEqual(old, self.state['cards'][0]['text'])
        self.call(0, self.command('card', [prize, 'swap']), 400)
        self.send('card', [prize, 'later'])
        self.send('card', [prize, 'done'])
        self.call(0, self.command('card', [prize, 'done']), 400)
        self.send('card', [prize, 'done'], 1)
        self.send('card', [dare, 'skip'], 1)
        self.assertEqual([c['status'] for c in self.state['cards']], ['done', 'skip'])
        self.send('custom', ['prize', '选一首歌'])
        self.assertEqual(self.call(1)['custom']['prize'], ['选一首歌'])
        self.send('custom', ['prize', 0], 1)
        self.send('feed', None)
        self.call(1, self.command('feed', None), 400)
        self.send('gift', None, 1)
        self.assertEqual(self.call(0)['stars'], self.before+4)
        self.assertEqual(len(self.state['collection']), 1)

    def test_advanced_boards(self):
        self.call(0, self.command('start', ['gomoku', 21]), 400)
        self.start(['gomoku', 19])
        for move in (0, 1, 20, 2, 40, 3, 60, 4, 80):
            self.move(move)
        self.finished(0)
        self.start(['four', 9])
        for col in (8, 7, 8, 7, 8, 7, 8):
            self.move(col)
        self.finished(0)
        self.assertEqual(set(self.g['line']), {71, 62, 53, 44})
        self.start(['reversi', 8])
        while self.g['legal']:
            self.move(self.g['legal'][0])
        self.finished()
        self.assertEqual(self.g['score'], [self.g['board'].count(i) for i in (0, 1)])
        self.start(['boxes', 5])
        for i in range(60):
            self.move(i)
        self.finished()
        self.assertEqual(sum(self.g['score']), 25)

    def test_extended_sealed_games(self):
        self.start(['cafe', 8])
        for i in range(8):
            self.sealed([[[0, 3, 4], [1, 2, 5]], 2 if i < 3 else 0, 1], [[[0, 2, 4]], 0, 0])
            self.assertEqual(self.g['reveals'][0]['lotWinner'], 0)
            self.assertEqual(self.g['fans'], [min(3, i+1), 0])
        self.finished()
        self.start(['quiz', 11])
        for i in range(11):
            self.sealed(0, int(i >= 5))
        self.finished('miss')
        self.assertEqual(self.g['result']['stars'], 2)
        self.start(['auction', 9])
        for i in range(1, 10):
            self.sealed(i, 10-i)
        self.finished()
        self.assertEqual(sum(self.g['score']), 58)
        self.start(['rps', 9])
        for _ in range(9):
            self.sealed(1, 2)
        self.finished(1)

    def test_extended_coop_and_puzzles(self):
        self.start(['sketch', 6])
        topics = set()
        for r in range(6):
            if r:
                self.move('next')
            first = self.g['word']
            self.move('reroll')
            answer = self.g['word']
            self.assertNotEqual(first, answer)
            self.assertNotIn(answer, topics)
            topics.add(answer)
            self.call(r % 2, self.command('move', 'reroll'), 400)
            self.move([[0, 1, 21, 31, 55, 31]])
            self.assertNotIn('word', self.call(1-r % 2)['game'])
            self.move(answer)
        self.finished('team')
        self.start(['puzzle', 5])
        self.assertEqual(sorted(self.g['board']), list(range(25)))
        self.fixture(board=[*range(23), 24, 23], left=1)
        self.move(24)
        self.finished('team')
        self.start(['snacks', 3])
        self.call(0, self.command('move', 4), 400)
        for i in range(3):
            while self.g['piles'][i]:
                p = self.g['turn']
                self.move([i, min(3, self.g['piles'][i])])
        self.finished(1-p)
        self.start(['code', 5])
        self.fixture(secret='09246')
        self.move('49526')
        self.assertEqual([self.g['tries'][0][k] for k in ['a', 'b']], [2, 2])
        self.move('09246')
        self.finished(1)
        self.start(['memory', 6])
        self.assertEqual(self.g['tiles'], [None]*36)
        self.fixture(tiles=[i//2 for i in range(36)])
        for i in range(36):
            self.move(i)
        self.finished(0)
        self.assertEqual(self.g['score'], [18, 0])

    def test_abandon_and_tie(self):
        self.start('rps')
        self.send('leave', self.g['id'])
        self.assertEqual(self.state['stars'], 15)
        self.assertFalse(self.state['cards'])
        self.start('rps')
        for i in range(3):
            self.sealed(i, i)
        self.finished('tie')
        self.assertEqual(self.state['cards'][0]['type'], 'together')

    def test_market_invite_tracks_one_world_even_if_another_is_active(self):
        self.start('market')
        island = self.move('roll')
        self.send('invite', ['market', 80, False, 'space'])
        ticket = self.state['invite']['id']
        self.assertIsNone(self.state['invite']['match'])
        self.assertEqual(self.call(1)['invite']['world'], 'space')
        self.start(['market', 80, False, 'sea'])
        space = self.send('accept', ticket, p=1)
        self.assertEqual(space['world'], 'space')
        self.assertEqual(self.state['saved']['market'], island)
        self.send('invite', ['market', 40, False, 'island'], p=1)
        self.assertEqual(self.state['invite']['match'], island['id'])
        self.assertEqual(self.send('accept', self.state['invite']['id']), island)
        self.assertEqual(self.state['saved']['market:space'], space)
        self.call(0, self.command('invite', ['market', 40, False, 'unknown']), 400)

    def test_invite_requires_peer_and_resumes_exact_table(self):
        self.start('gomoku')
        self.move(0)
        original=self.g
        self.send('invite',['gomoku',13,False])
        ticket=self.state['invite']['id']
        self.call(0,self.command('accept',ticket),400)
        self.call(1,self.command('cancelInvite',ticket),400)
        self.call(1,self.command('accept',ticket+1),400)
        self.send('start','market')
        self.send('accept',ticket,p=1)
        self.assertEqual(self.g,original)
        self.assertEqual(self.state['invite']['status'],'accepted')
        self.assertIn('market',self.state['saved'])
        self.call(1,self.command('accept',ticket),400)

    def test_invite_does_not_start_or_replace_games_before_acceptance(self):
        self.send('invite',['rps',5,True],p=1)
        self.assertIsNone(self.g)
        self.send('decline',self.state['invite']['id'])
        self.assertIsNone(self.g)
        self.send('invite',['rps',5,True])
        self.send('cancelInvite',self.state['invite']['id'])
        self.assertIsNone(self.g)
        self.send('invite',['rps',5,True])
        self.send('accept',self.state['invite']['id'],p=1)
        self.assertEqual((self.g['kind'],self.g['mode'],self.g['plus']),('rps',5,True))
        self.send('leave',self.g['id'])
        self.assertNotIn('invite',self.state)
