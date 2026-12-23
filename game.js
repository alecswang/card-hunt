// Card Hunt UI: board, swipe input, clock, scoring, sound, motion.
(() => {
  'use strict';
  const {
    HANDS, ORDER, CLEAN_BONUS, SPEED_MS, speedMultiplier, rollBoost,
    buildDeck, shuffle, evaluate, isAdjacent, hasAnyHand,
  } = window.CardHunt;

  const COLS = 5;
  const CELLS = COLS * COLS;
  // Trail units per cell. Keep in step with the 100:145 board in style.css and the SVG viewBox.
  const CELL_W = 100;
  const CELL_H = 145;
  const MAX_PATH = 5;
  const ROUND_MS = 90_000;
  const FRESH_DEAL_COST_MS = 3_000;
  const BEST_KEY = 'cardhunt.best';
  const OLD_BEST_KEY = 'fivepath.best'; // the game's first name
  const POP_STAGGER_MS = 60; // gap between cards popping off after a score
  // How far a card stands off the felt, in cqw: its resting thickness, and the
  // extra height per unit of its lift spring (1 is a selected card).
  const THICK = 0.9;
  const RAISE = 1.2;

  const SUIT_GLYPH = ['\u2660', '\u2665', '\u2666', '\u2663'];
  const SUIT_CLASS = ['spade', 'heart', 'diamond', 'club'];
  const SUIT_INK = ['#1d2742', '#e0392c', '#e0392c', '#1d2742'];
  const FACE = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- face cards ----
  // Front-facing characters on a 60x66 canvas. Each has three moods, switched in
  // style.css: resting, surprised (picked up) and happy (part of a hand).
  // Panel, robe and accent colours come from the suit.
  const eyes = (y) =>
    `<g class="e-open"><circle class="dark" cx="24" cy="${y}" r="2.4"/><circle class="dark" cx="36" cy="${y}" r="2.4"/>` +
    `<circle class="white" cx="24.9" cy="${y - 0.9}" r="0.8"/><circle class="white" cx="36.9" cy="${y - 0.9}" r="0.8"/></g>` +
    `<g class="e-wide"><circle class="white ink" cx="24" cy="${y}" r="3.1"/><circle class="white ink" cx="36" cy="${y}" r="3.1"/>` +
    `<circle class="dark" cx="24" cy="${y}" r="1.3"/><circle class="dark" cx="36" cy="${y}" r="1.3"/></g>` +
    `<path class="e-happy stroke" d="M21.2 ${y + 1}Q24 ${y - 2.8} 26.8 ${y + 1}M33.2 ${y + 1}Q36 ${y - 2.8} 38.8 ${y + 1}"/>`;
  const mouth = (y) =>
    `<path class="m-smile stroke" d="M26.4 ${y}Q30 ${y + 3.6} 33.6 ${y}"/>` +
    `<ellipse class="m-o dark" cx="30" cy="${y + 1.4}" rx="1.9" ry="2.3"/>` +
    `<path class="m-grin white ink" d="M25.6 ${y - 0.4}Q30 ${y + 6.4} 34.4 ${y - 0.4}Z"/>`;
  const cheeks = (y) =>
    `<circle class="blush" cx="19.6" cy="${y}" r="2.7"/><circle class="blush" cx="40.4" cy="${y}" r="2.7"/>`;
  const PANEL = '<rect class="bg" x="1.5" y="11" width="57" height="60" rx="11"/>';
  const BUST = '<path class="robe ink" d="M5 68C5 53 17 48.5 30 48.5C43 48.5 55 53 55 68Z"/>';
  const HEAD = '<ellipse class="skin ink" cx="30" cy="34" rx="15" ry="14.5"/>';
  const svg = (inner) =>
    `<svg viewBox="0 0 60 66" preserveAspectRatio="xMidYMax meet" aria-hidden="true">${inner}</svg>`;
  const FACE_ART = {
    // Jack: dome cap with a feather, blond tufts.
    11: svg(
      PANEL + BUST +
      '<path class="white ink" d="M21 49L30 58L39 49L36.5 47.5L30 53.5L23.5 47.5Z"/>' +
      '<path class="hair-j ink" d="M15.5 27C11.5 34 13 42 17.5 45.5L18 27Z"/>' +
      '<path class="hair-j ink" d="M44.5 27C48.5 34 47 42 42.5 45.5L42 27Z"/>' +
      HEAD + cheeks(39) + eyes(33.5) + mouth(39.5) +
      '<path class="accent ink" d="M14 24C12 5 48 5 46 24Z"/>' +
      '<rect class="robe ink" x="12" y="21.5" width="36" height="5.2" rx="2.6"/>' +
      '<path class="white ink" d="M40 12.5C43 0 56 -1 57.5 7C53.5 6 51.5 9 50 13C47.5 18 43 17.5 40 12.5Z"/>'
    ),
    // Queen: long hair, tiara, earrings.
    12: svg(
      PANEL + BUST +
      '<path class="hair-q ink" d="M11 59C4.5 37 12 14 30 14C48 14 55.5 37 49 59C46 62 41 60 42 55L42 34L18 34L18 55C19 60 14 62 11 59Z"/>' +
      '<path class="trim" d="M22 50.5Q30 57.5 38 50.5"/>' +
      '<circle class="accent ink" cx="30" cy="55.8" r="2"/>' +
      HEAD +
      '<path class="hair-q ink" d="M15.3 31C17 18.5 43 18.5 44.7 31C39 25 33.5 27.5 30 24C26.5 27.5 21 25 15.3 31Z"/>' +
      cheeks(39.5) + eyes(34.5) + mouth(40) +
      '<circle class="gold ink" cx="14.8" cy="40" r="1.9"/><circle class="gold ink" cx="45.2" cy="40" r="1.9"/>' +
      '<path class="gold ink" d="M20 20.5L18.5 8L25 13.5L30 5.5L35 13.5L41.5 8L40 20.5Z"/>' +
      '<circle class="accent ink" cx="30" cy="14" r="1.9"/>'
    ),
    // King: big crown, ginger beard.
    13: svg(
      PANEL + BUST +
      '<path class="trim" d="M20 50L30 60L40 50"/>' +
      HEAD + cheeks(37) + eyes(32.5) +
      '<path class="hair-k ink" d="M15.2 35C13.5 53 22 59 30 59C38 59 46.5 53 44.8 35C43 41.5 37.5 38.5 30 43C22.5 38.5 17 41.5 15.2 35Z"/>' +
      mouth(47) +
      '<path class="hair-k2 ink" d="M21 42Q26 37 30 41.5Q34 37 39 42Q34 46 30 43.2Q26 46 21 42Z"/>' +
      '<path class="gold ink" d="M14.5 22.5L12.5 5L21.5 13L30 2.5L38.5 13L47.5 5L45.5 22.5Z"/>' +
      '<rect class="band ink" x="14.5" y="19.5" width="31" height="4.4" rx="1"/>' +
      '<circle class="accent ink" cx="30" cy="12.5" r="2.2"/>' +
      '<circle class="gem" cx="21.5" cy="16" r="1.4"/><circle class="gem" cx="38.5" cy="16" r="1.4"/>'
    ),
  };

  const $ = (id) => document.getElementById(id);
  const el = {
    wrap: $('boardwrap'), board: $('board'), line: $('line'), line2: $('line2'),
    pops: $('pops'), hint: $('hint'), flash: $('flash'), fx: $('fx'),
    score: $('score'), time: $('time'), timefill: $('timefill'),
    mult: $('mult'), speedfill: $('speedfill'), callout: $('callout'),
    start: $('start'), over: $('over'), pay: $('pay'), tally: $('tally'),
    finalScore: $('finalScore'), overTitle: $('overTitle'),
    bestStart: $('bestStart'), bestOver: $('bestOver'), bestChip: $('bestChip'), values: $('values'),
    play: $('play'), again: $('again'), reshuffle: $('reshuffle'), mute: $('mute'),
  };

  // ---- state ----
  let drawPile = [];
  let discard = [];
  let board = [];
  let boost = []; // score multiplier carried by the card in each cell, 1 for none
  let path = [];
  let dragging = false;
  let pointerId = null;
  let running = false;
  let clock = 0; // ms of play this round
  let left = ROUND_MS;
  let score = 0;
  let lastHandAt = -Infinity; // clock time of the last scored hand, for the speed bonus
  let liveKey = null; // hand the current swipe makes, to catch the moment it changes
  let tally = {};
  let cleanCount = 0;
  let best = Number(localStorage.getItem(BEST_KEY) ?? localStorage.getItem(OLD_BEST_KEY)) || 0;

  // ---- springs: everything that moves is a spring, so it overshoots and settles ----
  const S = (x, k, c) => ({ x, v: 0, t: x, k, c });
  const step = (s, dt) => {
    s.v += (-s.k * (s.x - s.t) - s.c * s.v) * dt;
    s.x += s.v * dt;
  };
  const still = (s) => Math.abs(s.x - s.t) < 0.002 && Math.abs(s.v) < 0.02;
  const CARD_SPRINGS = ['lift', 's', 'rx', 'ry', 'sq', 'x', 'rot'];
  const view = []; // one per cell: its card element and springs
  const table = { y: S(0, 300, 16), rx: S(0, 170, 14), ry: S(0, 170, 14), awake: false };
  const scoreKick = S(1, 400, 18);

  // ---- sound: built from oscillators and noise, each one jittered so no two match ----
  let audio = null;
  let noise = null;
  let muted = false;
  const jit = (x, a = 0.08) => x * (1 + (Math.random() * 2 - 1) * a);
  function initAudio() {
    if (muted) return null;
    if (!audio) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      audio = new Ctx();
      noise = audio.createBuffer(1, audio.sampleRate * 0.5, audio.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (audio.state === 'suspended') audio.resume();
    return audio;
  }
  function osc(type, f0, f1, dur, vol, delay = 0) {
    if (!audio || muted) return;
    const t = audio.currentTime + delay;
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(f1, 20), t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(audio.destination);
    o.start(t);
    o.stop(t + dur + 0.03);
  }
  function hiss(freq, q, dur, vol, delay = 0, type = 'bandpass', f1 = 0) {
    if (!audio || muted) return;
    const t = audio.currentTime + delay;
    const src = audio.createBufferSource();
    const filter = audio.createBiquadFilter();
    const g = audio.createGain();
    src.buffer = noise;
    filter.type = type;
    filter.frequency.setValueAtTime(freq, t);
    if (f1) filter.frequency.exponentialRampToValueAtTime(f1, t + dur);
    filter.Q.value = q;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(g).connect(audio.destination);
    src.start(t, Math.random() * 0.3);
    src.stop(t + dur + 0.03);
  }
  const semis = (n) => 2 ** (n / 12);
  const sfx = {
    // Each card in a swipe clicks one step higher.
    pick(n) {
      hiss(jit(2600, 0.15), 3, 0.03, jit(0.28, 0.2));
      osc('sine', jit(300, 0.02) * semis([0, 2, 4, 7, 9][n - 1] ?? 9), 150, 0.08, 0.16);
    },
    unpick() { osc('sine', jit(330), jit(210), 0.07, 0.08); },
    // The swipe just became a hand.
    lock(tier) {
      const f = 660 * semis(Math.min(tier, 8));
      osc('triangle', f, f, 0.07, 0.1);
      osc('triangle', f * 1.5, f * 1.5, 0.11, 0.1, 0.06);
      hiss(jit(6500), 2, 0.06, 0.08, 0.06);
    },
    unlock() { osc('sine', jit(420), jit(260), 0.09, 0.07); },
    miss() {
      hiss(420, 0.8, 0.2, 0.4, 0, 'lowpass', 90);
      osc('sawtooth', jit(130), 55, 0.2, 0.1);
    },
    // One per card as it pops off the board.
    pop(n, tier) {
      const p = jit(480 + n * 70 + tier * 45, 0.03);
      osc('sine', p * 1.7, p * 0.8, 0.11, 0.2);
      osc('triangle', p * 3, p * 3.2, 0.05, 0.05, 0.01);
      hiss(jit(5200), 1.5, 0.05, 0.1);
    },
    hand(tier) {
      [0, 4, 7, 12, 16, 19].slice(0, 2 + Math.min(4, tier)).forEach((n, i) =>
        osc('square', 523 * semis(n), 523 * semis(n), 0.09, 0.045, i * 0.055));
      if (tier >= 3) {
        hiss(300, 0.8, 0.4, 0.3, 0, 'lowpass', 60);
        osc('sine', 95, 42, 0.4, 0.35);
      }
    },
    deal() { hiss(jit(3200), 1.2, 0.16, 0.16, 0, 'bandpass', 700); },
    click() {
      hiss(jit(2400, 0.15), 3, 0.03, jit(0.3, 0.2));
      osc('sine', jit(170), 70, 0.07, jit(0.2, 0.2));
    },
    tick() { osc('square', 1040, 1040, 0.03, 0.035); },
    end(record) {
      (record ? [523, 659, 784, 1047, 1319] : [392, 330, 262]).forEach((f, i) =>
        osc(record ? 'square' : 'triangle', f, f, 0.14, 0.06, i * (record ? 0.07 : 0.12)));
    },
  };
  const buzz = (pattern) => {
    try { if (navigator.vibrate) navigator.vibrate(pattern); } catch { /* no haptics */ }
  };

  // ---- effects canvas: speed lines, rings and confetti over the whole page ----
  const ctx = el.fx.getContext('2d');
  let vw = 0;
  let vh = 0;
  function sizeFx() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    vw = window.innerWidth;
    vh = window.innerHeight;
    el.fx.width = vw * dpr;
    el.fx.height = vh * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  const effects = [];
  const parts = [];
  const easeOut = (p) => 1 - (1 - p) ** 3;
  function lines(x, y, n, radius, color, dur = 300, len = 70) {
    if (reduce) return;
    const off = Math.random() * 6;
    effects.push({ t: 0, dur, draw(p) {
      const e = easeOut(p);
      ctx.strokeStyle = color;
      ctx.globalAlpha = p > 0.7 ? (1 - p) / 0.3 : 1;
      ctx.lineCap = 'round';
      ctx.lineWidth = 3.5 * (1 - p * 0.6);
      for (let k = 0; k < n; k++) {
        const ang = off + (k / n) * Math.PI * 2;
        const r1 = radius + e * len * 0.55;
        const r2 = radius + 12 + Math.min(1, p * 2) ** 0.5 * len;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(ang) * r1, y + Math.sin(ang) * r1);
        ctx.lineTo(x + Math.cos(ang) * r2, y + Math.sin(ang) * r2);
        ctx.stroke();
      }
    } });
  }
  function ring(x, y, color, dur = 420, radius = 80) {
    if (reduce) return;
    effects.push({ t: 0, dur, draw(p) {
      ctx.globalAlpha = 1 - p;
      ctx.strokeStyle = color;
      ctx.lineWidth = 10 * (1 - p) + 1;
      ctx.beginPath();
      ctx.arc(x, y, 16 + easeOut(p) * radius, 0, 7);
      ctx.stroke();
    } });
  }
  function burst(x, y, colors, n = 14, speed = 380) {
    if (reduce) return;
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.4 + Math.random() * 0.8);
      parts.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.35,
        r: Math.random() * 6, vr: (Math.random() - 0.5) * 20, s: 4 + Math.random() * 6,
        life: 0, max: 0.6 + Math.random() * 0.5, c: colors[k % colors.length], sq: Math.random() < 0.5,
      });
    }
  }
  function drawFx(dt) {
    if (!effects.length && !parts.length) {
      if (drawFx.dirty) ctx.clearRect(0, 0, vw, vh);
      drawFx.dirty = false;
      return;
    }
    drawFx.dirty = true;
    ctx.clearRect(0, 0, vw, vh);
    for (let i = effects.length - 1; i >= 0; i--) {
      const e = effects[i];
      e.t += dt * 1000;
      const p = Math.min(e.t / e.dur, 1);
      ctx.save();
      e.draw(p);
      ctx.restore();
      if (p >= 1) effects.splice(i, 1);
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const q = parts[i];
      q.life += dt;
      q.vy += 1100 * dt;
      q.vx *= 0.985;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.r += q.vr * dt;
      const a = 1 - q.life / q.max;
      if (a <= 0) { parts.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = Math.min(1, a * 1.5);
      ctx.fillStyle = q.c;
      ctx.translate(q.x, q.y);
      ctx.rotate(q.r);
      const s = q.s * (0.5 + a * 0.5);
      ctx.beginPath();
      if (q.sq) ctx.rect(-s / 2, -s / 2, s, s);
      else ctx.arc(0, 0, s / 2, 0, 7);
      ctx.fill();
      ctx.restore();
    }
  }
  const centerOf = (node) => {
    const r = node.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  };
  function cellCenter(i) {
    const r = el.board.getBoundingClientRect();
    const w = r.width / COLS;
    return [r.left + (i % COLS + 0.5) * w, r.top + (Math.floor(i / COLS) + 0.5) * (r.height / COLS), w];
  }

  // ---- deck ----
  function drawCard() {
    if (drawPile.length === 0) {
      drawPile = shuffle(discard);
      discard = [];
    }
    return drawPile.pop();
  }
  function dealBoard() {
    for (let guard = 0; guard < 50; guard++) {
      discard.push(...board);
      board = [];
      for (let i = 0; i < CELLS; i++) board.push(drawCard());
      if (hasAnyHand(board, COLS)) break;
    }
    boost = board.map(() => rollBoost());
    for (let i = 0; i < CELLS; i++) {
      renderCell(i);
      dealIn(i, i * 14);
    }
  }

  // ---- rendering ----
  function buildBoard() {
    el.board.textContent = '';
    for (let i = 0; i < CELLS; i++) {
      const cell = document.createElement('div');
      cell.className = 'cell';
      cell.innerHTML =
        '<div class="card"><div class="face"><span class="idx"><span></span><span></span></span>' +
        '<span class="big"></span><span class="art"></span><span class="boost"></span></div></div>';
      el.board.appendChild(cell);
      const card = cell.firstChild;
      view.push({
        card, face: card.firstChild,
        lift: S(0, 520, 20), s: S(1, 420, 20), rx: S(0, 240, 11), ry: S(0, 240, 11),
        sq: S(0, 700, 16), x: S(0, 900, 18), rot: S(0, 260, 17),
        awake: true, busyUntil: 0, timer: 0,
      });
    }
  }
  function renderCell(i) {
    const card = board[i];
    const c = view[i];
    const art = FACE_ART[card.r];
    const mult = boost[i] || 1;
    c.card.className =
      'card ' + SUIT_CLASS[card.s] + (art ? ' face-card' : '') + (card.r === 10 ? ' ten' : '') +
      (mult > 1 ? ' boosted b' + mult : '');
    const rank = FACE[card.r] || String(card.r);
    const [idx, big, artEl, boostEl] = c.face.children;
    idx.children[0].textContent = rank;
    idx.children[1].textContent = SUIT_GLYPH[card.s];
    big.textContent = rank;
    artEl.innerHTML = art || '';
    artEl.style.setProperty('--blink', (-Math.random() * 3.4).toFixed(2) + 's');
    boostEl.textContent = mult > 1 ? mult + 'X SCORE' : '';
  }
  const wake = (c) => { c.awake = true; };
  // A new card drops in: hidden, then it springs up to size with a little spin.
  function dealIn(i, delayMs) {
    const c = view[i];
    clearTimeout(c.timer);
    c.s.x = 0; c.s.v = 0; c.s.t = 0;
    c.lift.x = 0; c.lift.v = 0; c.lift.t = 0;
    wake(c);
    c.timer = setTimeout(() => {
      c.s.t = 1; c.s.v = 5;
      c.rot.x = jit(-16, 0.4); c.rot.v = 0;
      c.lift.x = 1.6;
      wake(c);
    }, delayMs);
  }
  function stepCards(dt) {
    for (const c of view) {
      if (!c.awake) continue;
      let moving = false;
      for (const k of CARD_SPRINGS) {
        const s = c[k];
        if (reduce) { s.x = s.t; s.v = 0; } else step(s, dt);
        if (!still(s)) moving = true;
      }
      const sq = Math.max(-0.25, Math.min(0.25, c.sq.x * 0.012));
      const size = Math.max(0, c.s.x);
      const lift = c.lift.x;
      c.card.style.transform =
        `perspective(70cqw) translate(${c.x.x}cqw, ${-lift * RAISE}cqw) rotateX(${c.rx.x}deg) ` +
        `rotateY(${c.ry.x}deg) rotate(${c.rot.x}deg) scale(${size * (1 + sq)}, ${size * (1 - sq)})`;
      c.card.style.setProperty('--h', Math.max(0.15, THICK + lift * RAISE) + 'cqw');
      c.awake = moving;
    }
  }
  function kickTable(y, rx = 0, ry = 0) {
    if (reduce) return;
    table.y.v += y;
    table.rx.v += rx;
    table.ry.v += ry;
    table.awake = true;
  }
  function stepTable(dt) {
    if (!table.awake) return;
    let moving = false;
    for (const k of ['y', 'rx', 'ry']) {
      step(table[k], dt);
      if (!still(table[k])) moving = true;
    }
    el.wrap.style.transform = moving
      ? `translateY(${table.y.x * 0.02}px) rotateX(${table.rx.x}deg) rotateY(${table.ry.x}deg)`
      : '';
    table.awake = moving;
  }

  function renderPath() {
    const hit = path.length >= 2 ? evaluate(path.map((i) => board[i])) : null;
    const used = new Set(hit ? hit.used.map((n) => path[n]) : []);
    for (let i = 0; i < CELLS; i++) {
      const c = view[i];
      const sel = path.includes(i);
      c.card.classList.toggle('sel', sel);
      c.card.classList.toggle('used', used.has(i)); // part of the hand, not a spare
      const lift = sel ? (used.has(i) ? 1.4 : hit ? 0.5 : 1) : 0;
      if (c.lift.t !== lift) { c.lift.t = lift; wake(c); }
    }
    const points = path
      .map((i) => `${(i % COLS + 0.5) * CELL_W},${(Math.floor(i / COLS) + 0.5) * CELL_H}`)
      .join(' ');
    el.line.setAttribute('points', points);
    el.line2.setAttribute('points', points);
    el.wrap.classList.toggle('valid', hit !== null);
    el.wrap.classList.toggle('nohand', hit === null && path.length >= 2);

    // The moment a swipe becomes a hand (or a better one), it locks in: chime, buzz, cards hop.
    const key = hit ? hit.key : null;
    if (key !== liveKey) {
      if (key) {
        sfx.lock(ORDER.indexOf(key));
        buzz(10);
        for (const i of used) { view[i].sq.v += 16; wake(view[i]); }
      } else if (liveKey && path.length) {
        sfx.unlock();
      }
      liveKey = key;
    }
    renderHint(hit);
    if (path.length === 0) return;
    if (hit) say(describe(hit, payout(hit, path)), 'good');
    else say(path.length === 1 ? 'Keep going' : 'No hand yet', '');
  }
  // A badge that rides above the last card of the swipe: the hand and its points, or "No hand".
  function renderHint(hit) {
    if (path.length < 2) {
      el.hint.className = '';
      return;
    }
    const last = path[path.length - 1];
    const text = hit
      ? (() => { const pay = payout(hit, path); return `${HANDS[hit.key].name} +${pay.base + pay.clean}`; })()
      : 'No hand';
    const flipped = el.hint.textContent !== text;
    el.hint.textContent = text;
    el.hint.className = 'on ' + (hit ? 'good' : 'none');
    el.hint.style.left = Math.min(72, Math.max(28, (last % COLS + 0.5) * 20)) + '%';
    el.hint.style.top = Math.floor(last / COLS) * 20 + '%';
    if (flipped && hit && !reduce) {
      el.hint.animate(
        [{ scale: '0.6' }, { scale: '1.18', offset: 0.55 }, { scale: '1' }],
        { duration: 240, easing: 'ease-out' }
      );
    }
  }
  function say(text, tone = '', flash = false) {
    el.callout.textContent = text;
    el.callout.className = 'callout ' + tone;
    if (flash) {
      void el.callout.offsetWidth;
      el.callout.classList.add('flash');
    }
  }
  // Text dropped on the middle of a swipe: the hand and its points, or a miss.
  function pop(cells, lines, tone = '') {
    const node = document.createElement('div');
    node.className = 'pop ' + tone;
    for (const [cls, text] of lines) {
      const span = document.createElement('span');
      span.className = cls + (cls === 'name' && text.length <= 10 ? ' short' : '');
      span.textContent = text;
      node.appendChild(span);
    }
    const mean = (f) => cells.reduce((sum, i) => sum + f(i), 0) / cells.length;
    const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
    // Clamped so the longest hand name stays on the felt.
    node.style.left = clamp((mean((i) => i % COLS) + 0.5) * 20, 34, 66) + '%';
    node.style.top = clamp((mean((i) => Math.floor(i / COLS)) + 0.5) * 20, 14, 86) + '%';
    node.addEventListener('animationend', () => node.remove());
    el.pops.appendChild(node);
  }
  const multiplier = () => speedMultiplier(clock - lastHandAt);
  // `cells` is the swipe, in order. Boosts count only on cards that make the hand, and stack.
  function payout(hit, cells) {
    const speed = multiplier();
    const card = hit.used.reduce((m, n) => m * boost[cells[n]], 1);
    const points = HANDS[hit.key].points * speed * card;
    return {
      base: Math.round(points),
      clean: hit.clean ? Math.round(points * CLEAN_BONUS) : 0,
      speed,
      card,
    };
  }
  const describe = (hit, pay) =>
    `${HANDS[hit.key].name}  +${pay.base}` +
    (pay.card > 1 ? `  ${pay.card}X card` : '') +
    (pay.clean ? `  Clean +${pay.clean}` : '');

  // HUD values are written only when they change. The score counts up to its target.
  const hud = { score: 0, scoreText: '', time: '', mult: '', low: false, secs: -1 };
  function stepHud(dt) {
    if (hud.score !== score) {
      const gap = score - hud.score;
      hud.score = reduce || Math.abs(gap) < 2 ? score : hud.score + Math.ceil(gap * Math.min(1, dt * 12));
    }
    const scoreText = hud.score.toLocaleString();
    if (scoreText !== hud.scoreText) el.score.textContent = hud.scoreText = scoreText;
    step(scoreKick, dt);
    el.score.style.transform = still(scoreKick) ? '' : `scale(${scoreKick.x})`;

    const secs = Math.ceil(left / 1000);
    const time = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
    if (time !== hud.time) el.time.textContent = hud.time = time;
    if (running && secs !== hud.secs && secs <= 10 && secs > 0) sfx.tick();
    hud.secs = secs;
    el.timefill.style.width = Math.min(100, (left / ROUND_MS) * 100) + '%';
    const low = running && left < 10_000;
    if (low !== hud.low) {
      hud.low = low;
      el.timefill.classList.toggle('low', low);
      el.time.classList.toggle('low', low);
    }

    const m = multiplier();
    const mult = m + 'X';
    if (mult !== hud.mult) {
      const wasCold = hud.mult === '1X' || hud.mult === '';
      el.mult.textContent = hud.mult = mult;
      el.mult.classList.toggle('hot', m > 1);
      if (wasCold && m > 1 && !reduce) {
        el.mult.animate(
          [{ transform: 'scale(0) rotate(-200deg)' }, { transform: 'scale(1.35) rotate(12deg)', offset: 0.6 }, { transform: 'none' }],
          { duration: 480, easing: 'ease-out' }
        );
      }
    }
    el.speedfill.style.width = Math.max(0, 1 - (clock - lastHandAt) / SPEED_MS) * 100 + '%';
  }
  function fillTable(table, rows) {
    table.textContent = '';
    for (const cells of rows) {
      const tr = table.insertRow();
      cells.forEach((text, i) => {
        const td = tr.insertCell();
        td.textContent = text;
        if (i === 1 && cells.length === 3) td.className = 'dim';
      });
    }
  }

  // ---- input ----
  function cellAt(x, y, loose) {
    const rect = el.board.getBoundingClientRect();
    const cw = rect.width / COLS;
    const ch = rect.height / COLS;
    const col = Math.floor((x - rect.left) / cw);
    const row = Math.floor((y - rect.top) / ch);
    if (col < 0 || row < 0 || col >= COLS || row >= COLS) return -1;
    const i = row * COLS + col;
    if (performance.now() < view[i].busyUntil) return -1; // still popping off from the last score
    if (!loose) {
      // Only the middle of a card counts mid-swipe, so diagonals don't clip neighbours.
      const dx = (x - (rect.left + (col + 0.5) * cw)) / cw;
      const dy = (y - (rect.top + (row + 0.5) * ch)) / ch;
      if (Math.hypot(dx, dy) > 0.4) return -1;
    }
    return i;
  }
  // A picked card dips under the finger, tilts the way the finger came from, then springs up.
  function press(i, dx, dy) {
    const c = view[i];
    c.lift.v -= 16;
    c.ry.v += dx * 300;
    c.rx.v -= dy * 300;
    c.sq.v += 9;
    wake(c);
    buzz(6);
  }
  el.board.addEventListener('pointerdown', (e) => {
    if (!running || dragging) return;
    e.preventDefault();
    initAudio();
    const i = cellAt(e.clientX, e.clientY, true);
    if (i < 0) return;
    dragging = true;
    pointerId = e.pointerId;
    try { el.board.setPointerCapture(pointerId); } catch { /* synthetic pointer */ }
    path = [i];
    const [cx, cy, w] = cellCenter(i);
    press(i, (e.clientX - cx) / w * 2, (e.clientY - cy) / w * 2);
    sfx.pick(1);
    renderPath();
  });
  el.board.addEventListener('pointermove', (e) => {
    if (!dragging || e.pointerId !== pointerId) return;
    const i = cellAt(e.clientX, e.clientY, false);
    if (i < 0) return;
    const last = path[path.length - 1];
    if (i === last) return;
    if (path.length >= 2 && i === path[path.length - 2]) {
      path.pop(); // sliding back undoes the last card
      sfx.unpick();
    } else if (!path.includes(i) && path.length < MAX_PATH && isAdjacent(last, i, COLS)) {
      path.push(i);
      press(i, (i % COLS) - (last % COLS), Math.floor(i / COLS) - Math.floor(last / COLS));
      sfx.pick(path.length);
    } else {
      return;
    }
    renderPath();
  });
  function release(e, commit) {
    if (!dragging || e.pointerId !== pointerId) return;
    dragging = false;
    const cells = path;
    path = [];
    liveKey = null;
    renderPath();
    if (commit && running) play(cells);
    else say('Swipe touching cards');
  }
  el.board.addEventListener('pointerup', (e) => release(e, true));
  el.board.addEventListener('pointercancel', (e) => release(e, false));

  // ---- play ----
  function play(cells) {
    if (cells.length < 2) return say('Swipe touching cards');
    const hit = evaluate(cells.map((i) => board[i]));
    if (!hit) return miss(cells);

    const key = hit.key;
    const hand = HANDS[key];
    const tier = ORDER.indexOf(key);
    const pay = payout(hit, cells);
    score += pay.base + pay.clean;
    lastHandAt = clock;
    left += hand.bonus * 1000;
    tally[key] = (tally[key] || 0) + 1;
    if (hit.clean) cleanCount += 1;

    say(describe(hit, pay) + (hand.bonus ? `  +${hand.bonus}s` : ''), 'good', true);
    const text = [['name', hand.name], ['pts', '+' + pay.base]];
    const mults = [];
    if (pay.card > 1) mults.push(`${pay.card}X card`);
    if (pay.speed > 1) mults.push(`${pay.speed}X speed`);
    if (mults.length) text.push(['mult', mults.join('  ')]);
    if (pay.clean) text.push(['clean', 'Clean +' + pay.clean]);
    if (hand.bonus) text.push(['clean', `+${hand.bonus}s`]);
    pop(cells, text);
    scoreKick.v += 5 + tier;

    // The cards pop off one after another, each a note higher, and new ones drop in.
    const usedCells = new Set(hit.used.map((n) => cells[n]));
    const now = performance.now();
    for (const i of cells) discard.push(board[i]);
    cells.forEach((i, n) => {
      const c = view[i];
      const ink = SUIT_INK[board[i].s];
      const wasUsed = usedCells.has(i);
      board[i] = drawCard();
      boost[i] = rollBoost();
      c.card.classList.add('scored');
      c.busyUntil = now + n * POP_STAGGER_MS + 160;
      clearTimeout(c.timer);
      c.timer = setTimeout(() => {
        const [x, y, w] = cellCenter(i);
        sfx.pop(n, tier);
        buzz(8);
        burst(x, y, wasUsed ? ['#74ff5e', '#ffd23f', '#fff', ink] : ['#fff', ink], wasUsed ? 12 + tier * 2 : 6, 340 + tier * 30);
        if (wasUsed) {
          lines(x, y, 9, w * 0.5, '#fff', 300, 55 + tier * 6);
          ring(x, y, '#74ff5e', 380, 50 + tier * 8);
        }
        renderCell(i);
        dealIn(i, 70);
      }, n * POP_STAGGER_MS);
    });

    // Then the whole table takes the hit. Bigger hands hit harder.
    setTimeout(() => {
      sfx.hand(tier);
      buzz(tier >= 3 ? [20, 30, 50] : 14);
      kickTable(260 + tier * 130, -10 - tier * 4, (Math.random() < 0.5 ? -1 : 1) * (6 + tier * 2));
      if (tier >= 3 && !reduce) {
        el.flash.animate([{ opacity: 0.32 }, { opacity: 0 }], { duration: 380 });
        const [x, y] = centerOf(el.wrap);
        burst(x, y, ['#ffd23f', '#fff', '#74ff5e', '#ff7ab8'], 26 + tier * 6, 620);
      }
    }, cells.length * POP_STAGGER_MS);

    if (!hasAnyHand(board, COLS)) {
      dealBoard();
      say('No hands left. Fresh deal on the house.', '', true);
    }
  }
  function miss(cells) {
    sfx.miss();
    buzz([18, 40, 18]);
    say('Not a hand', 'bad', true);
    pop(cells, [['name', 'No hand']], 'bad');
    kickTable(140);
    cells.forEach((i, n) => {
      const c = view[i];
      c.x.v += (n % 2 ? 1 : -1) * 70;
      c.card.classList.add('missed');
      setTimeout(() => c.card.classList.remove('missed'), 320);
      wake(c);
    });
  }

  let last = performance.now();
  function loop(now) {
    const ms = now - last;
    last = now;
    const dt = Math.min(ms / 1000, 1 / 30);
    if (running) {
      // Clamp so a backgrounded tab pauses instead of burning the clock.
      const played = Math.min(250, ms);
      clock += played;
      left -= played;
      if (left <= 0) {
        left = 0;
        endRound();
      }
    }
    stepCards(dt);
    stepTable(dt);
    stepHud(dt);
    drawFx(dt);
    requestAnimationFrame(loop);
  }

  function startRound() {
    initAudio();
    drawPile = shuffle(buildDeck());
    discard = [];
    board = [];
    path = [];
    dragging = false;
    liveKey = null;
    clock = 0;
    left = ROUND_MS;
    score = 0;
    hud.score = 0;
    lastHandAt = -Infinity;
    tally = {};
    cleanCount = 0;
    const [x, y] = centerOf(el.start.hidden ? el.again : el.play);
    el.start.hidden = true;
    el.over.hidden = true;
    renderPath();
    dealBoard();
    sfx.click();
    sfx.deal();
    buzz([12, 20, 30]);
    lines(x, y, 14, 40, '#fff', 380, 120);
    ring(x, y, '#74ff5e', 480, 140);
    kickTable(500, -14);
    say('Swipe touching cards');
    running = true;
  }

  function endRound() {
    running = false;
    dragging = false;
    path = [];
    liveKey = null;
    renderPath();
    const record = score > best;
    sfx.end(record);
    buzz(record ? [20, 40, 20, 40, 60] : 30);
    if (record) {
      best = score;
      localStorage.setItem(BEST_KEY, String(best));
    }
    el.overTitle.textContent = record ? 'New best' : "Time's up";
    el.finalScore.textContent = score.toLocaleString();
    el.bestOver.textContent = best.toLocaleString();
    const rows = ORDER.filter((k) => tally[k]).reverse().map((k) => [HANDS[k].name, '\u00d7' + tally[k]]);
    if (cleanCount) rows.push(['Clean swipes', '\u00d7' + cleanCount]);
    fillTable(el.tally, rows.length ? rows : [['No hands this round', '']]);
    el.over.hidden = false;
    kickTable(400, 12);
    if (record) {
      // A new best throws confetti from every card, in a wave.
      for (let i = 0; i < CELLS; i += 2) {
        setTimeout(() => {
          const [x, y] = cellCenter(i);
          burst(x, y, ['#ffd23f', '#74ff5e', '#fff', '#ff7ab8'], 10, 520);
        }, i * 28);
      }
    }
  }

  el.reshuffle.addEventListener('click', () => {
    if (!running || dragging) return;
    left = Math.max(0, left - FRESH_DEAL_COST_MS);
    lastHandAt = -Infinity;
    dealBoard();
    sfx.deal();
    kickTable(220);
    say('Fresh deal', '', true);
  });
  el.mute.addEventListener('click', () => {
    muted = !muted;
    el.mute.textContent = muted ? 'Sound off' : 'Sound on';
    if (!muted) initAudio();
  });
  for (const button of document.querySelectorAll('button')) {
    button.addEventListener('pointerdown', () => { initAudio(); sfx.click(); buzz(6); });
  }
  // Hand values open as their own card over the start card, so nothing underneath moves.
  const showValues = (open) => {
    el.values.hidden = !open;
    el.start.classList.toggle('values-open', open);
  };
  $('showValues').addEventListener('click', () => showValues(true));
  $('hideValues').addEventListener('click', () => showValues(false));
  el.play.addEventListener('click', startRound);
  el.again.addEventListener('click', startRound);

  // ---- boot ----
  buildBoard();
  sizeFx();
  window.addEventListener('resize', sizeFx);
  fillTable(
    el.pay,
    ORDER.slice().reverse().map((k) => [
      HANDS[k].name,
      HANDS[k].bonus ? `+${HANDS[k].bonus}s` : '',
      HANDS[k].points.toLocaleString(),
    ])
  );
  el.bestStart.textContent = best.toLocaleString();
  el.bestChip.hidden = best === 0; // nothing to show on a first visit
  board = shuffle(buildDeck()).slice(0, CELLS);
  boost = board.map(() => 1);
  for (let i = 0; i < CELLS; i++) renderCell(i);
  requestAnimationFrame(loop);
})();
