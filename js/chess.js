(() => {
  'use strict';

  const E = ChessEngine;
  const $ = id => document.getElementById(id);
  const boardEl = $('board');

  const LEVEL_NAMES = ['', 'Tenderfoot', 'Greenhorn', 'Ranch Hand', 'Drifter', 'Cowpoke',
    'Trail Boss', 'Deputy', 'Marshal', 'Outlaw', 'Legendary Gunslinger'];
  const GUIDE = [
    [E.K, 'Cowboy', 'King', 'Move one square any direction. Protect him at all costs!'],
    [E.Q, 'Saloon Madam', 'Queen', 'Moves any distance in any direction.'],
    [E.R, "Sheriff's Jail", 'Rook', 'Moves any distance in straight lines.'],
    [E.B, 'Preacher', 'Bishop', 'Moves any distance diagonally.'],
    [E.N, 'Mounted Deputy', 'Knight', 'Jumps in an L shape, over other pieces.'],
    [E.P, 'Deputy', 'Pawn', 'Steps forward, captures diagonally, and promotes at the far end.']
  ];

  /* Piece art: looks for images/white-king.png, images/black-queen.png, etc.
     If an image is missing, the built-in SVG drawing is used for that piece. */
  const USE_IMAGES = true;
  const IMG_DIR = 'images/';
  const IMG_EXT = '.png';
  const PIECE_FILE = { [E.K]: 'king', [E.Q]: 'queen', [E.R]: 'rook', [E.B]: 'bishop', [E.N]: 'knight', [E.P]: 'pawn' };

  const svgPiece = (type, color) =>
    `<svg class="piece ${color > 0 ? 'w' : 'b'}${type === E.P ? ' pawn' : ''}" viewBox="0 0 100 100"><use href="#${E.LET[type]}"/></svg>`;

  window.__pieceFallback = img => {
    img.onerror = null;
    img.outerHTML = svgPiece(+img.dataset.t, +img.dataset.c);
  };

  const pieceSvg = (type, color) => !USE_IMAGES ? svgPiece(type, color) :
    `<img class="piece-img${type === E.P ? ' pawn' : ''}" draggable="false" alt="" data-t="${type}" data-c="${color > 0 ? 1 : -1}" ` +
    `src="${IMG_DIR}${color > 0 ? 'white' : 'black'}-${PIECE_FILE[type]}${IMG_EXT}" onerror="__pieceFallback(this)">`;

  /* ---------- state ---------- */
  let g = new E.Game();
  let player = 1;                 // 1 = white (the Law), -1 = black (the Outlaws)
  let level = +localStorage.getItem('chess.level') || 3;
  let hist = [];                  // SAN strings
  let keys = [];                  // position keys for repetition
  let legal = [];
  let selected = null;
  let last = null;
  let hintSq = [];
  let thinking = false, over = false;
  let aiToken = 0;
  let drag = null;
  let promoPending = null;
  let droppedSq = -1;
  let resultInfo = null;

  /* ---------- sound (Web Audio, no files) ---------- */
  let actx = null, noiseBuf = null, userActive = false;
  let muted = localStorage.getItem('chess.muted') === '1';
  window.addEventListener('pointerdown', () => { userActive = true; }, true);
  window.addEventListener('keydown', () => { userActive = true; }, true);
  function audio() {
    if (!actx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      actx = new AC();
      noiseBuf = actx.createBuffer(1, actx.sampleRate * 0.3, actx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (actx.state === 'suspended') actx.resume();
    return actx;
  }
  function noise(t, dur, freq, q, gain) {
    const s = actx.createBufferSource(); s.buffer = noiseBuf;
    const f = actx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    const v = actx.createGain(); v.gain.setValueAtTime(gain, t); v.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(v); v.connect(actx.destination); s.start(t); s.stop(t + dur + 0.02);
  }
  function tone(t, dur, freq, type, gain, endFreq) {
    const o = actx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    const v = actx.createGain(); v.gain.setValueAtTime(gain, t); v.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(v); v.connect(actx.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  const SFX = {
    move(t) { noise(t, 0.05, 900, 1, 0.3); tone(t, 0.05, 200, 'sine', 0.18, 110); },
    capture(t) { noise(t, 0.09, 700, 0.8, 0.45); tone(t, 0.1, 150, 'sine', 0.3, 70); },
    castle(t) { SFX.move(t); SFX.move(t + 0.12); },
    check(t) { tone(t, 0.12, 660, 'square', 0.07); tone(t + 0.14, 0.16, 520, 'square', 0.07); },
    win(t) { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(t + i * 0.13, 0.45, f, 'triangle', 0.2)); },
    lose(t) { [392, 329.6, 261.6, 196].forEach((f, i) => tone(t + i * 0.2, 0.5, f, 'triangle', 0.2)); },
    draw(t) { tone(t, 0.3, 440, 'triangle', 0.15); tone(t + 0.25, 0.4, 440, 'triangle', 0.15); },
    error(t) { tone(t, 0.15, 110, 'sawtooth', 0.12); }
  };
  function sfx(name) {
    if (muted || !userActive) return;
    const a = audio();
    if (a) SFX[name](a.currentTime);
  }

  /* ---------- board ---------- */
  function buildBoard() {
    boardEl.innerHTML = '';
    const flip = player === -1;
    for (let i = 0; i < 64; i++) {
      const s = flip ? 63 - i : i;
      const d = document.createElement('div');
      d.className = 'sq ' + (((s >> 3) + (s & 7)) % 2 ? 'dark' : 'light');
      d.dataset.sq = s;
      let h = '<span class="pc"></span>';
      if ((i & 7) === 0) h += `<i class="cr">${8 - (s >> 3)}</i>`;
      if ((i >> 3) === 7) h += `<i class="cf">${E.FILES[s & 7]}</i>`;
      d.innerHTML = h;
      boardEl.appendChild(d);
    }
  }

  function render() {
    const targets = new Map();
    if (selected !== null) legal.filter(m => m.f === selected).forEach(m => targets.set(m.t, true));
    const movable = new Set();
    if (!thinking && !over && g.turn === player) legal.forEach(m => movable.add(m.f));
    const checkSq = g.inCheck(g.turn) ? g.kp[g.turn === 1 ? 0 : 1] : -1;

    boardEl.querySelectorAll('.sq').forEach(el => {
      const s = +el.dataset.sq, pc = g.b[s];
      const pcEl = el.firstChild;
      const html = pc ? pieceSvg(Math.abs(pc), pc) : '';
      if (pcEl.dataset.h !== html) { pcEl.innerHTML = html; pcEl.dataset.h = html; }
      el.classList.toggle('movable', movable.has(s));
      el.classList.toggle('mine-turn', true);
      el.classList.toggle('sel', s === selected);
      el.classList.toggle('last', !!last && (s === last.f || s === last.t));
      el.classList.toggle('hint', hintSq.includes(s));
      el.classList.toggle('check', s === checkSq);
      el.classList.toggle('target', targets.has(s));
      el.classList.toggle('has-piece', !!pc);
      el.classList.toggle('drop', s === droppedSq);
    });
    droppedSq = -1;

    renderMoves();
    renderCaptured();
    renderStatus();
    $('btnUndo').disabled = thinking || !hist.length || (player === -1 && hist.length < 2) || false;
    $('btnHint').disabled = thinking || over || g.turn !== player;
  }

  function renderMoves() {
    let h = '';
    for (let i = 0; i < hist.length; i += 2) {
      h += `<span class="n">${i / 2 + 1}.</span><span class="${i === hist.length - 1 ? 'cur' : ''}">${hist[i]}</span>` +
           `<span class="${i + 1 === hist.length - 1 ? 'cur' : ''}">${hist[i + 1] || ''}</span>`;
    }
    const el = $('moves');
    el.innerHTML = h;
    el.scrollTop = el.scrollHeight;
  }

  function renderCaptured() {
    const mine = [], theirs = [];
    for (const u of g.stack) {
      if (!u.m.c) continue;
      (u.m.p > 0 ? 1 : -1) === player ? mine.push(u.m.c) : theirs.push(u.m.c);
    }
    const order = (a, b) => Math.abs(b) - Math.abs(a);
    $('capByYou').innerHTML = mine.sort(order).map(c => pieceSvg(Math.abs(c), c)).join('');
    $('capByAi').innerHTML = theirs.sort(order).map(c => pieceSvg(Math.abs(c), c)).join('');
  }

  function renderStatus() {
    let t;
    if (over && resultInfo) t = resultInfo.status;
    else if (thinking) t = `The ${player === 1 ? 'Outlaws are' : 'Law is'} sizing you up&hellip;`;
    else t = 'Your move, partner.' + (g.inCheck(g.turn) ? ' <b>Your Cowboy is in check!</b>' : '');
    $('status').innerHTML = t;
  }

  /* ---------- moving ---------- */
  function gameResult() {
    if (!legal.length) {
      if (g.inCheck(g.turn)) {
        const youWin = -g.turn === player;
        return youWin
          ? { kind: 'win', title: 'You win, partner!', text: 'Checkmate! You cornered the enemy Cowboy.', status: 'Checkmate &mdash; you win!' }
          : { kind: 'lose', title: 'Run out of town!', text: 'Checkmate. Your Cowboy has been cornered.', status: 'Checkmate &mdash; you lose.' };
      }
      return { kind: 'draw', title: 'A standoff', text: 'Stalemate &mdash; no legal moves, so it is a draw.', status: 'Stalemate &mdash; draw.' };
    }
    if (g.half >= 100) return { kind: 'draw', title: 'A standoff', text: 'Fifty moves without a capture or pawn move &mdash; draw.', status: 'Draw (fifty-move rule).' };
    const k = keys[keys.length - 1];
    if (keys.filter(x => x === k).length >= 3) return { kind: 'draw', title: 'A standoff', text: 'The same position three times &mdash; draw.', status: 'Draw (repetition).' };
    if (g.insufficientMaterial()) return { kind: 'draw', title: 'A standoff', text: 'Neither side has enough pieces to win &mdash; draw.', status: 'Draw (insufficient material).' };
    return null;
  }

  function doMove(m) {
    const san = g.san(m, legal);
    g.make(m);
    hist.push(san);
    keys.push(g.key());
    last = { f: m.f, t: m.t };
    droppedSq = m.t;
    selected = null;
    hintSq = [];
    legal = g.legalMoves();
    const res = gameResult();
    const chk = g.inCheck(g.turn);

    if (res) {
      over = true; resultInfo = res;
      sfx(res.kind);
    } else if (chk) sfx('check');
    else if (m.c) sfx('capture');
    else if (m.fl & 6) sfx('castle');
    else sfx('move');

    render();
    if (res) setTimeout(() => showOver(res), 700);
    else if (g.turn !== player) aiMove();
  }

  function aiMove() {
    thinking = true;
    const tok = ++aiToken;
    render();
    const delay = 1000 + Math.random() * 2000;   // computer waits 1-3 seconds
    const t0 = performance.now();
    setTimeout(() => {
      if (tok !== aiToken) return;
      const m = E.bestMove(g, level);
      const wait = Math.max(0, delay - (performance.now() - t0));
      setTimeout(() => {
        if (tok !== aiToken) return;
        thinking = false;
        if (m) doMove(m); else render();
      }, wait);
    }, 80);
  }

  function showOver(res) {
    $('overTitle').textContent = res.title;
    $('overText').innerHTML = res.text;
    bootstrap.Modal.getOrCreateInstance($('overModal')).show();
  }

  function attempt(from, to) {
    const ms = legal.filter(m => m.f === from && m.t === to);
    if (!ms.length) return false;
    if (ms.length === 1) { doMove(ms[0]); return true; }
    // pawn promotion: let the player choose
    promoPending = ms;
    const wrap = $('promoChoices');
    wrap.innerHTML = '';
    for (const t of [E.Q, E.R, E.B, E.N]) {
      const b = document.createElement('button');
      b.className = 'promo-btn';
      b.innerHTML = pieceSvg(t, player);
      b.addEventListener('click', () => {
        bootstrap.Modal.getInstance($('promoModal')).hide();
        const m = promoPending.find(x => x.pr === t);
        promoPending = null;
        doMove(m);
      });
      wrap.appendChild(b);
    }
    bootstrap.Modal.getOrCreateInstance($('promoModal')).show();
    return true;
  }

  /* ---------- input: click-to-move and drag ---------- */
  const canPlay = () => !thinking && !over && g.turn === player && !promoPending;
  const sqFromEvent = e => {
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const sq = el && el.closest('.sq');
    return sq && boardEl.contains(sq) ? +sq.dataset.sq : null;
  };

  boardEl.addEventListener('pointerdown', e => {
    if (e.button > 0 || !canPlay()) return;
    const sqEl = e.target.closest('.sq');
    if (!sqEl) return;
    const s = +sqEl.dataset.sq, pc = g.b[s];
    if (selected !== null && selected !== s && legal.some(m => m.f === selected && m.t === s)) {
      attempt(selected, s);
      return;
    }
    if (pc && (pc > 0 ? 1 : -1) === player && legal.some(m => m.f === s)) {
      selected = s;
      hintSq = [];
      drag = { from: s, sx: e.clientX, sy: e.clientY, ghost: null, el: sqEl };
      e.preventDefault();
      render();
    } else {
      selected = null;
      render();
    }
  });

  window.addEventListener('pointermove', e => {
    if (!drag) return;
    if (!drag.ghost) {
      if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 6) return;
      const rect = drag.el.getBoundingClientRect();
      const gh = document.createElement('div');
      gh.className = 'drag-ghost';
      gh.style.width = rect.width + 'px';
      gh.style.height = rect.height + 'px';
      gh.innerHTML = drag.el.querySelector('.pc').innerHTML;
      document.body.appendChild(gh);
      drag.ghost = gh;
      drag.el.classList.add('dragging');
    }
    drag.ghost.style.left = e.clientX + 'px';
    drag.ghost.style.top = e.clientY + 'px';
  });

  function endDrag(e, cancel) {
    if (!drag) return;
    const d = drag;
    drag = null;
    if (!d.ghost) return;
    d.ghost.remove();
    d.el.classList.remove('dragging');
    if (cancel) return;
    const to = sqFromEvent(e);
    if (to !== null && to !== d.from) {
      if (!attempt(d.from, to)) sfx('error');
    }
  }
  window.addEventListener('pointerup', e => endDrag(e, false));
  window.addEventListener('pointercancel', e => endDrag(e, true));
  window.addEventListener('contextmenu', e => e.preventDefault());

  /* ---------- game control ---------- */
  const inProgress = () => hist.length > 0 && !over;

  function newGame() {
    aiToken++;
    thinking = false; over = false; resultInfo = null;
    selected = null; last = null; hintSq = []; promoPending = null;
    g = new E.Game();
    hist = [];
    keys = [g.key()];
    legal = g.legalMoves();
    buildBoard();
    render();
    if (g.turn !== player) aiMove();
  }

  function undo() {
    if (thinking || !hist.length || (player === -1 && hist.length < 2)) return;
    do { g.unmake(); hist.pop(); keys.pop(); } while (hist.length && g.turn !== player);
    over = false; resultInfo = null; selected = null; hintSq = [];
    const st = g.stack[g.stack.length - 1];
    last = st ? { f: st.m.f, t: st.m.t } : null;
    legal = g.legalMoves();
    sfx('move');
    render();
  }

  function hint() {
    if (!canPlay()) return;
    const hb = $('btnHint');
    hb.disabled = true;
    setTimeout(() => {
      const m = E.bestMove(g, { depth: 4, noise: 0, random: 0, q: true, time: 1500 });
      if (m) { hintSq = [m.f, m.t]; selected = null; }
      render();
    }, 30);
  }

  /* ---------- UI wiring ---------- */
  function setLevel(v, save) {
    level = v;
    $('level').value = v;
    $('levelLabel').textContent = `${v} – ${LEVEL_NAMES[v]}`;
    if (save) localStorage.setItem('chess.level', v);
  }
  $('level').addEventListener('input', e => setLevel(+e.target.value, true));

  $('colorSel').addEventListener('change', e => {
    const want = e.target.value === 'w' ? 1 : -1;
    if (want === player) return;
    if (inProgress() && !confirm('Switch sides and start a new game? Your current game will be lost.')) {
      e.target.value = player === 1 ? 'w' : 'b';
      return;
    }
    player = want;
    localStorage.setItem('chess.color', e.target.value);
    newGame();
  });

  $('btnNew').addEventListener('click', () => {
    if (inProgress() && !confirm('Abandon the current game and start a new one?')) return;
    newGame();
  });
  $('btnAgain').addEventListener('click', newGame);
  $('btnUndo').addEventListener('click', undo);
  $('btnHint').addEventListener('click', hint);
  $('btnMenu').addEventListener('click', e => {
    if (inProgress() && !confirm('Leave the game and return to the main menu? Your current game will be lost.')) e.preventDefault();
  });

  const soundBtn = $('btnSound');
  const showSound = () => {
    soundBtn.textContent = muted ? '🔇' : '🔊';
    soundBtn.title = muted ? 'Sound off' : 'Sound on';
  };
  soundBtn.addEventListener('click', () => {
    muted = !muted;
    localStorage.setItem('chess.muted', muted ? '1' : '0');
    showSound();
    sfx('move');
  });
  showSound();

  window.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); }
  });

  $('guideBody').innerHTML = GUIDE.map(([t, name, std, desc]) =>
    `<div class="guide-row"><div class="gi">${pieceSvg(t, 1)}</div><div class="gt"><b>${name}</b> <small>(${std})</small><br><small>${desc}</small></div></div>`
  ).join('');

  /* ---------- start ---------- */
  if (!(level >= 1 && level <= 10)) level = 3;
  setLevel(level, false);
  if (localStorage.getItem('chess.color') === 'b') { player = -1; $('colorSel').value = 'b'; }
  newGame();
})();
