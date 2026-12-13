(() => {
  'use strict';

  const SUITS = ['♠', '♥', '♦', '♣'];
  const LABELS = [null, 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const KEYS = ['stock', 'waste', 'f0', 'f1', 'f2', 'f3', 't0', 't1', 't2', 't3', 't4', 't5', 't6'];
  const FKEYS = ['f0', 'f1', 'f2', 'f3'];
  const TKEYS = ['t0', 't1', 't2', 't3', 't4', 't5', 't6'];

  const $ = id => document.getElementById(id);
  const board = $('board');
  const fx = $('fx');

  const cards = [];
  const cardEls = new Map();
  const slotEls = {};
  const P = {};
  let zones = {};
  let L = { cw: 100, ch: 140 };

  let mode = localStorage.getItem('sol.mode') || localStorage.getItem('sol.draw') || '3';
  if (!['1', '3', 'vegas', 'vegas1'].includes(mode)) mode = '3';
  let vegas, drawCount, MAX_PASSES;
  function applyMode() {
    vegas = mode === 'vegas' || mode === 'vegas1';
    drawCount = (mode === '1' || mode === 'vegas1') ? 1 : 3;
    MAX_PASSES = mode === 'vegas1' ? 1 : 3;
  }
  applyMode();
  let score = 0, moves = 0, seconds = 0, recycles = 0;
  let timer = null, started = false, won = false, autoRunning = false;
  let undoStack = [];
  let drag = null;
  let lastTap = { id: -1, t: 0 };

  /* ---------- sound (synthesized with Web Audio, no asset files) ---------- */
  let actx = null, noiseBuf = null, userActive = false;
  let muted = localStorage.getItem('sol.muted') === '1';
  const unlock = () => { userActive = true; };
  window.addEventListener('pointerdown', unlock, true);
  window.addEventListener('keydown', unlock, true);

  function audio() {
    if (!actx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      actx = new AC();
      noiseBuf = actx.createBuffer(1, actx.sampleRate * 0.4, actx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (actx.state === 'suspended') actx.resume();
    return actx;
  }
  // filtered noise burst: the "swish"/"thwap" of a card
  function noise(t, dur, freq, q, gain) {
    const src = actx.createBufferSource();
    src.buffer = noiseBuf;
    const f = actx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    const g = actx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(actx.destination);
    src.start(t); src.stop(t + dur + 0.02);
  }
  function tone(t, dur, freq, type, gain, endFreq) {
    const o = actx.createOscillator();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    const g = actx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(actx.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }
  const SFX = {
    deal(t) { for (let i = 0; i < 14; i++) noise(t + i * 0.055, 0.06, 2200 + Math.random() * 800, 1.2, 0.18); },
    draw(t) { noise(t, 0.04, 1800, 1.5, 0.12); },
    recycle(t) { for (let i = 0; i < 3; i++) noise(t + i * 0.07, 0.08, 2400 - i * 500, 1.1, 0.25); },
    place(t) { noise(t, 0.04, 1800, 1.5, 0.12); },
    foundation(t) {
      SFX.place(t);
      tone(t + 0.03, 0.25, 880, 'sine', 0.15);
      tone(t + 0.09, 0.3, 1318.5, 'sine', 0.12);
    },
    snap(t) { noise(t, 0.08, 600, 0.8, 0.2); },
    undo(t) { tone(t, 0.14, 600, 'triangle', 0.15, 300); },
    buzz(t) {
      tone(t, 0.15, 110, 'sawtooth', 0.14);
    },
    error(t) { tone(t, 0.12, 150, 'square', 0.08); },
    win(t) {
      [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5].forEach((f, i) => {
        tone(t + i * 0.13, 0.5, f, 'triangle', 0.2);
        tone(t + i * 0.13, 0.5, f * 2, 'sine', 0.05);
      });
    }
  };
  function sfx(name) {
    if (muted || !userActive) return;
    const a = audio();
    if (a) SFX[name](a.currentTime);
  }

  /* ---------- setup ---------- */
  function init() {
    for (let s = 0; s < 4; s++) {
      for (let r = 1; r <= 13; r++) {
        const c = { id: s * 13 + r - 1, s, r, up: false };
        cards.push(c);
        makeEl(c);
      }
    }
    KEYS.forEach(k => {
      const d = document.createElement('div');
      d.className = 'slot ' + (k === 'stock' ? 'stock' : '');
      if (k === 'stock') d.textContent = '↻';
      if (k[0] === 'f') d.textContent = 'A';
      board.insertBefore(d, board.firstChild);
      slotEls[k] = d;
    });
    newGame();
  }

  const BACK_SVG =
    '<svg viewBox="0 0 100 140" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
    '<rect width="100" height="140" fill="#7a1f1f"/>' +
    '<rect x="5" y="5" width="90" height="130" rx="4" fill="none" stroke="#e0b84c" stroke-width="1.5"/>' +
    '<rect x="9" y="9" width="82" height="122" rx="3" fill="none" stroke="#e0b84c" stroke-width=".6"/>' +
    '<text x="50" y="29" text-anchor="middle" font-family="Rye,\'Rockwell Extra Bold\',Georgia,serif" font-size="11"' +
      'fill="#e0b84c" textLength="70" lengthAdjust="spacingAndGlyphs">MUDROOM</text>' +
    '<g transform="translate(0 1)" stroke="#3b2110" stroke-width="1.6" stroke-linejoin="round">' +
      // cowboy hat: brim, crown, band
      '<path d="M14 80Q50 102 86 80Q93 73 85 70Q70 77 50 77Q30 77 15 70Q7 73 14 80Z" fill="#d9a55b"/>' +
      '<path d="M32 72Q29 48 38 42Q44 46 50 47Q56 46 62 42Q71 48 68 72Q50 79 32 72Z" fill="#d9a55b"/>' +
      '<path d="M31.4 65.5Q50 72 68.6 65.5L68 72Q50 79 32 72Z" fill="#6b3a1e"/>' +
    '</g>' +
    '<text x="50" y="114" text-anchor="middle" font-family="Rye,\'Rockwell Extra Bold\',Georgia,serif" font-size="11"' +
      'fill="#e0b84c" textLength="58" lengthAdjust="spacingAndGlyphs">SALOON</text>' +
    '</svg>';

  function makeEl(c) {
    const el = document.createElement('div');
    el.className = 'card-el';
    el.dataset.id = c.id;
    const lab = LABELS[c.r], su = SUITS[c.s];
    const color = (c.s === 1 || c.s === 2) ? 'red' : 'black';
    el.innerHTML =
      `<div class="face front ${color}">` +
      `<div class="corner tl"><span>${lab}</span><i>${su}</i></div>` +
      `<div class="pip">${su}</div>` +
      `<div class="corner br"><span>${lab}</span><i>${su}</i></div></div>` +
      `<div class="face back">${BACK_SVG}</div>`;
    board.appendChild(el);
    cardEls.set(c.id, el);
  }

  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function newGame() {
    clearInterval(timer);
    timer = null;
    stopCelebration();
    won = false; autoRunning = false; started = false;
    score = vegas ? -52 : 0; moves = 0; seconds = 0; recycles = 0;
    undoStack = [];
    cardEls.forEach(e => { e.style.visibility = ''; e.style.transitionDelay = ''; });

    const deck = shuffle(cards.slice());
    cards.forEach(c => c.up = false);
    const order = new Map();
    const dealt = {};
    KEYS.forEach(k => dealt[k] = []);
    let di = 0, n = 0;
    for (let i = 0; i < 7; i++) {
      for (let j = i; j < 7; j++) {
        const c = deck[di++];
        c.up = (i === j);
        dealt['t' + j].push(c);
        order.set(c.id, n++);
      }
    }
    while (di < deck.length) dealt.stock.push(deck[di++]);

    // start everything stacked on the stock, then animate the deal
    board.classList.add('nodur');
    const ups = new Map(cards.map(c => [c.id, c.up]));
    cards.forEach(c => c.up = false);
    KEYS.forEach(k => P[k] = []);
    P.stock = deck.slice();
    layout();
    void board.offsetWidth;
    board.classList.remove('nodur');
    KEYS.forEach(k => P[k] = dealt[k]);
    cards.forEach(c => c.up = ups.get(c.id));
    order.forEach((o, id) => { cardEls.get(id).style.transitionDelay = (o * 30) + 'ms'; });
    layout();
    setTimeout(() => cardEls.forEach(e => e.style.transitionDelay = ''), 1700);
    sfx('deal');
    updateHud();
  }

  /* ---------- layout ---------- */
  function layout() {
    const W = board.clientWidth;
    const gap = Math.max(4, Math.min(16, W * 0.012));
    const cw = Math.min(130, (W - gap * 8) / 7);
    const ch = cw * 1.4;
    const ox = (W - (cw * 7 + gap * 6)) / 2;
    const colX = i => ox + i * (cw + gap);
    const topY = gap;
    const tabY = topY + ch + gap * 2.2;
    const dDown = ch * 0.09;
    const dUp = ch * 0.27;
    L = { cw, ch, gap };
    board.style.setProperty('--cw', cw + 'px');

    const put = (c, x, y, z) => {
      const el = cardEls.get(c.id);
      el.style.left = x + 'px';
      el.style.top = y + 'px';
      el.style.width = cw + 'px';
      el.style.height = ch + 'px';
      el.style.zIndex = z;
      el.classList.toggle('up', c.up);
    };
    const slot = (k, x, y, w, h) => {
      const s = slotEls[k];
      s.style.left = x + 'px'; s.style.top = y + 'px';
      s.style.width = w + 'px'; s.style.height = h + 'px';
      zones[k] = { x, y, w, h };
    };

    slot('stock', colX(0), topY, cw, ch);
    slot('waste', colX(1), topY, cw, ch);
    P.stock.forEach((c, i) => put(c, colX(0), topY, i + 1));

    const fan = drawCount === 3 ? 3 : 1;
    const wl = P.waste.length, start = Math.max(0, wl - fan);
    P.waste.forEach((c, i) => {
      const k = Math.max(0, i - start);
      put(c, colX(1) + k * cw * 0.22, topY, i + 1);
    });

    FKEYS.forEach((k, i) => {
      slot(k, colX(3 + i), topY, cw, ch);
      P[k].forEach((c, j) => put(c, colX(3 + i), topY, j + 1));
    });

    let maxBottom = tabY + ch;
    TKEYS.forEach((k, i) => {
      let y = tabY;
      P[k].forEach((c, j) => {
        put(c, colX(i), y, j + 1);
        if (j < P[k].length - 1) y += c.up ? dUp : dDown;
      });
      const bottom = y + ch;
      maxBottom = Math.max(maxBottom, bottom);
      slot(k, colX(i), tabY, cw, ch);
      zones[k].h = bottom - tabY + ch * 0.3;
      slotEls[k].style.height = ch + 'px';
    });
    board.style.height = Math.max(maxBottom + ch * 0.6, tabY + ch * 3) + 'px';
  }

  let lastW = 0;
  new ResizeObserver(() => {
    if (board.clientWidth === lastW) return;
    lastW = board.clientWidth;
    board.classList.add('nodur');
    layout();
    requestAnimationFrame(() => requestAnimationFrame(() => board.classList.remove('nodur')));
  }).observe(board);

  /* ---------- rules ---------- */
  const isRed = c => c.s === 1 || c.s === 2;
  const top = k => P[k][P[k].length - 1];

  function canPlace(c, k) {
    const t = top(k);
    if (k[0] === 't') {
      if (!t) return c.r === 13;
      return t.up && isRed(t) !== isRed(c) && t.r === c.r + 1;
    }
    if (k[0] === 'f') {
      if (!t) return c.r === 1;
      return t.s === c.s && t.r === c.r - 1;
    }
    return false;
  }

  function find(id) {
    for (const k of KEYS) {
      const idx = P[k].findIndex(c => c.id === id);
      if (idx >= 0) return { key: k, idx };
    }
    return null;
  }

  /* ---------- undo ---------- */
  function snapshot() {
    const piles = {};
    KEYS.forEach(k => piles[k] = P[k].map(c => [c.id, c.up]));
    return { piles, score, moves, recycles };
  }
  function pushUndo() { undoStack.push(snapshot()); }
  function undo() {
    if (!undoStack.length || won || autoRunning) return;
    const s = undoStack.pop();
    KEYS.forEach(k => {
      P[k] = s.piles[k].map(([id, up]) => { const c = cards[id]; c.up = up; return c; });
    });
    score = s.score; moves = s.moves; recycles = s.recycles;
    sfx('undo');
    layout();
    updateHud();
  }

  /* ---------- actions ---------- */
  function startTimer() {
    if (started) return;
    started = true;
    const st = loadStats(); st.played++; saveStats(st);
    timer = setInterval(() => { seconds++; updateHud(); }, 1000);
  }

  function draw() {
    if (won || autoRunning) return;
    if ((!P.stock.length && !P.waste.length) ||
        (vegas && !P.stock.length && recycles >= MAX_PASSES - 1)) {
      sfx('buzz');   // nothing left to deal
      return;
    }
    pushUndo();
    startTimer();
    if (P.stock.length) {
      for (let i = 0; i < drawCount && P.stock.length; i++) {
        const c = P.stock.pop(); c.up = true; P.waste.push(c);
      }
      sfx('draw');
    } else {
      while (P.waste.length) { const c = P.waste.pop(); c.up = false; P.stock.push(c); }
      recycles++;
      sfx('recycle');
      if (!vegas) {
        if (drawCount === 1) score -= 100;
        else if (recycles >= 3) score -= 20;
        score = Math.max(0, score);
      }
    }
    moves++;
    layout();
    updateHud();
  }

  function moveCards(from, idx, to) {
    pushUndo();
    startTimer();
    const mv = P[from].splice(idx);
    P[to].push(...mv);
    if (vegas) {
      // Vegas: $5 for each card placed on a foundation, -$5 if one is taken back
      if (to[0] === 'f' && from[0] !== 'f') score += 5;
      else if (from[0] === 'f' && to[0] !== 'f') score -= 5;
    } else if (to[0] === 'f') score += 10;
    else if (from === 'waste') score += 5;
    else if (from[0] === 'f') score -= 15;
    if (from[0] === 't') {
      const t = top(from);
      if (t && !t.up) { t.up = true; if (!vegas) score += 5; }
    }
    if (!vegas) score = Math.max(0, score);
    moves++;
    sfx(to[0] === 'f' ? 'foundation' : 'place');
    layout();
    updateHud();
    checkWin();
  }

  function autoMove(c) {
    const loc = find(c.id);
    if (!loc || !c.up) return false;
    const pile = P[loc.key];
    if (loc.key[0] !== 'f' && loc.idx === pile.length - 1) {
      for (const f of FKEYS) {
        if (canPlace(c, f)) { moveCards(loc.key, loc.idx, f); return true; }
      }
    }
    for (const t of TKEYS) {
      if (t === loc.key || !canPlace(c, t)) continue;
      if (!P[t].length && loc.key[0] === 't' && loc.idx === 0) continue;
      moveCards(loc.key, loc.idx, t);
      return true;
    }
    return false;
  }

  /* ---------- auto-complete ---------- */
  function canAuto() {
    return !won && !P.stock.length && !P.waste.length && TKEYS.every(k => P[k].every(c => c.up));
  }
  function autoComplete() {
    if (!canAuto() || autoRunning) return;
    autoRunning = true;
    updateHud();
    const step = () => {
      if (won) { autoRunning = false; return; }
      for (const k of TKEYS) {
        const c = top(k);
        if (!c) continue;
        for (const f of FKEYS) {
          if (canPlace(c, f)) {
            moveCards(k, P[k].length - 1, f);
            setTimeout(step, 100);
            return;
          }
        }
      }
      autoRunning = false;
      updateHud();
    };
    step();
  }

  /* ---------- drag & drop ---------- */
  board.addEventListener('pointerdown', e => {
    if (e.button > 0 || won || autoRunning) return;
    const el = e.target.closest('.card-el');
    if (!el) return;
    const c = cards[+el.dataset.id];
    const loc = find(c.id);
    if (!loc || loc.key === 'stock' || !c.up) return;
    if ((loc.key === 'waste' || loc.key[0] === 'f') && loc.idx !== P[loc.key].length - 1) return;
    e.preventDefault();
    const group = P[loc.key].slice(loc.idx);
    drag = {
      c, loc, group, sx: e.clientX, sy: e.clientY, moved: false,
      orig: group.map(g => {
        const ge = cardEls.get(g.id);
        return { x: parseFloat(ge.style.left), y: parseFloat(ge.style.top) };
      })
    };
  });

  window.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < 5) return;
      drag.moved = true;
      drag.group.forEach(g => cardEls.get(g.id).classList.add('dragging'));
    }
    drag.group.forEach((g, i) => {
      const ge = cardEls.get(g.id);
      ge.style.left = (drag.orig[i].x + dx) + 'px';
      ge.style.top = (drag.orig[i].y + dy) + 'px';
      ge.style.zIndex = 1000 + i;
    });
    drag.dx = dx; drag.dy = dy;
  });

  function endDrag(e, cancelled) {
    if (!drag) return;
    const d = drag;
    drag = null;
    if (d.moved) {
      d.group.forEach(g => cardEls.get(g.id).classList.remove('dragging'));
      const target = cancelled ? null : findTarget(d);
      if (target) moveCards(d.loc.key, d.loc.idx, target);
      else { if (!cancelled) sfx('snap'); layout(); }
    } else if (!cancelled) {
      const now = Date.now();
      if (lastTap.id === d.c.id && now - lastTap.t < 400) {
        lastTap = { id: -1, t: 0 };
        if (!autoMove(d.c)) sfx('error');
      } else {
        lastTap = { id: d.c.id, t: now };
      }
    }
  }
  window.addEventListener('pointerup', e => endDrag(e, false));
  window.addEventListener('pointercancel', e => endDrag(e, true));

  function findTarget(d) {
    const x = d.orig[0].x + (d.dx || 0), y = d.orig[0].y + (d.dy || 0);
    const { cw, ch } = L;
    let best = null, bestA = 0;
    for (const k of [...FKEYS, ...TKEYS]) {
      if (k === d.loc.key) continue;
      if (k[0] === 'f' && d.group.length > 1) continue;
      if (!canPlace(d.c, k)) continue;
      const z = zones[k];
      const ow = Math.min(x + cw, z.x + z.w) - Math.max(x, z.x);
      const oh = Math.min(y + ch, z.y + z.h) - Math.max(y, z.y);
      if (ow <= 0 || oh <= 0) continue;
      const a = ow * oh;
      if (a > bestA) { bestA = a; best = k; }
    }
    return bestA > cw * ch * 0.08 ? best : null;
  }

  board.addEventListener('click', e => {
    if (won || autoRunning) return;
    const el = e.target.closest('.card-el');
    if (el) {
      const loc = find(+el.dataset.id);
      if (loc && loc.key === 'stock') draw();
    } else if (e.target.closest('.slot.stock')) {
      draw();
    }
  });

  /* ---------- HUD & stats ---------- */
  function fmt(s) { return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  function updateHud() {
    $('score').textContent = vegas ? (score < 0 ? '-$' : '$') + Math.abs(score) : score;
    $('winScore').textContent = $('score').textContent;
    $('passWrap').classList.toggle('d-none', !vegas);
    $('pass').textContent = Math.min(recycles + 1, MAX_PASSES) + '/' + MAX_PASSES;
    slotEls.stock.textContent = (vegas && !P.stock.length && recycles >= MAX_PASSES - 1) ? '✕' : '↻';
    $('moves').textContent = moves;
    $('time').textContent = fmt(seconds);
    $('btnUndo').disabled = !undoStack.length || won || autoRunning;
    $('btnAuto').classList.toggle('d-none', !(canAuto() && !autoRunning));
    document.querySelectorAll('[data-draw]').forEach(b =>
      b.classList.toggle('active', b.dataset.draw === mode));
  }
  const loadStats = () => JSON.parse(localStorage.getItem('sol.stats') || '{"played":0,"won":0,"best":0,"fastest":0}');
  const saveStats = s => localStorage.setItem('sol.stats', JSON.stringify(s));

  /* ---------- win ---------- */
  function checkWin() {
    if (FKEYS.reduce((n, k) => n + P[k].length, 0) !== 52) return;
    won = true;
    clearInterval(timer);
    const bonus = !vegas && seconds > 30 ? Math.floor(700000 / seconds) : 0;
    score += bonus;
    const st = loadStats();
    st.won++;
    st.best = Math.max(st.best, score);
    st.fastest = st.fastest ? Math.min(st.fastest, seconds) : seconds;
    saveStats(st);
    updateHud();
    $('winScore').textContent = vegas ? '$' + score : score;
    $('winBonus').textContent = '+' + bonus;
    $('winMoves').textContent = moves;
    $('winTime').textContent = fmt(seconds);
    $('winBest').textContent = `Best score: ${st.best} · Fastest win: ${fmt(st.fastest)}`;
    celebrate();
    setTimeout(() => sfx('win'), 300);
    setTimeout(() => { if (won) bootstrap.Modal.getOrCreateInstance($('winModal')).show(); }, 2500);
  }

  let raf = 0, fxOn = false;
  function celebrate() {
    fx.width = innerWidth; fx.height = innerHeight;
    fx.style.display = 'block';
    fxOn = true;
    const ctx = fx.getContext('2d');
    const br = board.getBoundingClientRect();
    const queue = [];
    for (let r = 12; r >= 0; r--) {
      FKEYS.forEach(k => {
        const c = P[k][r];
        if (c) queue.push({ c, x: br.left + zones[k].x, y: br.top + zones[k].y });
      });
    }
    const { cw, ch } = L;
    let active = [], t = 0;
    const frame = () => {
      if (!fxOn) return;
      t++;
      if (queue.length && t % 9 === 0) {
        const q = queue.shift();
        cardEls.get(q.c.id).style.visibility = 'hidden';
        const dir = Math.random() < 0.5 ? -1 : 1;
        active.push({ c: q.c, x: q.x, y: q.y, vx: dir * (2 + Math.random() * 5), vy: -Math.random() * 8 });
      }
      active.forEach(p => {
        p.vy += 0.5; p.x += p.vx; p.y += p.vy;
        if (p.y + ch > fx.height) { p.y = fx.height - ch; p.vy = -p.vy * 0.8; }
        drawCardCanvas(ctx, p.c, p.x, p.y, cw, ch);
      });
      active = active.filter(p => p.x > -cw && p.x < fx.width);
      if (!queue.length && !active.length) return;
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  }
  function stopCelebration() {
    fxOn = false;
    cancelAnimationFrame(raf);
    fx.style.display = 'none';
  }
  function drawCardCanvas(ctx, c, x, y, w, h) {
    ctx.save();
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#888';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, w * 0.08);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = isRed(c) ? '#d32f2f' : '#1b1b1b';
    ctx.font = `bold ${w * 0.24}px Georgia, serif`;
    ctx.textAlign = 'left';
    ctx.fillText(LABELS[c.r] + SUITS[c.s], x + w * 0.07, y + w * 0.26);
    ctx.font = `${w * 0.62}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(SUITS[c.s], x + w / 2, y + h / 2);
    ctx.restore();
  }
  fx.addEventListener('click', stopCelebration);

  /* ---------- UI wiring ---------- */
  function confirmNew(msg = 'Abandon the current game and start a new one?') {
    const vegasOut = vegas && !P.stock.length && recycles >= MAX_PASSES - 1;  // no more draws left
    return won || moves === 0 || vegasOut || confirm(msg);
  }
  $('btnMenu').addEventListener('click', e => {
    if (!confirmNew('Leave the game and return to the main menu? Your current game will be lost.')) e.preventDefault();
  });
  $('btnNew').addEventListener('click', () => { if (confirmNew()) newGame(); });
  $('btnAgain').addEventListener('click', newGame);
  $('btnUndo').addEventListener('click', undo);
  const soundBtn = $('btnSound');
  const showSound = () => {
    soundBtn.textContent = muted ? '🔇' : '🔊';
    soundBtn.title = muted ? 'Sound off' : 'Sound on';
    soundBtn.setAttribute('aria-label', soundBtn.title);
  };
  soundBtn.addEventListener('click', () => {
    muted = !muted;
    localStorage.setItem('sol.muted', muted ? '1' : '0');
    showSound();
    sfx('place');
  });
  showSound();
  $('btnAuto').addEventListener('click', autoComplete);
  document.querySelectorAll('[data-draw]').forEach(b => b.addEventListener('click', () => {
    const m = b.dataset.draw;
    if (m === mode || !confirmNew()) return;
    mode = m;
    applyMode();
    localStorage.setItem('sol.mode', m);
    newGame();
  }));
  $('btnStats').addEventListener('click', renderStats);
  function renderStats() {
    const s = loadStats();
    $('statsBody').innerHTML =
      `<table class="table table-sm mb-0"><tbody>` +
      `<tr><td>Games played</td><td class="text-end">${s.played}</td></tr>` +
      `<tr><td>Games won</td><td class="text-end">${s.won}</td></tr>` +
      `<tr><td>Win rate</td><td class="text-end">${s.played ? Math.round(100 * s.won / s.played) : 0}%</td></tr>` +
      `<tr><td>Best score</td><td class="text-end">${s.best}</td></tr>` +
      `<tr><td>Fastest win</td><td class="text-end">${s.fastest ? fmt(s.fastest) : '–'}</td></tr>` +
      `</tbody></table>`;
  }
  $('btnResetStats').addEventListener('click', () => {
    if (confirm('Reset all statistics?')) {
      saveStats({ played: 0, won: 0, best: 0, fastest: 0 });
      renderStats();
    }
  });
  // no browser context menu (also stops the long-press menu on touch devices)
  window.addEventListener('contextmenu', e => e.preventDefault());
  window.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); }
  });

  init();
})();
