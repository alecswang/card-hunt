// Card Hunt rules: pure logic, no DOM. Loaded by index.html and by test.js.
(function (root) {
  'use strict';

  // Listed weakest to strongest. `bonus` is seconds added to the clock.
  const HANDS = {
    pair: { name: 'Pair', points: 50, bonus: 0 },
    twoPair: { name: 'Two Pair', points: 200, bonus: 0 },
    trips: { name: 'Three of a Kind', points: 250, bonus: 0 },
    straight: { name: 'Straight', points: 500, bonus: 2 },
    flush: { name: 'Flush', points: 600, bonus: 2 },
    fullHouse: { name: 'Full House', points: 900, bonus: 3 },
    quads: { name: 'Four of a Kind', points: 1500, bonus: 4 },
    straightFlush: { name: 'Straight Flush', points: 3000, bonus: 5 },
    royalFlush: { name: 'Royal Flush', points: 5000, bonus: 8 },
  };
  const ORDER = Object.keys(HANDS);
  // A clean swipe (no spare cards) pays this fraction of the hand's points on top.
  const CLEAN_BONUS = 0.5;

  // Speed bonus: a hand scored right after another pays x2. The bonus fades in a
  // straight line and is back to x1 after SPEED_MS.
  const SPEED_MAX = 2;
  const SPEED_MS = 5000;
  function speedMultiplier(msSinceLastHand) {
    if (!(msSinceLastHand >= 0) || msSinceLastHand >= SPEED_MS) return 1;
    const m = SPEED_MAX - (SPEED_MAX - 1) * (msSinceLastHand / SPEED_MS);
    return Math.round(m * 10) / 10;
  }

  // Boost cards: a dealt card has a BOOST_CHANCE of carrying a score multiplier.
  // BOOSTS lists [multiplier, share of boost cards].
  const BOOST_CHANCE = 0.04;
  const BOOSTS = [[2, 0.75], [4, 0.2], [8, 0.05]];
  function rollBoost(rand = Math.random) {
    if (rand() >= BOOST_CHANCE) return 1;
    let x = rand();
    for (const [mult, share] of BOOSTS) {
      if (x < share) return mult;
      x -= share;
    }
    return BOOSTS[0][0];
  }

  // A card is { r: 2..14, s: 0..3 }. Ace is 14 and can also play low in A-2-3-4-5.
  function buildDeck() {
    const deck = [];
    for (let s = 0; s < 4; s++) for (let r = 2; r <= 14; r++) deck.push({ r, s });
    return deck;
  }

  function shuffle(cards, rand = Math.random) {
    const a = cards.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // Finds the best poker hand inside 2 to 5 cards. Spare cards are allowed.
  // Returns null, or { key, used, clean }: `key` is a key of HANDS, `used` lists
  // the positions in `cards` that make the hand, `clean` is true with no spares.
  function evaluate(cards) {
    const n = cards.length;
    if (n < 2 || n > 5) return null;

    const byRank = new Map();
    cards.forEach((c, i) => {
      if (!byRank.has(c.r)) byRank.set(c.r, []);
      byRank.get(c.r).push(i);
    });
    const sets = [...byRank.values()].sort((a, b) => b.length - a.length);
    const size = (k) => (sets[k] ? sets[k].length : 0);
    const hit = (key, used) => ({ key, used, clean: used.length === n });
    const all = cards.map((_, i) => i);

    let flush = false;
    let straight = false;
    let low = 0;
    if (n === 5) {
      flush = cards.every((c) => c.s === cards[0].s);
      if (byRank.size === 5) {
        const ranks = [...byRank.keys()].sort((a, b) => a - b);
        if (ranks[4] - ranks[0] === 4) {
          straight = true;
          low = ranks[0];
        } else if (ranks.join(',') === '2,3,4,5,14') {
          straight = true;
          low = 1;
        }
      }
    }

    if (straight && flush) return hit(low === 10 ? 'royalFlush' : 'straightFlush', all);
    if (size(0) === 4) return hit('quads', sets[0]);
    if (size(0) === 3 && size(1) === 2) return hit('fullHouse', all);
    if (flush) return hit('flush', all);
    if (straight) return hit('straight', all);
    if (size(0) === 3) return hit('trips', sets[0]);
    if (size(0) === 2 && size(1) === 2) return hit('twoPair', [...sets[0], ...sets[1]].sort((a, b) => a - b));
    if (size(0) === 2) return hit('pair', sets[0]);
    return null;
  }

  // Cells touch if they share an edge or a corner.
  function isAdjacent(a, b, cols) {
    if (a === b) return false;
    const dr = Math.abs(Math.floor(a / cols) - Math.floor(b / cols));
    const dc = Math.abs((a % cols) - (b % cols));
    return dr <= 1 && dc <= 1;
  }

  // True if any path of 2 to 5 touching cells makes a hand.
  function hasAnyHand(board, cols) {
    const rows = board.length / cols;
    const used = new Array(board.length).fill(false);
    const path = [];

    function walk(i) {
      used[i] = true;
      path.push(board[i]);
      let found = path.length >= 2 && evaluate(path) !== null;
      if (!found && path.length < 5) {
        const r = Math.floor(i / cols);
        const c = i % cols;
        for (let dr = -1; dr <= 1 && !found; dr++) {
          for (let dc = -1; dc <= 1 && !found; dc++) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr < 0 || nc < 0 || nr >= rows || nc >= cols) continue;
            const j = nr * cols + nc;
            if (!used[j]) found = walk(j);
          }
        }
      }
      path.pop();
      used[i] = false;
      return found;
    }

    for (let i = 0; i < board.length; i++) if (walk(i)) return true;
    return false;
  }

  const api = {
    HANDS, ORDER, CLEAN_BONUS, SPEED_MAX, SPEED_MS, BOOSTS, speedMultiplier, rollBoost, buildDeck, shuffle, evaluate, isAdjacent, hasAnyHand,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CardHunt = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
