"""Exercise private game states through the same bridge used on the phones."""
import json
import unittest
from collections import deque

import play


class Challenge(unittest.TestCase):
    def start(self, kind, size):
        self.state = {}
        self.settled,self.base=0,15
        self.step([kind, size, True], 0, 'start')

    def view(self, p):
        return play.evaluate(json.dumps(self.state), p)['view']['game']

    def step(self, value, p=None, op='move', *, invalid=False, delta=0):
        game = self.state.get('game', {})
        p = game.get('turn') if p is None else p
        action = dict(rev=self.state.get('rev', 0)+delta, id=game.get('id'),
                      round=game.get('round'), op=op, v=value)
        outcome = play.evaluate(json.dumps(self.state) if self.state else '', p, json.dumps(action))
        if invalid:
            self.assertIn('error', outcome)
            return
        self.assertNotIn('error', outcome, (game.get('kind'), action, outcome.get('error')))
        self.state = json.loads(outcome['raw'])
        self.g = self.state['game']
        if self.g['result']:
            self.settled+=1
            self.assertEqual(len(self.state['history']), self.settled)
            self.assertEqual(self.base+self.g['result']['stars'], self.state['stars'])
            self.base=self.state['stars']
            self.assertTrue(all('text' not in card for card in outcome['view']['cards']))
            self.step(value, p, invalid=True)

    def test_first_bonus_is_household_wide(self):
        self.start('rps',3)
        for first in (0,1):
            if first:
                self.step(['rps',3,True],0,'start')
            for r in range(3):
                self.step([1,0 if r else 3,0],first)
                self.step([0,0,0],1-first)
            self.assertEqual(self.g['result']['stars'],4 if first else 7)
            self.assertEqual(self.g['result']['winner'],first)
        self.assertEqual(self.state['life']['honors']['rps'],{'first':1,'times':2})
        self.assertEqual(self.state['stars'],26)

    def test_sealed(self):
        for kind, n, choices in (
            ('rps', 9, lambda i: ([0, min(i, 3) if i<4 else 0, 2], [2, 0, 1])),
            ('auction', 9, lambda i: ([3, int(i<2)], [2, 0])),
            ('quiz', 11, lambda i: ([1, 3], [3, 1])),
            ('cafe', 8, lambda i: ([[[0, 2, 4]], 3 if i<2 else 0, 0], [[[0, 2, 4]], 2 if i<2 else 0, 0]))):
            self.start(kind, n)
            for i in range(n):
                a, b = choices(i)
                self.step(a, 0)
                rival = self.view(1)
                self.assertIsNone(rival['mine'])
                self.assertFalse({'moves', 'deck'} & rival.keys())
                self.step(a, 0, invalid=True)
                self.step(b, 1, delta=-1)
            self.assertEqual(len(self.g['reveals']), n)
            self.assertIn(self.g['result']['winner'], [0, 1, 'team', 'tie'])
            if kind=='auction':
                self.assertEqual(self.g['fund'], [3, 30])
                self.assertEqual(self.g['shelf'][0], [3, 3, 3])
            if kind=='quiz':
                self.assertEqual(self.g['reads'], [11, 11])
            if kind=='cafe':
                self.assertEqual(self.g['level'], [2, 0])
                self.assertEqual(self.g['fans'], [0, 4])

    def test_draw(self):
        self.start('sketch', 4)
        for i in range(4):
            self.assertNotIn('candidates', self.view(1-self.g['turn']))
            self.step(i%3)
            word = self.g['word']
            self.step([[0, 0, 15, 15, 20, 20]])
            self.assertNotIn('word', self.view(self.g['turn']))
            self.step('不是这个')
            self.step(['hint'], invalid=i>=2)
            self.step(word)
            if i<3:
                self.step('next')
        self.assertEqual(self.g['stamps'], 6)
        self.assertEqual(self.g['result']['winner'], 'team')

    def test_code_and_snacks(self):
        self.start('code', 5)
        self.step(['odd', 1])
        self.step(['odd', 1], invalid=True)
        self.step(['digit', 9])
        self.assertNotIn('secret', self.view(1))
        self.step(self.g['secret'])
        self.assertEqual(self.g['result']['winner'], 0)
        for n in [1, 3]:
            self.start('snacks', n)
            self.step([0, 2, 'trap'])
            self.step([0, 2, 'take'], invalid=True)
            self.step([0, 1, 'take'])
            if n==3:
                self.step([1, 1, 'split'])
            while self.g['left']:
                j = next(i for i,k in enumerate(self.g['piles']) if k)
                self.step([j, min(3, self.g['piles'][j]), 'take'])
            self.assertEqual(self.g['result']['winner'], self.g['turn'])

    def test_board_games(self):
        self.start('four', 7)
        for v in [0, 1, ['pop', 0], ['pop', 1], 0, 0, 1, 1, 2, 2, 3]:
            self.step(v)
        self.assertEqual(self.g['result']['winner'], 0)
        self.start('boxes', 4)
        for edge in range(len(self.g['edges'])):
            self.step(edge)
        self.assertGreater(sum(self.g['score']), sum(self.g['weights']))
        for size in (6, 8):
            self.start('reversi', size)
            while not self.g['result']:
                j = self.g['legal'][0]
                self.step(['ward', j] if self.g['shields'][self.g['turn']] else j)
            for p in [0,1]:
                self.assertEqual(sum(v for v,c in zip(self.g['weights'],self.g['board']) if c==p),self.g['points'][p])
            ctx=play.quickjs.Context()
            ctx.eval(play.RULES)
            replay=json.loads(ctx.eval(f'JSON.stringify(Arcade.replay({json.dumps(self.g)},{len(self.g["record"])}))'))
            self.assertEqual(replay['board'], self.g['board'])
            self.assertEqual(replay['points'], self.g['points'])

    def test_orders(self):
        self.start('memory', 5)
        self.step('taste')
        for p, n in enumerate((3,0)):
            self.assertEqual(self.view(p)['tiles'].count(None), 30-n)
        self.step(0, invalid=True)
        self.step('close')
        while not self.g['result']:
            target=self.g['target']
            for i,t in enumerate(self.g['tiles']):
                if t==target:
                    self.step(i)
        self.assertEqual(self.g['score'], [72,0])

    def test_three_stop_trip(self):
        self.start('puzzle', 3)
        for stage in range(3):
            board=tuple(self.g['board'])
            self.assertEqual(self.g['stage'], stage)
            if stage==0:
                h=board.index(8)
                j=next((i for i in range(9) if (i//3==h//3 or i%3==h%3) and abs(i-h) in (2,6)), None)
                self.step(['train', j] if j is not None else h-1)
                self.step('undo')
                self.assertEqual(tuple(self.g['board']),board)
            q=deque([(board,[])])
            seen={board}
            while q:
                b,path=q.popleft()
                if b==tuple(range(9)):
                    break
                hole=b.index(8)
                for i in range(9):
                    if abs(i//3-hole//3)+abs(i%3-hole%3)!=1:
                        continue
                    a=list(b)
                    a[i],a[hole]=8,a[i]
                    if tuple(a) not in seen:
                        seen.add(tuple(a))
                        q.append((tuple(a),path+[i]))
            for j in path:
                self.step(j)
        self.assertEqual(self.g['result']['winner'],'team')
