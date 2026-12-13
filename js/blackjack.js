/* Mudroom Saloon Blackjack - 6-deck shoe, dealer stands on all 17s, blackjack pays 3:2 */
const BJLogic = (() => {
  // Card: { r: 2..14 (14 = Ace), s: 0..3 }
  const value = r => r === 14 ? 11 : r >= 10 ? 10 : r;
  function score(cards) {
    let total = 0, aces = 0;
    for (const c of cards) { total += value(c.r); if (c.r === 14) aces++; }
    while (total > 21 && aces) { total -= 10; aces--; }
    return { total, soft: aces > 0 };
  }
  const isBlackjack = cards => cards.length === 2 && score(cards).total === 21;
  function newShoe(decks = 6) {
    const d = [];
    for (let n = 0; n < decks; n++) for (let s = 0; s < 4; s++) for (let r = 2; r <= 14; r++) d.push({ r, s });
    for (let i = d.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [d[i], d[j]] = [d[j], d[i]];
    }
    return d;
  }
  // Chips returned to the player for a finished hand (the bet was already taken).
  // hand: { cards, bet, natural }   dealer: cards[]
  function settle(hand, dealer) {
    const p = score(hand.cards).total, d = score(dealer).total;
    const dealerBJ = isBlackjack(dealer);
    if (p > 21) return { ret: 0, label: 'BUST' };
    if (hand.natural) {
      if (dealerBJ) return { ret: hand.bet, label: 'PUSH' };
      return { ret: hand.bet + Math.floor(hand.bet * 1.5), label: 'BLACKJACK' };
    }
    if (dealerBJ) return { ret: 0, label: 'LOSE' };
    if (d > 21) return { ret: hand.bet * 2, label: 'WIN' };
    if (p > d) return { ret: hand.bet * 2, label: 'WIN' };
    if (p === d) return { ret: hand.bet, label: 'PUSH' };
    return { ret: 0, label: 'LOSE' };
  }
  return { value, score, isBlackjack, newShoe, settle };
})();
if (typeof module !== 'undefined') module.exports = BJLogic;

/* ------------------------------ UI ------------------------------ */
if (typeof document !== 'undefined') (() => {
  'use strict';
  const L = BJLogic;
  const $ = id => document.getElementById(id);
  const SUITS = ['♠', '♥', '♦', '♣'];
  const RED = [false, true, true, false];
  const RANK = r => r <= 10 ? String(r) : { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' }[r];
  const START_CHIPS = 500, MIN_BET = 10, MAX_HANDS = 4;
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  let chips = +localStorage.getItem('bj.chips');
  if (!localStorage.getItem('bj.chips') || chips < 0) chips = START_CHIPS;
  let bet = Math.max(0, +localStorage.getItem('bj.bet') || 0);
  let net = 0;                       // result of the last round
  let shoe = L.newShoe(), shoeFresh = true;
  let hands = [], dealer = [], active = 0, holeHidden = true;
  let phase = 'bet';                 // 'bet' | 'play' | 'busy'
  let gen = 0;                       // bumped on reset so stale animations stop
  let muted = localStorage.getItem('bj.muted') === '1';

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
  let chaching = null;
  {
    const a = new Audio();
    a.preload = 'auto';
    a.addEventListener('canplaythrough', () => { chaching = a; }, { once: true });
    a.addEventListener('error', () => { chaching = null; }, { once: true });
    a.src = 'sounds/cha-ching.wav';
  }
  const SFX = {
    card: () => tone(1500, 0.04, 'square', 0.05),
    chip: () => { tone(1900, 0.05, 'square', 0.04); tone(2500, 0.07, 'square', 0.03, 0.04); },
    coin: () => { tone(1320, 0.08, 'square', 0.06); tone(1760, 0.16, 'square', 0.06, 0.07); },
    cash() {
      if (muted) return;
      if (chaching) { const c = chaching.cloneNode(); c.volume = 0.7; c.play().catch(() => SFX.coin()); }
      else SFX.coin();
    },
    win(total) {
      const n = Math.max(1, Math.min(8, Math.round(total / 20)));
      for (let i = 0; i < n; i++) setTimeout(SFX.cash, i * 160);
    },
    bj: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.18, 'triangle', 0.12, i * 0.09)),
    lose: () => tone(160, 0.25, 'sawtooth', 0.07, 0, 90),
    bust: () => { tone(220, 0.15, 'sawtooth', 0.09); tone(150, 0.3, 'sawtooth', 0.09, 0.12, 80); },
    push: () => tone(520, 0.14, 'triangle', 0.09),
    buzz: () => tone(130, 0.18, 'sawtooth', 0.1)
  };

  /* ---------- rendering ---------- */
  const BACK = '<svg viewBox="0 0 100 140" preserveAspectRatio="xMidYMid slice"><rect width="100" height="140" fill="#7a1f1f"/>' +
    '<rect x="7" y="7" width="86" height="126" rx="6" fill="none" stroke="#e0b84c" stroke-width="2.5"/>' +
    '<path d="M50 38l8 20 21 1-16 13 6 21-19-12-19 12 6-21-16-13 21-1z" fill="#e0b84c" opacity=".9"/>' +
    '<text x="50" y="108" text-anchor="middle" font-family="Rye,serif" font-size="11" fill="#e0b84c">MUDROOM</text>' +
    '<text x="50" y="122" text-anchor="middle" font-family="Rye,serif" font-size="11" fill="#e0b84c">SALOON</text></svg>';

  function cardEl(c, hidden) {
    const el = document.createElement('div');
    el.className = 'card' + (c.fresh ? ' deal-in' : '') + (c.reveal ? ' flip-in' : '');
    c.fresh = false; c.reveal = false;
    if (hidden) { el.innerHTML = '<div class="back">' + BACK + '</div>'; return el; }
    const col = RED[c.s] ? 'red' : 'blk';
    el.innerHTML = '<div class="face">' +
      `<div class="corner tl ${col}"><b>${RANK(c.r)}</b><i>${SUITS[c.s]}</i></div>` +
      `<div class="pip ${col}">${SUITS[c.s]}</div>` +
      `<div class="corner br ${col}"><b>${RANK(c.r)}</b><i>${SUITS[c.s]}</i></div></div>`;
    return el;
  }

  const totalText = cards => {
    const s = L.score(cards);
    if (!cards.length) return '';
    if (L.isBlackjack(cards)) return 'Blackjack';
    return (s.soft && s.total < 21 ? 'Soft ' : '') + s.total;
  };

  function render() {
    // dealer
    const dEl = $('dealerCards');
    dEl.innerHTML = '';
    dealer.forEach((c, i) => dEl.appendChild(cardEl(c, holeHidden && i === 1)));
    $('dealerTotal').textContent = !dealer.length ? '' :
      holeHidden ? String(L.value(dealer[0].r)) : totalText(dealer);
    // player hands
    const pEl = $('playerHands');
    pEl.innerHTML = '';
    hands.forEach((h, i) => {
      const box = document.createElement('div');
      box.className = 'hand-box' + (phase === 'play' && i === active ? ' active' : '');
      const row = document.createElement('div');
      row.className = 'cards';
      h.cards.forEach(c => row.appendChild(cardEl(c, false)));
      box.appendChild(row);
      const info = document.createElement('div');
      info.className = 'hand-info';
      const t = document.createElement('span');
      t.className = 'tot'; t.textContent = totalText(h.cards);
      const b = document.createElement('span');
      b.className = 'bt'; b.textContent = 'Bet ' + h.bet;
      info.append(t, b);
      box.appendChild(info);
      if (h.result) {
        const r = document.createElement('div');
        r.className = 'result ' + h.result.cls;
        r.textContent = h.result.text;
        box.appendChild(r);
      }
      pEl.appendChild(box);
    });
    // readouts
    $('chips').textContent = chips;
    $('bet').textContent = phase === 'bet' ? bet : hands.reduce((a, h) => a + h.bet, 0);
    const n = $('net');
    n.textContent = (net > 0 ? '+' : '') + net;
    n.className = net > 0 ? 'up' : net < 0 ? 'down' : '';
    // controls
    const h = hands[active];
    const inPlay = phase === 'play' && h;
    $('betRow').classList.toggle('d-none', phase !== 'bet');
    $('actRow').classList.toggle('d-none', phase === 'bet');
    $('btnHit').disabled = !inPlay;
    $('btnStand').disabled = !inPlay;
    const canDouble = !!(inPlay && h.cards.length === 2 && chips >= h.bet && !h.splitAces);
    const canSplit = !!(inPlay && h.cards.length === 2 && hands.length < MAX_HANDS &&
      chips >= h.bet && L.value(h.cards[0].r) === L.value(h.cards[1].r) && !h.splitAces);
    $('btnDouble').disabled = !canDouble;
    $('btnSplit').disabled = !canSplit;
    if (inPlay) {
      // keep the prompt in step with what the buttons actually allow
      const opts = ['Hit', 'Stand'];
      if (canDouble) opts.push('Double');
      if (canSplit) opts.push('Split');
      let txt = opts.slice(0, -1).join(', ') + ' or ' + opts[opts.length - 1] + '?';
      if (hands.length > 1) txt = 'Hand ' + (active + 1) + ' of ' + hands.length + ': ' + txt;
      if (h.cards.length === 2 && chips < h.bet && !h.splitAces) txt += ' (Not enough chips to double or split.)';
      message(txt);
    }
    $('btnDeal').disabled = phase !== 'bet' || bet < MIN_BET || bet > chips;
    $('btnClear').disabled = phase !== 'bet' || bet === 0;
    $('btnReset').disabled = phase === 'bet' && chips < MIN_BET;   // out of chips: the only way forward is to leave
    document.querySelectorAll('.chipbtn').forEach(b => { b.disabled = phase !== 'bet' || bet + (+b.dataset.v) > chips; });
    localStorage.setItem('bj.chips', chips);
    localStorage.setItem('bj.bet', bet);
  }

  function message(txt, cls = '') {
    const m = $('msg');
    m.textContent = txt;
    m.className = 'msg ' + cls;
  }

  /* ---------- game flow ---------- */
  function draw() {
    if (shoe.length < 20) { shoe = L.newShoe(); shoeFresh = true; }
    const c = shoe.pop();
    c.fresh = true;
    return c;
  }

  async function deal() {
    if (phase !== 'bet') return;
    if (bet < MIN_BET || bet > chips) { SFX.buzz(); return; }
    const my = ++gen;
    phase = 'busy';
    if (shoe.length < 80) { shoe = L.newShoe(); shoeFresh = true; }
    if (shoeFresh) { message('Fresh shoe shuffled.'); shoeFresh = false; } else message('');
    chips -= bet; net = 0;
    hands = [{ cards: [], bet, natural: false }];
    dealer = []; holeHidden = true; active = 0;
    render();
    const seq = [() => hands[0].cards.push(draw()), () => dealer.push(draw()),
                 () => hands[0].cards.push(draw()), () => dealer.push(draw())];
    for (const step of seq) {
      step(); SFX.card(); render();
      await sleep(260);
      if (my !== gen) return;
    }
    const up = L.value(dealer[0].r);
    const pBJ = L.isBlackjack(hands[0].cards);
    const dBJ = L.isBlackjack(dealer);
    if (pBJ || ((up === 10 || up === 11) && dBJ)) {
      hands[0].natural = pBJ;
      if (pBJ) hands[0].done = true;
      await finishRound(my, true);
      return;
    }
    phase = 'play';
    message('Hit, Stand, Double or Split?');
    render();
  }

  async function hit() {
    const h = hands[active];
    if (phase !== 'play' || !h) return;
    const my = gen;
    phase = 'busy';
    h.cards.push(draw()); SFX.card(); render();
    await sleep(300);
    if (my !== gen) return;
    const t = L.score(h.cards).total;
    if (t >= 21) { h.done = true; await advance(my); }
    else { phase = 'play'; render(); }
  }

  async function stand() {
    const h = hands[active];
    if (phase !== 'play' || !h) return;
    const my = gen;
    phase = 'busy';
    h.done = true;
    await advance(my);
  }

  async function doubleDown() {
    const h = hands[active];
    if (phase !== 'play' || !h || h.cards.length !== 2 || chips < h.bet) return;
    const my = gen;
    phase = 'busy';
    chips -= h.bet; h.bet *= 2; h.doubled = true;
    SFX.chip();
    h.cards.push(draw()); SFX.card(); render();
    await sleep(450);
    if (my !== gen) return;
    h.done = true;
    await advance(my);
  }

  async function split() {
    const h = hands[active];
    if (phase !== 'play' || !h || h.cards.length !== 2 || chips < h.bet || hands.length >= MAX_HANDS) return;
    const my = gen;
    phase = 'busy';
    chips -= h.bet; SFX.chip();
    const aces = h.cards[0].r === 14;
    const second = { cards: [h.cards.pop()], bet: h.bet, splitHand: true, splitAces: aces };
    h.splitHand = true; h.splitAces = aces;
    hands.splice(active + 1, 0, second);
    message('Split!');
    render();
    await sleep(300);
    if (my !== gen) return;
    h.cards.push(draw()); SFX.card(); render();
    await sleep(300);
    if (my !== gen) return;
    await activate(my);
  }

  // Make the current hand ready: give a split hand its second card, auto-finish on 21 or split aces.
  async function activate(my) {
    const h = hands[active];
    if (h.cards.length < 2) {
      h.cards.push(draw()); SFX.card(); render();
      await sleep(300);
      if (my !== gen) return;
    }
    if (h.splitAces || L.score(h.cards).total >= 21) { h.done = true; await advance(my); return; }
    phase = 'play';
    message(hands.length > 1 ? 'Playing hand ' + (active + 1) + ' of ' + hands.length + '.' : 'Hit, Stand, Double or Split?');
    render();
  }

  async function advance(my) {
    if (my !== gen) return;
    const next = hands.findIndex(h => !h.done);
    if (next !== -1) { active = next; render(); await activate(my); return; }
    await finishRound(my, false);
  }

  async function finishRound(my, immediate) {
    phase = 'busy';
    active = -1;
    render();
    await sleep(300);
    if (my !== gen) return;
    // reveal hole card
    holeHidden = false; dealer[1].reveal = true; SFX.card(); render();
    await sleep(550);
    if (my !== gen) return;
    // dealer draws unless every hand is already decided
    const live = hands.some(h => !h.natural && L.score(h.cards).total <= 21);
    if (live && !immediate) {
      while (L.score(dealer).total < 17) {
        dealer.push(draw()); SFX.card(); render();
        await sleep(650);
        if (my !== gen) return;
      }
    }
    // settle
    let returned = 0, wagered = 0, best = null;
    for (const h of hands) {
      const r = L.settle(h, dealer);
      wagered += h.bet; returned += r.ret;
      const d = r.ret - h.bet;
      h.result = {
        text: r.label + (d > 0 ? ' +' + d : d < 0 ? ' −' + (-d) : ''),
        cls: r.label === 'BLACKJACK' || r.label === 'WIN' ? 'win' : r.label === 'PUSH' ? 'push' : 'loss'
      };
      if (!best || r.label === 'BLACKJACK') best = r.label;
      else if (best !== 'BLACKJACK' && r.label === 'WIN') best = 'WIN';
    }
    chips += returned;
    net = returned - wagered;
    phase = 'bet';
    if (hands.length === 1 && hands[0].natural && net > 0) { message('Blackjack! Pays 3 to 2.', 'good'); SFX.bj(); SFX.win(net); }
    else if (net > 0) { message('You win ' + net + ' chips!', 'good'); SFX.win(net); }
    else if (net < 0) {
      const bust = hands.every(h => L.score(h.cards).total > 21);
      message(bust ? 'Bust! The house takes it.' : 'The house wins this one.', 'bad');
      bust ? SFX.bust() : SFX.lose();
    } else { message('Push. Your bet is returned.'); SFX.push(); }
    if (bet > chips) bet = chips - (chips % 10);
    if (chips < MIN_BET) {
      message('You\'re out of chips. Leave the table and come back to try again.', 'bad');
      bet = 0;
    }
    render();
  }

  /* ---------- controls ---------- */
  document.querySelectorAll('.chipbtn').forEach(b => b.addEventListener('click', () => {
    audio();
    if (phase !== 'bet') return;
    const v = +b.dataset.v;
    if (bet + v > chips) { SFX.buzz(); return; }
    bet += v; SFX.chip(); render();
  }));
  $('btnClear').addEventListener('click', () => { if (phase === 'bet') { bet = 0; SFX.chip(); render(); } });
  $('btnDeal').addEventListener('click', () => { audio(); deal(); });
  $('btnHit').addEventListener('click', hit);
  $('btnStand').addEventListener('click', stand);
  $('btnDouble').addEventListener('click', doubleDown);
  $('btnSplit').addEventListener('click', split);
  $('btnReset').addEventListener('click', e => {
    e.preventDefault();
    if (!confirm('Reset your chips back to ' + START_CHIPS + '?' + (phase !== 'bet' ? ' The current hand will be lost.' : ''))) return;
    gen++;
    chips = START_CHIPS; bet = 0; net = 0; hands = []; dealer = []; holeHidden = true; phase = 'bet';
    shoe = L.newShoe(); shoeFresh = true;
    message('Fresh start. Place your bet and DEAL.');
    render();
  });
  $('btnMenu').addEventListener('click', e => {
    if (phase !== 'bet' && !confirm('You are in the middle of a hand. Leave and lose your bet?')) e.preventDefault();
  });
  const soundBtn = $('btnSound');
  const paintSound = () => { soundBtn.textContent = muted ? 'Sound: Off' : 'Sound: On'; };
  soundBtn.addEventListener('click', e => {
    e.preventDefault();
    muted = !muted; localStorage.setItem('bj.muted', muted ? '1' : '0'); paintSound();
    if (!muted) SFX.coin();
  });
  paintSound();

  document.addEventListener('keydown', e => {
    if (e.target.closest && e.target.closest('input,select,textarea')) return;
    const k = e.key.toLowerCase();
    if (e.target.tagName === 'BUTTON' && (k === ' ' || k === 'enter')) return;
    if (k === 'h' && !$('btnHit').disabled) hit();
    else if (k === 's' && !$('btnStand').disabled) stand();
    else if (k === 'd' && !$('btnDouble').disabled) doubleDown();
    else if (k === 'p' && !$('btnSplit').disabled) split();
    else if ((k === ' ' || k === 'enter') && phase === 'bet') { e.preventDefault(); audio(); deal(); }
  });
  window.addEventListener('contextmenu', e => e.preventDefault());

  /* ---------- start ---------- */
  if (chips < MIN_BET) chips = START_CHIPS;
  if (bet > chips) bet = 0;
  message('Place your bet and press DEAL.');
  render();
})();
