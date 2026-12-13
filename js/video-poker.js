/* Mudroom Saloon Video Poker - Jacks or Better (9/6 pay table) */
const PokerLogic = (() => {
  // Card: { r: 2..14 (14 = Ace), s: 0..3 (spade, heart, diamond, club) }
  const PAYS = [
    { key: 'royal',    name: 'Royal Flush',     pay: [250, 500, 750, 1000, 4000] },
    { key: 'sflush',   name: 'Straight Flush',  pay: [50, 100, 150, 200, 250] },
    { key: 'quads',    name: 'Four of a Kind',  pay: [25, 50, 75, 100, 125] },
    { key: 'full',     name: 'Full House',      pay: [9, 18, 27, 36, 45] },
    { key: 'flush',    name: 'Flush',           pay: [6, 12, 18, 24, 30] },
    { key: 'straight', name: 'Straight',        pay: [4, 8, 12, 16, 20] },
    { key: 'trips',    name: 'Three of a Kind', pay: [3, 6, 9, 12, 15] },
    { key: 'twopair',  name: 'Two Pair',        pay: [2, 4, 6, 8, 10] },
    { key: 'jacks',    name: 'Jacks or Better', pay: [1, 2, 3, 4, 5] }
  ];

  function evaluate(hand) {
    const ranks = hand.map(c => c.r).sort((a, b) => a - b);
    const flush = hand.every(c => c.s === hand[0].s);
    const counts = {};
    for (const r of ranks) counts[r] = (counts[r] || 0) + 1;
    const groups = Object.values(counts).sort((a, b) => b - a);
    const distinct = Object.keys(counts).length === 5;
    const wheel = distinct && ranks.join() === '2,3,4,5,14';
    const straight = distinct && (ranks[4] - ranks[0] === 4 || wheel);

    if (straight && flush) return ranks[0] === 10 ? 'royal' : 'sflush';
    if (groups[0] === 4) return 'quads';
    if (groups[0] === 3 && groups[1] === 2) return 'full';
    if (flush) return 'flush';
    if (straight) return 'straight';
    if (groups[0] === 3) return 'trips';
    if (groups[0] === 2 && groups[1] === 2) return 'twopair';
    if (groups[0] === 2) {
      const pairRank = +Object.keys(counts).find(r => counts[r] === 2);
      if (pairRank >= 11) return 'jacks';
    }
    return null;
  }

  const payFor = (key, bet) => {
    const row = PAYS.find(p => p.key === key);
    return row ? row.pay[bet - 1] : 0;
  };

  function newDeck() {
    const d = [];
    for (let s = 0; s < 4; s++) for (let r = 2; r <= 14; r++) d.push({ r, s });
    for (let i = d.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [d[i], d[j]] = [d[j], d[i]];
    }
    return d;
  }

  return { PAYS, evaluate, payFor, newDeck };
})();
if (typeof module !== 'undefined') module.exports = PokerLogic;

/* ------------------------------ UI ------------------------------ */
if (typeof document !== 'undefined') (() => {
  'use strict';
  const L = PokerLogic;
  const $ = id => document.getElementById(id);
  const SUITS = ['♠', '♥', '♦', '♣'];
  const RED = [false, true, true, false];
  const RANK = r => r <= 10 ? String(r) : { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' }[r];
  const START_CREDITS = 100;

  let credits = +localStorage.getItem('vp.credits');
  if (!localStorage.getItem('vp.credits') || credits < 0) credits = START_CREDITS;
  let bet = Math.min(5, Math.max(1, +localStorage.getItem('vp.bet') || 1));
  let lastWin = 0;
  let deck = [], hand = [], held = [false, false, false, false, false];
  let phase = 'bet';      // 'bet' | 'hold' | 'busy'
  let muted = localStorage.getItem('vp.muted') === '1';
  let tallying = false, tallyTimer = null, finishTally = null;

  /* ---------- sound ---------- */
  let ac = null;
  const audio = () => {
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  };
  const tone = (freq, dur, type = 'sine', vol = 0.12, delay = 0, slide = 0) => {
    if (muted) return;
    const a = audio(); if (!a) return;
    const t = a.currentTime + delay;
    const o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(a.destination);
    o.start(t); o.stop(t + dur + 0.02);
  };
  const SFX = {
    tick: () => tone(1500, 0.04, 'square', 0.05),
    hold: () => tone(620, 0.07, 'triangle', 0.1),
    coin: () => { tone(1320, 0.08, 'square', 0.06); tone(1760, 0.16, 'square', 0.06, 0.07); },
    win: n => { for (let i = 0; i < n; i++) tone(523 * Math.pow(1.26, i), 0.16, 'triangle', 0.12, i * 0.1); },
    lose: () => tone(160, 0.25, 'sawtooth', 0.07, 0, 90),
    buzz: () => tone(130, 0.18, 'sawtooth', 0.1)
  };

  /* Victory tune (about 10 seconds): honky-tonk piano style melody with an oom-pah bass. */
  let songGain = null, songTimer = null;
  function stopSong() {
    clearTimeout(songTimer);
    if (songGain && ac) {
      try { songGain.gain.cancelScheduledValues(ac.currentTime); songGain.gain.setTargetAtTime(0, ac.currentTime, 0.04); } catch (e) {}
    }
    songGain = null;
  }
  function playSong() {
    if (muted) return;
    const a = audio(); if (!a) return;
    stopSong();
    const spb = 60 / 144;                     // seconds per beat
    const hz = m => 440 * Math.pow(2, (m - 69) / 12);
    const out = a.createGain();
    out.gain.value = 1; out.connect(a.destination);
    songGain = out;
    const t0 = a.currentTime + 0.05;
    const note = (m, start, dur, type, vol) => {
      const o = a.createOscillator(), g = a.createGain();
      o.type = type; o.frequency.value = hz(m);
      const t = t0 + start * spb, e = t + dur * spb;
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, e);
      o.connect(g); g.connect(out); o.start(t); o.stop(e + 0.02);
    };
    const melody = [
      [72,.5],[76,.5],[79,1],[76,.5],[72,.5],[67,1],
      [69,.5],[72,.5],[77,1],[72,.5],[69,.5],[65,1],
      [67,.5],[71,.5],[74,1],[77,.5],[74,.5],[71,1],
      [72,.5],[76,.5],[79,.5],[84,.5],[79,1],[76,1],
      [77,.5],[76,.5],[74,.5],[72,.5],[71,1],[67,1],
      [72,1],[76,.5],[79,.5],[84,2]
    ];
    let b = 0;
    for (const [m, d] of melody) {
      note(m, b, d * 0.9, 'square', 0.06);
      note(m + 12, b, d * 0.6, 'triangle', 0.03);
      b += d;
    }
    const bars = [[48, [60,64,67]], [41, [60,65,69]], [43, [59,62,67]], [48, [60,64,67]], [43, [59,62,67]], [48, [60,64,67]]];
    bars.forEach(([root, chord], i) => {
      const s = i * 4;
      if (i < 5) {
        note(root, s, .8, 'triangle', .14);
        chord.forEach(m => note(m, s + 1, .4, 'square', .025));
        note(root + 7, s + 2, .8, 'triangle', .12);
        chord.forEach(m => note(m, s + 3, .4, 'square', .025));
      } else {
        note(root, s, 2.5, 'triangle', .16);
        chord.forEach(m => note(m, s, 2.5, 'square', .03));
      }
    });
    songTimer = setTimeout(() => { songGain = null; }, 10500);
  }

  /* Cash sound per chip: sounds/cha-ching.wav if it exists, otherwise the built-in coin sound. */
  let chaching = null;
  {
    const a = new Audio();
    a.preload = 'auto';
    a.addEventListener('canplaythrough', () => { chaching = a; }, { once: true });
    a.addEventListener('error', () => { chaching = null; }, { once: true });
    a.src = 'sounds/cha-ching.wav';
  }
  function playCash() {
    if (muted) return;
    if (chaching) {
      const c = chaching.cloneNode();
      c.volume = 0.7;
      c.play().catch(() => SFX.coin());
    } else SFX.coin();
  }

  /* ---------- card DOM ---------- */
  const handEl = $('hand');
  const BACK = '<svg viewBox="0 0 100 140" preserveAspectRatio="xMidYMid slice"><rect width="100" height="140" fill="#7a1f1f"/>' +
    '<rect x="7" y="7" width="86" height="126" rx="6" fill="none" stroke="#e0b84c" stroke-width="2.5"/>' +
    '<path d="M50 38l8 20 21 1-16 13 6 21-19-12-19 12 6-21-16-13 21-1z" fill="#e0b84c" opacity=".9"/>' +
    '<text x="50" y="108" text-anchor="middle" font-family="Rye,serif" font-size="11" fill="#e0b84c">MUDROOM</text>' +
    '<text x="50" y="122" text-anchor="middle" font-family="Rye,serif" font-size="11" fill="#e0b84c">SALOON</text></svg>';

  function faceHTML(c) {
    const col = RED[c.s] ? 'red' : 'blk';
    return `<div class="corner tl ${col}"><b>${RANK(c.r)}</b><i>${SUITS[c.s]}</i></div>` +
           `<div class="pip ${col}">${SUITS[c.s]}</div>` +
           `<div class="corner br ${col}"><b>${RANK(c.r)}</b><i>${SUITS[c.s]}</i></div>`;
  }

  for (let i = 0; i < 5; i++) {
    const slot = document.createElement('div');
    slot.className = 'slot';
    slot.innerHTML = '<div class="held-tag">HELD</div><div class="card down" tabindex="0" role="button">' +
      '<div class="face"></div><div class="back">' + BACK + '</div></div>';
    slot.addEventListener('click', () => toggleHold(i));
    handEl.appendChild(slot);
  }
  const slots = [...handEl.children];
  const cardEl = i => slots[i].querySelector('.card');
  const setFace = (i, c) => { cardEl(i).querySelector('.face').innerHTML = c ? faceHTML(c) : ''; };

  /* ---------- pay table ---------- */
  const tbody = $('payBody');
  tbody.innerHTML = L.PAYS.map(p =>
    `<tr data-key="${p.key}"><td class="nm">${p.name}</td>` +
    p.pay.map((v, i) => `<td data-b="${i + 1}">${v}</td>`).join('') + '</tr>').join('');

  function renderPayTable(winKey) {
    tbody.querySelectorAll('td[data-b]').forEach(td => td.classList.toggle('cur', +td.dataset.b === bet));
    tbody.querySelectorAll('tr').forEach(tr => tr.classList.toggle('win', tr.dataset.key === winKey));
  }

  /* ---------- state rendering ---------- */
  function render(winKey) {
    $('credits').textContent = credits;
    $('bet').textContent = bet;
    $('win').textContent = lastWin;
    renderPayTable(winKey);
    slots.forEach((s, i) => s.classList.toggle('held', phase === 'hold' && held[i]));
    $('btnDeal').textContent = phase === 'hold' ? 'DRAW' : 'DEAL';
    const broke = phase === 'bet' && credits < 1;   // out of chips: the only way forward is to leave
    $('btnDeal').disabled = (phase === 'busy' && !tallying) || broke;
    $('btnBetOne').disabled = phase !== 'bet' || broke;
    $('btnBetMax').disabled = phase !== 'bet' || broke;
    $('btnReset').disabled = broke;
    localStorage.setItem('vp.credits', credits);
    localStorage.setItem('vp.bet', bet);
  }

  function message(txt, cls = '') {
    const m = $('msg');
    m.textContent = txt;
    m.className = 'msg ' + cls;
  }

  /* ---------- game flow ---------- */
  function toggleHold(i) {
    if (phase !== 'hold') return;
    held[i] = !held[i];
    SFX.hold();
    render();
  }

  function deal() {
    if (credits < 1) { SFX.buzz(); message('You\'re out of chips. Leave the table and come back to try again.', 'bad'); return; }
    if (bet > credits) bet = credits;
    stopSong();
    credits -= bet;
    lastWin = 0;
    deck = L.newDeck();
    hand = deck.splice(0, 5);
    held = [false, false, false, false, false];
    phase = 'busy';
    message('Dealing...');
    render();
    slots.forEach((s, i) => cardEl(i).classList.add('down'));
    hand.forEach((c, i) => setTimeout(() => {
      setFace(i, c);
      cardEl(i).classList.remove('down');
      SFX.tick();
      if (i === 4) {
        phase = 'hold';
        const k = L.evaluate(hand);
        message(k ? 'Pat hand! ' + L.PAYS.find(p => p.key === k).name + ' - hold or draw.' : 'Pick the cards to HOLD, then DRAW.');
        render(k);
      }
    }, 120 + i * 140));
  }

  function draw() {
    phase = 'busy';
    render();
    let delay = 0;
    hand.forEach((c, i) => {
      if (held[i]) return;
      hand[i] = deck.shift();
      cardEl(i).classList.add('down');
      setTimeout(() => { setFace(i, hand[i]); cardEl(i).classList.remove('down'); SFX.tick(); }, 280 + delay);
      delay += 140;
    });
    setTimeout(finish, 420 + delay);
  }

  function finish() {
    const key = L.evaluate(hand);
    const won = key ? L.payFor(key, bet) : 0;
    if (!key) {
      lastWin = 0;
      phase = 'bet';
      message('No win. Try your luck again, partner.');
      SFX.lose();
      afterHand(null);
      return;
    }
    const name = L.PAYS.find(p => p.key === key).name;
    message(name + '! You win ' + won + (won === 1 ? ' chip' : ' chips') + '.', 'good');
    if (key === 'royal' || key === 'sflush' || key === 'quads') $('machine').classList.add('jackpot');
    setTimeout(() => $('machine').classList.remove('jackpot'), 2500);
    tally(won, key);
  }

  /* Count the winnings into the bank one chip at a time, with a cash sound per chip.
     Big wins add several chips per step so the count stays under a few seconds. */
  function tally(won, key) {
    phase = 'busy';
    tallying = true;
    lastWin = 0;
    const step = Math.max(1, Math.ceil(won / 24));
    const every = won <= 24 ? 170 : 110;
    finishTally = () => {
      clearInterval(tallyTimer);
      tallying = false;
      credits += won - lastWin;
      lastWin = won;
      phase = 'bet';
      finishTally = null;
      if (['royal', 'sflush', 'quads', 'full'].includes(key)) playSong();   // full house or better
      afterHand(key);
    };
    tallyTimer = setInterval(() => {
      const add = Math.min(step, won - lastWin);
      lastWin += add;
      credits += add;
      playCash();
      render(key);
      if (lastWin >= won) finishTally();
    }, every);
  }

  function afterHand(key) {
    if (credits < 1) {
      message('You\'re out of chips. Leave the table and come back to try again.', 'bad');
    }
    render(key);
  }

  function onDeal() {
    audio();
    if (phase === 'bet') deal();
    else if (phase === 'hold') draw();
    else if (tallying && finishTally) finishTally();   // skip the count-up
  }

  function setBet(n) {
    bet = Math.max(1, Math.min(5, n));
    if (bet > credits && credits > 0) bet = credits;
    SFX.coin();
    render();
  }

  /* ---------- controls ---------- */
  $('btnDeal').addEventListener('click', onDeal);
  $('btnBetOne').addEventListener('click', () => { audio(); if (phase === 'bet') setBet(bet % 5 + 1); });
  $('btnBetMax').addEventListener('click', () => { audio(); if (phase === 'bet') { setBet(5); deal(); } });
  $('btnReset').addEventListener('click', e => {
    e.preventDefault();
    if (tallying && finishTally) finishTally();
    stopSong();
    if (phase === 'hold' && !confirm('Leave this hand? Your bet will be lost.')) return;
    if (!confirm('Reset your chips back to ' + START_CREDITS + '?')) return;
    credits = START_CREDITS; bet = 1; lastWin = 0; phase = 'bet';
    hand = []; held = [false, false, false, false, false];
    slots.forEach((s, i) => { setFace(i, null); cardEl(i).classList.add('down'); });
    message('Fresh start. Place your bet and DEAL.');
    render();
  });
  $('btnMenu').addEventListener('click', e => {
    if (phase === 'hold' && !confirm('You are in the middle of a hand. Leave and lose your bet?')) e.preventDefault();
  });
  const soundBtn = $('btnSound');
  const paintSound = () => { soundBtn.textContent = muted ? 'Sound: Off' : 'Sound: On'; };
  soundBtn.addEventListener('click', e => {
    e.preventDefault();
    muted = !muted; if (muted) stopSong(); localStorage.setItem('vp.muted', muted ? '1' : '0'); paintSound();
    if (!muted) SFX.coin();
  });
  paintSound();

  document.addEventListener('keydown', e => {
    if (e.target.closest && e.target.closest('input,select,textarea')) return;
    if (e.key >= '1' && e.key <= '5' && phase === 'hold') toggleHold(+e.key - 1);
    else if (e.key === ' ' || e.key === 'Enter') {
      if (e.target.tagName === 'BUTTON' || e.target.tagName === 'A') return;
      e.preventDefault(); onDeal();
    }
  });
  window.addEventListener('contextmenu', e => e.preventDefault());

  /* ---------- start ---------- */
  if (credits < 1) { credits = START_CREDITS; }
  if (bet > credits) bet = credits;
  message('Place your bet and press DEAL.');
  render();
})();
