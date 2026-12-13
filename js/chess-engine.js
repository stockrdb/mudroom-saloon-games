/* Chess rules + computer opponent. No DOM access, so it can be tested in Node. */
const ChessEngine = (() => {
  'use strict';

  // piece codes: white positive, black negative. Board index = row*8+col, row 0 = rank 8.
  const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
  const LET = ' PNBRQK';
  const FILES = 'abcdefgh';
  const VAL = [0, 100, 320, 330, 500, 900, 20000];
  const KN = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
  const KG = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
  const DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  const ORTH = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  const MATE = 30000;
  const sqName = s => FILES[s & 7] + (8 - (s >> 3));
  const ki = col => (col === 1 ? 0 : 1);

  // castling rights bits: 1 = white K-side, 2 = white Q-side, 4 = black K-side, 8 = black Q-side
  const CK = new Int8Array(64).fill(15);
  CK[60] = 12; CK[63] = 14; CK[56] = 13;
  CK[4] = 3; CK[7] = 11; CK[0] = 7;

  class Game {
    constructor() { this.reset(); }

    reset() {
      const b = this.b = new Int8Array(64);
      const back = [R, N, B, Q, K, B, N, R];
      for (let c = 0; c < 8; c++) {
        b[c] = -back[c]; b[8 + c] = -P; b[48 + c] = P; b[56 + c] = back[c];
      }
      this.turn = 1;
      this.castle = 15;
      this.ep = -1;
      this.half = 0;
      this.full = 1;
      this.kp = [60, 4];
      this.stack = [];
    }

    key() { return this.b.join('') + this.turn + this.castle + this.ep; }

    isAttacked(s, by) {
      const b = this.b, r = s >> 3, c = s & 7;
      const pr = r + (by === 1 ? 1 : -1);
      if (pr >= 0 && pr < 8) {
        if (c > 0 && b[pr * 8 + c - 1] === by * P) return true;
        if (c < 7 && b[pr * 8 + c + 1] === by * P) return true;
      }
      for (const [dr, dc] of KN) {
        const rr = r + dr, cc = c + dc;
        if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr * 8 + cc] === by * N) return true;
      }
      for (const [dr, dc] of KG) {
        const rr = r + dr, cc = c + dc;
        if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr * 8 + cc] === by * K) return true;
      }
      for (const [dr, dc] of DIAG) {
        let rr = r + dr, cc = c + dc;
        while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
          const pc = b[rr * 8 + cc];
          if (pc) { if (pc === by * B || pc === by * Q) return true; break; }
          rr += dr; cc += dc;
        }
      }
      for (const [dr, dc] of ORTH) {
        let rr = r + dr, cc = c + dc;
        while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
          const pc = b[rr * 8 + cc];
          if (pc) { if (pc === by * R || pc === by * Q) return true; break; }
          rr += dr; cc += dc;
        }
      }
      return false;
    }

    inCheck(col) { return this.isAttacked(this.kp[ki(col)], -col); }

    genMoves(col, capsOnly) {
      const b = this.b, out = [];
      const add = (f, t, p, c, pr, fl) => out.push({ f, t, p, c, pr, fl, s: 0 });
      for (let s = 0; s < 64; s++) {
        const pc = b[s];
        if (!pc || (pc > 0 ? 1 : -1) !== col) continue;
        const t = Math.abs(pc), r = s >> 3, c = s & 7;
        if (t === P) {
          const dir = col === 1 ? -1 : 1, sr = col === 1 ? 6 : 1, lastR = col === 1 ? 0 : 7;
          const r1 = r + dir;
          if (r1 < 0 || r1 > 7) continue;
          const f1 = r1 * 8 + c;
          if (!b[f1]) {
            if (r1 === lastR) {
              for (const pr of [Q, R, B, N]) add(s, f1, pc, 0, pr, 0);
            } else if (!capsOnly) {
              add(s, f1, pc, 0, 0, 0);
              if (r === sr && !b[f1 + dir * 8]) add(s, f1 + dir * 8, pc, 0, 0, 8);
            }
          }
          for (const dc of [-1, 1]) {
            const nc = c + dc;
            if (nc < 0 || nc > 7) continue;
            const ts = r1 * 8 + nc, tc = b[ts];
            if (tc && (tc > 0 ? 1 : -1) === -col) {
              if (r1 === lastR) { for (const pr of [Q, R, B, N]) add(s, ts, pc, tc, pr, 0); }
              else add(s, ts, pc, tc, 0, 0);
            } else if (!tc && ts === this.ep) {
              add(s, ts, pc, -col * P, 0, 1);
            }
          }
        } else if (t === N || t === K) {
          for (const [dr, dc] of (t === N ? KN : KG)) {
            const rr = r + dr, cc = c + dc;
            if (rr < 0 || rr > 7 || cc < 0 || cc > 7) continue;
            const ts = rr * 8 + cc, tc = b[ts];
            if (!tc) { if (!capsOnly) add(s, ts, pc, 0, 0, 0); }
            else if ((tc > 0 ? 1 : -1) === -col) add(s, ts, pc, tc, 0, 0);
          }
          if (t === K && !capsOnly) {
            if (col === 1 && s === 60) {
              if ((this.castle & 1) && !b[61] && !b[62] && b[63] === R &&
                  !this.isAttacked(60, -1) && !this.isAttacked(61, -1) && !this.isAttacked(62, -1)) add(60, 62, pc, 0, 0, 2);
              if ((this.castle & 2) && !b[59] && !b[58] && !b[57] && b[56] === R &&
                  !this.isAttacked(60, -1) && !this.isAttacked(59, -1) && !this.isAttacked(58, -1)) add(60, 58, pc, 0, 0, 4);
            } else if (col === -1 && s === 4) {
              if ((this.castle & 4) && !b[5] && !b[6] && b[7] === -R &&
                  !this.isAttacked(4, 1) && !this.isAttacked(5, 1) && !this.isAttacked(6, 1)) add(4, 6, pc, 0, 0, 2);
              if ((this.castle & 8) && !b[3] && !b[2] && !b[1] && b[0] === -R &&
                  !this.isAttacked(4, 1) && !this.isAttacked(3, 1) && !this.isAttacked(2, 1)) add(4, 2, pc, 0, 0, 4);
            }
          }
        } else {
          const dirs = t === B ? DIAG : t === R ? ORTH : KG;
          for (const [dr, dc] of dirs) {
            let rr = r + dr, cc = c + dc;
            while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
              const ts = rr * 8 + cc, tc = b[ts];
              if (!tc) { if (!capsOnly) add(s, ts, pc, 0, 0, 0); }
              else {
                if ((tc > 0 ? 1 : -1) === -col) add(s, ts, pc, tc, 0, 0);
                break;
              }
              rr += dr; cc += dc;
            }
          }
        }
      }
      return out;
    }

    make(m) {
      const b = this.b, col = this.turn, pc = b[m.f];
      this.stack.push({ m, castle: this.castle, ep: this.ep, half: this.half });
      b[m.f] = 0;
      b[m.t] = m.pr ? col * m.pr : pc;
      if (m.fl & 1) b[m.t + (col === 1 ? 8 : -8)] = 0;
      else if (m.fl & 2) { b[m.t - 1] = b[m.t + 1]; b[m.t + 1] = 0; }
      else if (m.fl & 4) { b[m.t + 1] = b[m.t - 2]; b[m.t - 2] = 0; }
      if (Math.abs(pc) === K) this.kp[ki(col)] = m.t;
      this.castle &= CK[m.f] & CK[m.t];
      this.ep = (m.fl & 8) ? (m.f + m.t) >> 1 : -1;
      this.half = (Math.abs(pc) === P || m.c) ? 0 : this.half + 1;
      if (col === -1) this.full++;
      this.turn = -col;
    }

    unmake() {
      const u = this.stack.pop(), m = u.m, b = this.b;
      this.turn = -this.turn;
      const col = this.turn;
      const pc = m.pr ? col * P : b[m.t];
      b[m.f] = pc;
      if (m.fl & 1) { b[m.t] = 0; b[m.t + (col === 1 ? 8 : -8)] = m.c; }
      else b[m.t] = m.c;
      if (m.fl & 2) { b[m.t + 1] = b[m.t - 1]; b[m.t - 1] = 0; }
      else if (m.fl & 4) { b[m.t - 2] = b[m.t + 1]; b[m.t + 1] = 0; }
      if (Math.abs(pc) === K) this.kp[ki(col)] = m.f;
      this.castle = u.castle; this.ep = u.ep; this.half = u.half;
      if (col === -1) this.full--;
    }

    // make a pseudo-legal move; undo it and return false if it leaves our king attacked
    makeLegal(m) {
      const col = this.turn;
      this.make(m);
      if (this.isAttacked(this.kp[ki(col)], -col)) { this.unmake(); return false; }
      return true;
    }

    legalMoves() {
      const res = [];
      for (const m of this.genMoves(this.turn, false)) {
        if (this.makeLegal(m)) { res.push(m); this.unmake(); }
      }
      return res;
    }

    // standard algebraic notation for a legal move in the current position
    san(m, legal) {
      const pc = Math.abs(m.p);
      let base;
      if (m.fl & 2) base = 'O-O';
      else if (m.fl & 4) base = 'O-O-O';
      else {
        const to = sqName(m.t), cap = m.c !== 0;
        if (pc === P) {
          base = (cap ? FILES[m.f & 7] + 'x' : '') + to + (m.pr ? '=' + LET[m.pr] : '');
        } else {
          let dis = '';
          const others = legal.filter(o => o !== m && o.t === m.t && o.p === m.p && o.f !== m.f);
          if (others.length) {
            const sameFile = others.some(o => (o.f & 7) === (m.f & 7));
            const sameRank = others.some(o => (o.f >> 3) === (m.f >> 3));
            if (!sameFile) dis = FILES[m.f & 7];
            else if (!sameRank) dis = String(8 - (m.f >> 3));
            else dis = sqName(m.f);
          }
          base = LET[pc] + dis + (cap ? 'x' : '') + to;
        }
      }
      this.make(m);
      let suf = '';
      if (this.inCheck(this.turn)) suf = this.legalMoves().length ? '+' : '#';
      this.unmake();
      return base + suf;
    }

    insufficientMaterial() {
      const rest = [];
      for (let s = 0; s < 64; s++) {
        const t = Math.abs(this.b[s]);
        if (t && t !== K) rest.push(t);
      }
      return rest.length === 0 || (rest.length === 1 && (rest[0] === N || rest[0] === B));
    }
  }

  /* ---------------- evaluation ---------------- */
  const PST = {
    1: [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5,
      0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
    2: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30,
      -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
    3: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10,
      -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
    4: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5,
      -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
    5: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5,
      0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20]
  };
  const KING_MID = [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10,
    20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20];
  const KING_END = [-50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30, -30, -10, 20, 30, 30, 20, -10, -30,
    -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 20, 30, 30, 20, -10, -30,
    -30, -30, 0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50];

  function evaluate(g) {
    const b = g.b;
    let score = 0, wm = 0, bm = 0;
    for (let s = 0; s < 64; s++) {
      const pc = b[s];
      if (!pc) continue;
      const t = Math.abs(pc);
      if (t === K) continue;
      if (pc > 0) { score += VAL[t] + PST[t][s]; if (t > 1) wm += VAL[t]; }
      else { score -= VAL[t] + PST[t][s ^ 56]; if (t > 1) bm += VAL[t]; }
    }
    const kt = (wm + bm) <= 2400 ? KING_END : KING_MID;
    score += kt[g.kp[0]] - kt[g.kp[1] ^ 56];
    return g.turn === 1 ? score : -score;
  }

  /* ---------------- search ---------------- */
  // Level 1 (beginner) .. 10 (expert)
  const LEVELS = [
    null,
    { depth: 1, noise: 350, random: 0.35, q: false, time: 500 },
    { depth: 1, noise: 200, random: 0.15, q: false, time: 500 },
    { depth: 1, noise: 90, random: 0, q: false, time: 500 },
    { depth: 2, noise: 70, random: 0, q: false, time: 1500 },
    { depth: 2, noise: 15, random: 0, q: true, time: 1500 },
    { depth: 3, noise: 25, random: 0, q: true, time: 2500 },
    { depth: 3, noise: 0, random: 0, q: true, time: 2500 },
    { depth: 4, noise: 0, random: 0, q: true, time: 2500 },
    { depth: 5, noise: 0, random: 0, q: true, time: 3500 },
    { depth: 7, noise: 0, random: 0, q: true, time: 3500 }
  ];

  const TIMEOUT = { timeout: true };
  let G, cfg, deadline, nodes;

  function orderMoves(moves) {
    for (const m of moves) {
      m.s = (m.c ? 1000 + 10 * VAL[Math.abs(m.c)] - VAL[Math.abs(m.p)] / 100 : 0) + (m.pr ? 800 : 0);
    }
    moves.sort((a, b) => b.s - a.s);
    return moves;
  }

  function quiesce(alpha, beta, d) {
    if ((++nodes & 2047) === 0 && Date.now() > deadline) throw TIMEOUT;
    const stand = evaluate(G);
    if (stand >= beta) return beta;
    if (stand > alpha) alpha = stand;
    if (d >= 6) return alpha;
    const caps = orderMoves(G.genMoves(G.turn, true));
    for (const m of caps) {
      if (!G.makeLegal(m)) continue;
      const s = -quiesce(-beta, -alpha, d + 1);
      G.unmake();
      if (s >= beta) return beta;
      if (s > alpha) alpha = s;
    }
    return alpha;
  }

  function negamax(depth, alpha, beta, ply) {
    if ((++nodes & 2047) === 0 && Date.now() > deadline) throw TIMEOUT;
    if (G.half >= 100) return 0;
    const col = G.turn;
    const inChk = G.inCheck(col);
    if (inChk && ply < 12) depth++;
    if (depth <= 0) return cfg.q ? quiesce(alpha, beta, 0) : evaluate(G);
    const moves = orderMoves(G.genMoves(col, false));
    let any = false;
    for (const m of moves) {
      if (!G.makeLegal(m)) continue;
      any = true;
      const s = -negamax(depth - 1, -beta, -alpha, ply + 1);
      G.unmake();
      if (s >= beta) return beta;
      if (s > alpha) alpha = s;
    }
    if (!any) return inChk ? -MATE + ply : 0;
    return alpha;
  }

  // choose a move for the side to move; `level` is 1..10 or a custom config object
  function bestMove(game, level) {
    G = game;
    cfg = typeof level === 'object' ? level : LEVELS[level];
    nodes = 0;
    deadline = Date.now() + cfg.time;
    const moves = orderMoves(G.legalMoves());
    if (!moves.length) return null;
    if (moves.length === 1) return moves[0];
    if (cfg.random && Math.random() < cfg.random) return moves[Math.floor(Math.random() * moves.length)];

    const base = G.stack.length;
    let best = moves[0];
    try {
      for (let d = 1; d <= cfg.depth; d++) {
        let alpha = -Infinity, localBest = null, localScore = -Infinity;
        for (const m of moves) {
          G.make(m);
          let s;
          if (cfg.noise > 0) s = -negamax(d - 1, -Infinity, Infinity, 1) + (Math.random() * 2 - 1) * cfg.noise;
          else s = -negamax(d - 1, -Infinity, -alpha, 1);
          G.unmake();
          if (s > localScore) { localScore = s; localBest = m; }
          if (s > alpha) alpha = s;
        }
        best = localBest;
        // search the best move first next iteration
        moves.splice(moves.indexOf(best), 1);
        moves.unshift(best);
        if (localScore > MATE - 100) break;
      }
    } catch (e) {
      if (e !== TIMEOUT) throw e;
      while (G.stack.length > base) G.unmake();
    }
    return best;
  }

  return { Game, bestMove, evaluate, LEVELS, LET, FILES, sqName, P, N, B, R, Q, K };
})();

if (typeof module !== 'undefined') module.exports = ChessEngine;
