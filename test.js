// Run with: node test.js
const assert = require('node:assert/strict');
const { evaluate, isAdjacent, hasAnyHand, buildDeck, shuffle, speedMultiplier, rollBoost, SPEED_MS } = require('./hands.js');

const SUITS = { s: 0, h: 1, d: 2, c: 3 };
const RANKS = { T: 10, J: 11, Q: 12, K: 13, A: 14 };
const hand = (text) =>
  text.split(' ').map((t) => ({ r: RANKS[t[0]] || Number(t[0]), s: SUITS[t[1]] }));

// [cards, best hand, clean?]
const cases = [
  ['9s 9h', 'pair', true],
  ['9s 8h', null],
  ['9s 9h 9d', 'trips', true],
  ['9s 9h 8d', 'pair', false],
  ['9s 9h 8d 8c', 'twoPair', true],
  ['9s 9h 9d 9c', 'quads', true],
  ['9s 9h 9d 8c', 'trips', false],
  ['9s 9h 7d 8c', 'pair', false],
  ['5s 6h 7d 8c 9s', 'straight', true],
  ['9s 5h 7d 6c 8s', 'straight', true],
  ['As 2h 3d 4c 5s', 'straight', true],
  ['Ts Jh Qd Kc As', 'straight', true],
  ['Js Qh Kd Ac 2s', null],
  ['5s 6h 7d 8c', null],
  ['2h 7h 9h Jh Kh', 'flush', true],
  ['2h 7h 9h Jh Kd', null],
  ['9s 9h 9d 8c 8s', 'fullHouse', true],
  ['9s 9h 9d 9c 8s', 'quads', false],
  ['9s 9h 9d 7c 8s', 'trips', false],
  ['9s 9h 8d 8c 7s', 'twoPair', false],
  ['2s 7h 9d 2c Ks', 'pair', false],
  ['5d 6d 7d 8d 9d', 'straightFlush', true],
  ['Ac 2c 3c 4c 5c', 'straightFlush', true],
  ['Th Jh Qh Kh Ah', 'royalFlush', true],
  ['9s', null],
];
for (const [text, key, clean] of cases) {
  const got = evaluate(hand(text));
  if (key === null) assert.equal(got, null, text);
  else {
    assert.equal(got && got.key, key, text);
    assert.equal(got.clean, clean, text + ' clean');
  }
}
assert.deepEqual(evaluate(hand('2s 7h 9d 2c Ks')).used, [0, 3]);
assert.deepEqual(evaluate(hand('8s 9h 8d 7c 9s')).used, [0, 1, 2, 4]);
assert.deepEqual(evaluate(hand('9s 9h 9d 9c 8s')).used, [0, 1, 2, 3]);

assert.equal(isAdjacent(0, 1, 5), true);
assert.equal(isAdjacent(0, 6, 5), true);
assert.equal(isAdjacent(4, 5, 5), false, 'row wrap is not adjacent');
assert.equal(isAdjacent(0, 2, 5), false);
assert.equal(isAdjacent(7, 7, 5), false);

// 3x3 with nine different ranks, no five in sequence, at most three per suit.
const dead = hand('2s 4h 6d 8c Ts Qh Ad 3c 7s');
assert.equal(hasAnyHand(dead, 3), false, 'dead 3x3');
dead[8] = { r: 2, s: 3 };
assert.equal(hasAnyHand(dead, 3), true, 'pair in opposite corners, joined through the centre');

// Single rows, where the only paths are runs of neighbours.
assert.equal(hasAnyHand(hand('2s 7h 9d Jc Ks'), 5), false, 'dead row');
assert.equal(hasAnyHand(hand('2s 7h 9d 2c Ks'), 5), true, 'pair with two cards between');
assert.equal(hasAnyHand(hand('8s 5h 7d 9c 6s'), 5), true, 'straight in a row, any order');

const deck = shuffle(buildDeck());
assert.equal(deck.length, 52);
assert.equal(new Set(deck.map((c) => c.r * 4 + c.s)).size, 52);

// Speed bonus: x2 at once, fading to x1 at SPEED_MS. No bonus before the first hand.
assert.equal(speedMultiplier(0), 2);
assert.equal(speedMultiplier(SPEED_MS / 2), 1.5);
assert.equal(speedMultiplier(SPEED_MS), 1);
assert.equal(speedMultiplier(SPEED_MS * 3), 1);
assert.equal(speedMultiplier(Infinity), 1);
for (let t = 0, prev = 2; t <= SPEED_MS; t += 50) {
  const m = speedMultiplier(t);
  assert.ok(m <= prev && m >= 1, 'speed bonus only falls');
  prev = m;
}

// Boost cards: scripted rolls, then the rate over a seeded run.
const rolls = (...xs) => () => xs.shift();
assert.equal(rollBoost(rolls(0.5)), 1);
assert.equal(rollBoost(rolls(0.01, 0.1)), 2);
assert.equal(rollBoost(rolls(0.01, 0.8)), 4);
assert.equal(rollBoost(rolls(0.01, 0.99)), 8);
assert.equal(rollBoost(rolls(0.05)), 1);
let seed = 7;
const lcg = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
let boosted = 0;
for (let i = 0; i < 20000; i++) if (rollBoost(lcg) > 1) boosted++;
assert.ok(boosted > 650 && boosted < 950, `about 4% of cards are boosted, got ${boosted}`);

console.log(`ok: ${cases.length} hands, adjacency, dead board, deck, speed bonus, boost cards`);
