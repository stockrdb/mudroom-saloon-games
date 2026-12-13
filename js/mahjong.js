/* Mudroom Saloon Mahjong Solitaire - classic "turtle" layout, 144 tiles, western tile set */
const MJLogic = (() => {
  // Position of every tile, in half-tile units: x, y on the grid and z = layer. Each tile covers 2 x 2.
  const LAYOUT = [];
  const row = (z, y, x0, x1) => { for (let x = x0; x <= x1; x += 2) LAYOUT.push({ x, y, z }); };
  row(0, 0, 2, 24); row(0, 2, 6, 20); row(0, 4, 4, 22); row(0, 6, 2, 24);
  row(0, 8, 2, 24); row(0, 10, 4, 22); row(0, 12, 6, 20); row(0, 14, 2, 24);
  LAYOUT.push({ x: 0, y: 7, z: 0 }, { x: 26, y: 7, z: 0 }, { x: 28, y: 7, z: 0 });
  for (let y = 2; y <= 12; y += 2) row(1, y, 8, 18);
  for (let y = 4; y <= 10; y += 2) row(2, y, 10, 16);
  row(3, 6, 12, 14); row(3, 8, 12, 14);
  LAYOUT.push({ x: 13, y: 7, z: 4 });
  const N = LAYOUT.length;                       // 144

  // neighbour tables
  const covers = [], left = [], right = [];
  for (let i = 0; i < N; i++) {
    const a = LAYOUT[i];
    covers.push([]); left.push([]); right.push([]);
    for (let j = 0; j < N; j++) {
      if (i === j) continue;
      const b = LAYOUT[j];
      if (b.z > a.z && Math.abs(b.x - a.x) < 2 && Math.abs(b.y - a.y) < 2) covers[i].push(j);
      if (b.z === a.z && Math.abs(b.y - a.y) < 2) {
        if (b.x === a.x - 2) left[i].push(j);
        if (b.x === a.x + 2) right[i].push(j);
      }
    }
  }
  // alive: Uint8Array(N), 1 = tile still on the board
  const isFree = (i, alive) =>
    !covers[i].some(j => alive[j]) && (!left[i].some(j => alive[j]) || !right[i].some(j => alive[j]));

  const TYPES = 36;
  const shuffle = a => {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };

  // Deal types onto the given positions by playing the game backwards: repeatedly take two free
  // tiles and give them a matching pair. The order used is a guaranteed winning order.
  // counts: array of remaining copies per type (all even). Returns types[] (indexed by position) or null.
  function deal(positions, counts) {
    for (let attempt = 0; attempt < 300; attempt++) {
      const pairs = [];
      counts.forEach((c, t) => { for (let k = 0; k < c / 2; k++) pairs.push(t); });
      shuffle(pairs);
      const alive = new Uint8Array(N);
      positions.forEach(p => { alive[p] = 1; });
      const types = new Array(N).fill(-1);
      let left_ = positions.length, ok = true, pi = 0;
      while (left_ > 0) {
        const free = positions.filter(p => alive[p] && isFree(p, alive));
        if (free.length < 2) { ok = false; break; }
        const a = free.splice(Math.floor(Math.random() * free.length), 1)[0];
        const b = free[Math.floor(Math.random() * free.length)];
        types[a] = types[b] = pairs[pi++];
        alive[a] = alive[b] = 0; left_ -= 2;
      }
      if (ok) return types;
    }
    return null;
  }
  const newGame = () => deal([...Array(N).keys()], new Array(TYPES).fill(4));

  // all pairs of free tiles with the same type
  function moves(types, alive) {
    const free = [];
    for (let i = 0; i < N; i++) if (alive[i] && isFree(i, alive)) free.push(i);
    const out = [];
    for (let a = 0; a < free.length; a++)
      for (let b = a + 1; b < free.length; b++)
        if (types[free[a]] === types[free[b]]) out.push([free[a], free[b]]);
    return out;
  }

  // re-deal the remaining tiles (still solvable)
  function reshuffle(types, alive) {
    const positions = [], counts = new Array(TYPES).fill(0);
    for (let i = 0; i < N; i++) if (alive[i]) { positions.push(i); counts[types[i]]++; }
    return deal(positions, counts);
  }

  return { LAYOUT, N, TYPES, isFree, newGame, moves, reshuffle };
})();
if (typeof module !== 'undefined') module.exports = MJLogic;

/* ------------------------------ UI ------------------------------ */
if (typeof document !== 'undefined') (() => {
  'use strict';
  const L = MJLogic;
  const $ = id => document.getElementById(id);
  // hand-drawn tiles for things that have no emoji
  const svg = (vb, body) => '<svg viewBox="' + vb + '" xmlns="http://www.w3.org/2000/svg" stroke-linejoin="round" stroke-linecap="round">' + body + '</svg>';
  const REVOLVER = svg('0 0 100 70',
    '<g stroke="#1f1f22" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">' +
    // long barrel with front sight, and the ejector rod underneath
    '<rect x="46" y="16" width="50" height="8" rx="1.5" fill="#8d8f94"/>' +
    '<path d="M90 16l2-4h3l1 4z" fill="#6f7176"/>' +
    '<path d="M48 17.500H94" stroke="#c9ccd1" stroke-width="1.4" fill="none"/>' +
    '<rect x="48" y="26" width="38" height="4.5" rx="2.200" fill="#6f7176"/>' +
    '<circle cx="86" cy="28.200" r="2.800" fill="#55575c"/>' +
    // frame and fluted cylinder
    '<path d="M12 15H48V24H46V34H32Q27 34 24 31Z" fill="#7d7f85"/>' +
    '<rect x="27" y="13" width="21" height="21" rx="3" fill="#b9bcc2"/>' +
    '<path d="M32.500 14V33M38 14V33M43.500 14V33" stroke="#7d7f85" stroke-width="1.5" fill="none"/>' +
    '<circle cx="35" cy="23.500" r="1.700" fill="#2a2a2e" stroke="none"/><circle cx="41" cy="23.500" r="1.700" fill="#2a2a2e" stroke="none"/>' +
    // hammer
    '<path d="M16 15Q8 8 11 2L20 8L23 15Z" fill="#6f7176"/>' +
    // wooden grip with brass backstrap
    '<path d="M14 29L30 29V38Q28 52 24 66Q15 70 8 64Q8 48 14 38Z" fill="#8a4f22"/>' +
    '<path d="M14 29Q7 46 8 64" fill="none" stroke="#d4a537" stroke-width="3"/>' +
    '<path d="M17 40Q21 52 19 62" fill="none" stroke="#5a2d12" stroke-width="1.4"/>' +
    '<circle cx="21" cy="45" r="2.300" fill="#d4a537" stroke="#6b4a00" stroke-width="1"/>' +
    // trigger guard and trigger
    '<path d="M30 34Q34 47 45 41V34" fill="none" stroke="#6f7176" stroke-width="2.600"/>' +
    '<path d="M39 34L37 41" fill="none" stroke="#3a3a3e" stroke-width="2"/></g>');
  const PIANO = svg('0 0 100 100',
    '<g stroke="#1d0c05" stroke-width="2.2">' +
    '<rect x="8" y="8" width="84" height="9" rx="3" fill="#7a4423"/>' +
    '<rect x="13" y="17" width="74" height="50" fill="#5a2d15"/>' +
    '<rect x="21" y="23" width="58" height="22" rx="2" fill="#3a1a0b"/>' +
    '<path d="M30 34h40M30 39h40" stroke="#e0b84c" stroke-width="1.4"/>' +
    '<rect x="10" y="47" width="80" height="8" fill="#7a4423"/>' +
    '<rect x="15" y="55" width="70" height="12" fill="#fffdf2"/>' +
    '<path d="M24 55v12M33 55v12M42 55v12M51 55v12M60 55v12M69 55v12M78 55v12" stroke="#555" stroke-width="1.2"/>' +
    '<path d="M22 55h5v7h-5zM31 55h5v7h-5zM49 55h5v7h-5zM58 55h5v7h-5zM67 55h5v7h-5z" fill="#111" stroke="none"/>' +
    '<rect x="15" y="67" width="70" height="8" fill="#5a2d15"/>' +
    '<rect x="16" y="75" width="9" height="17" fill="#6b3a1e"/><rect x="75" y="75" width="9" height="17" fill="#6b3a1e"/>' +
    '<path d="M44 76v10M56 76v10" stroke="#e0b84c" stroke-width="3"/></g>');
  const NUGGETS = svg('0 0 100 100',
    '<g stroke="#6b4a00" stroke-width="2.2" stroke-linejoin="round">' +
    '<ellipse cx="50" cy="90" rx="42" ry="4" fill="#000" opacity=".16" stroke="none"/>' +
    // large nugget at the back
    '<path d="M24 62L20 46L30 30L46 24L62 28L74 40L76 58L66 72L44 76Z" fill="#e8b920"/>' +
    '<path d="M30 30L36 44L46 24M36 44L48 52L62 28M48 52L44 76M48 52L66 72M62 28L58 40L74 40" fill="none" stroke="#b88a0a" stroke-width="1.4"/>' +
    '<path d="M32 36L42 28" stroke="#fff3a8" stroke-width="3" fill="none" opacity=".85"/>' +
    // small nugget, front left
    '<path d="M10 82L8 70L18 62L30 66L36 78L28 88L16 88Z" fill="#f5cc3a"/>' +
    '<path d="M18 62L22 74L36 78M22 74L16 88" fill="none" stroke="#b88a0a" stroke-width="1.2"/>' +
    '<path d="M13 70L20 65" stroke="#fff6bf" stroke-width="2.4" fill="none" opacity=".85"/>' +
    // medium nugget, front right
    '<path d="M52 90L48 78L58 68L74 66L88 72L92 84L82 92L64 94Z" fill="#dba812"/>' +
    '<path d="M58 68L64 80L88 72M64 80L64 94M64 80L48 78" fill="none" stroke="#b88a0a" stroke-width="1.2"/>' +
    '<path d="M62 74L72 69" stroke="#fff3a8" stroke-width="2.6" fill="none" opacity=".85"/>' +
    // tiny nugget in the middle
    '<path d="M36 90L34 82L42 78L50 82L50 90L42 94Z" fill="#f0c42a"/>' +
    '<path d="M38 82L44 80" stroke="#fff6bf" stroke-width="2" fill="none" opacity=".85"/>' +
    // sparkle
    '<path d="M84 22V36M77 29H91" stroke="#fff" stroke-width="2.4" fill="none"/>' +
    '<path d="M16 20V28M12 24H20" stroke="#fff" stroke-width="2" fill="none"/></g>');
  const NATIVE = svg('0 0 100 100',
    '<g stroke="#241508" stroke-width="2">' +
    // long dark hair and two braids
    '<path d="M29 42Q28 18 50 18Q72 18 71 42V62H29Z" fill="#1f1a17"/>' +
    '<path d="M27 48Q20 72 28 94L37 94Q31 72 35 50Z" fill="#1f1a17"/>' +
    '<path d="M73 48Q80 72 72 94L63 94Q69 72 65 50Z" fill="#1f1a17"/>' +
    '<path d="M28 88H37M63 88H72" stroke="#c0392b" stroke-width="4"/>' +
    '<path d="M29 66l7 2M28 76l8 2M71 66l-7 2M72 76l-8 2" stroke="#4a3a30" stroke-width="1.2" fill="none"/>' +
    // buckskin tunic with fringe and a beaded collar
    '<path d="M30 99Q31 72 42 64L58 64Q69 72 70 99Z" fill="#d9a86a"/>' +
    '<path d="M38 66Q50 82 62 66" fill="none" stroke="#2a8c9a" stroke-width="3.4"/>' +
    '<path d="M40 68Q50 80 60 68" fill="none" stroke="#fff" stroke-width="1.2" stroke-dasharray="2 3"/>' +
    '<path d="M43 92v7M48 92v7M53 92v7M58 92v7" stroke="#a9783d" stroke-width="1.6" fill="none"/>' +
    '<path d="M46 80l4 5 4-5-4-5z" fill="#c0392b" stroke="#6b2316" stroke-width="1.2"/>' +
    // face
    '<ellipse cx="50" cy="46" rx="13" ry="15" fill="#c98e5f"/>' +
    '<path d="M36 38Q40 27 50 27Q60 27 64 38Q58 32 50 33Q42 32 36 38Z" fill="#1f1a17" stroke="none"/>' +
    '<path d="M42.5 45.5h4M53.5 45.5h4" stroke="#1a1008" stroke-width="2.2" fill="none"/>' +
    '<path d="M41 42.5Q44.5 41 47.5 42.5M52.5 42.5Q55.5 41 59 42.5" fill="none" stroke="#1a1008" stroke-width="1.5"/>' +
    '<path d="M50 47V52" stroke="#9b643a" stroke-width="1.4" fill="none"/>' +
    '<path d="M45 55.5Q50 58 55 55.5" fill="none" stroke="#6b3a20" stroke-width="1.8"/>' +
    '<path d="M42 50.5h4M54 50.5h4" stroke="#8a4a2a" stroke-width="1.4" opacity=".7" fill="none"/>' +
    // beaded headband and a feather
    '<path d="M36 34Q50 39 64 34L64 39Q50 44 36 39Z" fill="#c0392b"/>' +
    '<circle cx="42" cy="38.2" r="1.4" fill="#2a8c9a" stroke="none"/><circle cx="50" cy="39.8" r="1.4" fill="#ffd35a" stroke="none"/><circle cx="58" cy="38.2" r="1.4" fill="#2a8c9a" stroke="none"/>' +
    '<path d="M62 35Q70 14 82 6Q86 22 72 36Z" fill="#fff"/>' +
    '<path d="M82 6Q86 22 76 31Q82 18 82 6Z" fill="#241508" stroke="none"/>' +
    '<path d="M64 35Q74 20 81 9" fill="none" stroke="#b9a98a" stroke-width="1.3"/></g>');
  const WHISKEY = svg('0 0 100 100',
    '<g stroke="#2a1208" stroke-width="2.2">' +
    '<rect x="41" y="3" width="18" height="8" rx="2" fill="#5a2d15"/>' +
    '<rect x="44" y="11" width="12" height="15" fill="#c97a1e"/>' +
    '<path d="M44 26Q29 31 29 46V86Q29 93 36 93H64Q71 93 71 86V46Q71 31 56 26Z" fill="#b8651b"/>' +
    '<rect x="33" y="52" width="34" height="28" fill="#f3e3c3"/>' +
    '<path d="M50 56l2.2 5.3 5.8.4-4.4 3.7 1.4 5.6-5-3.1-5 3.1 1.4-5.6-4.4-3.7 5.8-.4z" fill="#c0392b" stroke="none"/>' +
    '<text x="50" y="77" text-anchor="middle" font-family="Georgia,serif" font-weight="bold" font-size="8.5" fill="#2a1208" stroke="none">WHISKEY</text>' +
    '<path d="M36 40V84" stroke="#ffe2a8" stroke-width="3" opacity=".55" fill="none"/></g>');
  const WHISKEYGLASS = svg('0 0 100 100',
    '<g stroke="#1d2b33" stroke-width="2.2">' +
    '<path d="M22 24H78L72 86Q71 92 65 92H35Q29 92 28 86Z" fill="#dff1f7" fill-opacity=".75"/>' +
    '<path d="M25 42H75L71 85Q70 90 65 90H35Q30 90 29 85Z" fill="#d98a1c" stroke="#8a560b"/>' +
    '<ellipse cx="50" cy="42" rx="25" ry="4" fill="#f0b44a" stroke="#8a560b"/>' +
    '<path d="M38 54l12-4 9 8-11 7z" fill="#fff" fill-opacity=".55" stroke="#9fc7d6" stroke-width="1.6"/>' +
    '<ellipse cx="50" cy="24" rx="28" ry="5" fill="#f4fbfd" fill-opacity=".8"/>' +
    '<path d="M31 32L35 80" stroke="#fff" stroke-width="3.4" opacity=".7" fill="none"/>' +
    '<path d="M34 90H66" stroke="#fff" stroke-width="2" opacity=".5" fill="none"/></g>');
  const STAGECOACH = svg('0 0 100 100',
    '<g stroke="#241508" stroke-width="2.2">' +
    '<ellipse cx="50" cy="90" rx="42" ry="3.5" fill="#000" opacity=".18" stroke="none"/>' +
    // luggage on the roof
    '<rect x="26" y="22" width="26" height="13" rx="2" fill="#8a5a2b"/>' +
    '<path d="M33 22v13M45 22v13" stroke="#3b2110" stroke-width="1.6" fill="none"/>' +
    '<rect x="54" y="27" width="13" height="8" rx="2" fill="#a87a40"/>' +
    // driver seat and lantern
    '<path d="M72 36V26H86V36" fill="#6b3a1e"/>' +
    '<rect x="86" y="28" width="4" height="7" fill="#ffd35a"/>' +
    // coach body
    '<path d="M12 36Q45 30 78 36L80 64H10Z" fill="#b02a2a"/>' +
    '<path d="M10 64H80" stroke="#6b3a1e" stroke-width="4"/>' +
    '<rect x="17" y="41" width="17" height="14" rx="2" fill="#f3e3c3"/>' +
    '<rect x="39" y="41" width="17" height="14" rx="2" fill="#f3e3c3"/>' +
    '<rect x="61" y="41" width="13" height="14" rx="2" fill="#f3e3c3"/>' +
    '<path d="M12 59H78" stroke="#e0b84c" stroke-width="2" fill="none"/>' +
    // pole to the horses
    '<path d="M80 62L98 68" stroke="#6b3a1e" stroke-width="3.5" fill="none"/>' +
    // wheels
    '<circle cx="28" cy="72" r="17" fill="none" stroke="#6b3a1e" stroke-width="4.5"/>' +
    '<circle cx="28" cy="72" r="17" fill="none" stroke="#241508" stroke-width="1.4"/>' +
    '<path d="M28 55V89M11 72H45M16 60L40 84M40 60L16 84" stroke="#8a5a2b" stroke-width="2" fill="none"/>' +
    '<circle cx="28" cy="72" r="3.4" fill="#e0b84c"/>' +
    '<circle cx="68" cy="76" r="13" fill="none" stroke="#6b3a1e" stroke-width="4"/>' +
    '<circle cx="68" cy="76" r="13" fill="none" stroke="#241508" stroke-width="1.4"/>' +
    '<path d="M68 63V89M55 76H81M59 67L77 85M77 67L59 85" stroke="#8a5a2b" stroke-width="1.8" fill="none"/>' +
    '<circle cx="68" cy="76" r="3" fill="#e0b84c"/></g>');
  const COWBOYHAT = svg('0 0 100 100',
    '<g stroke="#2a1508" stroke-width="2.4">' +
    '<ellipse cx="50" cy="88" rx="38" ry="3.5" fill="#000" opacity=".16" stroke="none"/>' +
    // crown with a pinched top
    '<path d="M30 56Q28 28 40 20Q46 17 50 24Q54 17 60 20Q72 28 70 56Z" fill="#a9703a"/>' +
    '<path d="M50 24Q49 36 50 46" fill="none" stroke="#6b3f1c" stroke-width="1.8"/>' +
    '<path d="M38 24Q35 38 36 54" fill="none" stroke="#c68a50" stroke-width="2.4" opacity=".7"/>' +
    // hat band
    '<path d="M29.5 52Q50 60 70.5 52L70 60Q50 68 30 60Z" fill="#3b2110"/>' +
    '<rect x="46" y="55" width="8" height="7" rx="1" fill="#e0b84c" stroke="#2a1508" stroke-width="1.4"/>' +
    // wide curled brim
    '<path d="M30 60Q50 68 70 60Q86 56 94 40Q94 62 80 74Q50 86 20 74Q6 62 6 40Q14 56 30 60Z" fill="#c68a50"/>' +
    '<path d="M12 56Q50 80 88 56" fill="none" stroke="#8a5a2b" stroke-width="1.5" opacity=".7"/></g>');
  const SPADE_PATH = 'M50 30C50 30 28 48 28 60C28 68 36 72 43 68C42 74 40 78 36 82H64C60 78 58 74 57 68C64 72 72 68 72 60C72 48 50 30 50 30Z';
  const ACESPADES = svg('0 0 100 100',
    '<g stroke="#241508" stroke-width="2.2" transform="rotate(-4 50 50)">' +
    '<rect x="19" y="5" width="62" height="90" rx="7" fill="#fff"/>' +
    '<text x="25" y="28" font-family="Georgia,serif" font-weight="bold" font-size="21" fill="#111" stroke="none">A</text>' +
    '<path d="M29 31C29 31 23 36 23 40C23 42 25 43 27 42C26.500 44 26 45 25 46H33C32 45 31.500 44 31 42C33 43 35 42 35 40C35 36 29 31 29 31Z" fill="#111" stroke="none"/>' +
    '<path d="' + SPADE_PATH + '" fill="#111" stroke="none" transform="translate(0 -3) scale(1 1.1)"/>' +
    '<g transform="rotate(180 50 50)">' +
    '<text x="25" y="28" font-family="Georgia,serif" font-weight="bold" font-size="21" fill="#111" stroke="none">A</text>' +
    '<path d="M29 31C29 31 23 36 23 40C23 42 25 43 27 42C26.500 44 26 45 25 46H33C32 45 31.500 44 31 42C33 43 35 42 35 40C35 36 29 31 29 31Z" fill="#111" stroke="none"/></g></g>');
  const BOOT = svg('0 0 100 100',
    '<g stroke="#2a1508" stroke-width="2.2">' +
    // boot shaft and foot in brown leather
    '<path d="M30 10Q43 15 56 10V52Q60 62 76 66Q92 70 96 80Q97 85 90 85H30Z" fill="#8a4f22"/>' +
    '<path d="M30 10Q43 15 56 10" fill="none" stroke="#5a2d12" stroke-width="3"/>' +
    // pull straps
    '<path d="M34 12V3Q34 1 36 1H38Q40 1 40 3V13" fill="#6b3a1e"/><path d="M52 12V3Q52 1 50 1H48Q46 1 46 3V13" fill="#6b3a1e"/>' +
    // decorative stitching and toe cap
    '<path d="M34 24Q43 32 52 24M34 34Q43 42 52 34" fill="none" stroke="#e0b84c" stroke-width="1.8" stroke-dasharray="3 2.500"/>' +
    '<path d="M60 64Q72 62 80 68" fill="none" stroke="#e0b84c" stroke-width="1.8" stroke-dasharray="3 2.500"/>' +
    '<path d="M40 14V40" stroke="#c98a52" stroke-width="3" opacity=".6" fill="none"/>' +
    // sole and heel
    '<path d="M30 85H90Q97 85 96 80L95 78H30Z" fill="#3b2110"/>' +
    '<rect x="30" y="85" width="15" height="10" rx="1.500" fill="#3b2110"/></g>');
  const BEANS = svg('0 0 100 100',
    '<g stroke="#2a1508" stroke-width="2.2">' +
    '<path d="M24 24V82Q24 90 50 92Q76 90 76 82V24Z" fill="#c9ccd1"/>' +
    '<path d="M24 36H76V72H24Z" fill="#c0392b"/>' +
    '<path d="M24 36H76M24 72H76" fill="none" stroke="#6b2316" stroke-width="1.6"/>' +
    '<ellipse cx="50" cy="24" rx="26" ry="7" fill="#e3e5e8"/>' +
    '<ellipse cx="50" cy="24" rx="19" ry="4.500" fill="none" stroke="#9a9da3" stroke-width="1.4"/>' +
    '<circle cx="50" cy="23" r="3" fill="none" stroke="#6f7176" stroke-width="2"/>' +
    '<text x="50" y="51" text-anchor="middle" font-family="Rye,Georgia,serif" font-weight="bold" font-size="14" fill="#fff6dc" stroke="none">BEANS</text>' +
    '<ellipse cx="42" cy="62" rx="5" ry="3" fill="#e8c27a" stroke="#6b4a00" stroke-width="1.2" transform="rotate(-20 42 62)"/>' +
    '<ellipse cx="55" cy="63" rx="5" ry="3" fill="#e8c27a" stroke="#6b4a00" stroke-width="1.2" transform="rotate(15 55 63)"/>' +
    '<path d="M31 26V82" stroke="#fff" stroke-width="3" opacity=".5" fill="none"/></g>');
  const CAMPFIRE = svg('0 0 100 100',
    '<g stroke="#2a1508" stroke-width="2">' +
    // flames
    '<path d="M50 6C58 22 74 32 72 54C71 68 60 76 50 76C40 76 29 68 28 54C27 40 38 32 41 20C45 27 48 17 50 6Z" fill="#ff7a1a"/>' +
    '<path d="M50 34C56 44 64 50 62 61C61 69 55 73 50 73C45 73 39 69 38 61C37 52 45 46 50 34Z" fill="#ffd35a" stroke="#d98a00" stroke-width="1.4"/>' +
    // crossed logs
    '<rect x="12" y="76" width="76" height="11" rx="5.500" fill="#6b3a1e" transform="rotate(-13 50 81)"/>' +
    '<rect x="12" y="76" width="76" height="11" rx="5.500" fill="#7d4524" transform="rotate(13 50 81)"/>' +
    '<ellipse cx="83" cy="68" rx="3" ry="5" fill="#c68a50" stroke-width="1.400" transform="rotate(13 83 68)"/>' +
    '<ellipse cx="17" cy="68" rx="3" ry="5" fill="#c68a50" stroke-width="1.400" transform="rotate(-13 17 68)"/>' +
    // ring of stones
    '<ellipse cx="14" cy="92" rx="8" ry="5" fill="#9a9da3"/><ellipse cx="30" cy="95" rx="8" ry="4.500" fill="#7d7f85"/>' +
    '<ellipse cx="50" cy="96" rx="8" ry="4" fill="#9a9da3"/><ellipse cx="70" cy="95" rx="8" ry="4.500" fill="#7d7f85"/><ellipse cx="86" cy="92" rx="8" ry="5" fill="#9a9da3"/></g>');
  const FACES = [COWBOYHAT, REVOLVER, '🐎', BOOT, '🌵', '🍺', '💰', '⭐', '🐂',
    '🦅', '🐍', '🔔', '🎩', '🚂', '⛏️', '🔑', '🐺', '🦌',
    STAGECOACH, BEANS, CAMPFIRE, '⛺', '🌙', '☀️', '🎲', ACESPADES, '🎻', PIANO,
    '🔨', '🏆', '💎', NATIVE,'🦂', NUGGETS, WHISKEY, WHISKEYGLASS];
  // a faint colour band per group of 9 helps tell tiles apart at a glance
  const BANDS = ['#c0392b', '#2d6fb0', '#2e8b57', '#b8841f'];

  const boardEl = $('board'), stage = $('stage');
  let types = [], alive = new Uint8Array(L.N), els = [], history = [], selected = -1;
  let moveCount = 0, seconds = 0, timer = null, started = false, over = false, hintTimer = null;
  let muted = localStorage.getItem('mj.muted') === '1';
  let uw = 20, uh = 24;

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
    pick: () => tone(1100, 0.05, 'square', 0.05),
    match: () => { tone(660, 0.07, 'triangle', 0.14); tone(990, 0.14, 'triangle', 0.14, 0.06); },
    bad: () => tone(130, 0.16, 'sawtooth', 0.09),
    undo: () => tone(500, 0.1, 'triangle', 0.09, 0, 300),
    shuffle: () => { for (let i = 0; i < 6; i++) tone(500 + Math.random() * 600, 0.04, 'square', 0.04, i * 0.05); },
    win: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.22, 'triangle', 0.13, i * 0.12))
  };

  /* ---------- layout ---------- */
  function size() {
    const w = stage.clientWidth;
    const availH = Math.max(260, window.innerHeight - stage.getBoundingClientRect().top - 24);
    uw = Math.max(8, Math.floor(Math.min(w / 30.8, availH / (16 * 1.22 + .8))));
    uh = uw * 1.22;
    boardEl.style.setProperty('--uw', uw + 'px');
    boardEl.style.setProperty('--uh', uh + 'px');
    boardEl.style.width = Math.ceil(30 * uw + uw * 0.8) + 'px';
    boardEl.style.height = Math.ceil(16 * uh + uh * 0.5) + 'px';
    els.forEach((el, i) => place(el, i));
  }
  function place(el, i) {
    const p = L.LAYOUT[i], off = uw * 0.2;
    el.style.left = (p.x * uw - p.z * off + uw * 0.3) + 'px';
    el.style.top = (p.y * uh - p.z * off + uh * 0.2) + 'px';
    el.style.zIndex = p.z * 10 + 1;
  }

  /* ---------- build & render ---------- */
  function build() {
    boardEl.innerHTML = '';
    els = types.map((t, i) => {
      const el = document.createElement('div');
      el.className = 'tile';
      el.dataset.i = i;
      el.innerHTML = `<span class="band" style="background:${BANDS[Math.floor(t / 9)]}"></span><span class="gl">${FACES[t]}</span>`;
      el.addEventListener('click', () => onTile(i));
      boardEl.appendChild(el);
      place(el, i);
      return el;
    });
    refresh();
  }

  let availCount = 0;
  function refresh() {
    let left = 0;
    for (let i = 0; i < L.N; i++) {
      if (!alive[i]) { els[i].style.display = 'none'; continue; }
      left++;
      els[i].style.display = '';
      els[i].classList.toggle('blocked', !L.isFree(i, alive));
      els[i].classList.toggle('sel', i === selected);
    }
    availCount = L.moves(types, alive).length;
    $('left').textContent = left;
    $('avail').textContent = availCount;
    $('moves').textContent = moveCount;
    $('btnUndo').disabled = !history.length || over;
    $('btnHint').disabled = over || !left;
    $('btnShuffle').classList.toggle('pulse', !over && left > 0 && availCount === 0);
    if (!over && left > 0 && availCount === 0) message('No more matches. Press Shuffle to re-deal the tiles.', 'bad');
    return left;
  }
  const message = (t, cls = '') => { const m = $('msg'); m.textContent = t; m.className = 'msg ' + cls; };
  const fmt = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');

  function startTimer() {
    if (started) return;
    started = true;
    timer = setInterval(() => { seconds++; $('time').textContent = fmt(seconds); }, 1000);
  }

  /* ---------- play ---------- */
  function clearHint() { clearTimeout(hintTimer); els.forEach(e => e.classList.remove('hint')); }

  function onTile(i) {
    if (over || !alive[i]) return;
    audio(); startTimer(); clearHint();
    if (!L.isFree(i, alive)) { SFX.bad(); shake(i); return; }
    if (selected === -1) { selected = i; SFX.pick(); refresh(); return; }
    if (selected === i) { selected = -1; refresh(); return; }
    if (types[selected] === types[i]) {
      remove(selected, i);
    } else {
      SFX.bad(); shake(i); selected = i; SFX.pick(); refresh();
    }
  }
  function shake(i) {
    els[i].classList.remove('shake'); void els[i].offsetWidth; els[i].classList.add('shake');
  }

  function remove(a, b) {
    alive[a] = alive[b] = 0;
    history.push([a, b]);
    selected = -1; moveCount++;
    SFX.match();
    message('');
    const left = refresh();
    if (left === 0) win();
  }

  function win() {
    over = true;
    clearInterval(timer);
    SFX.win();
    const best = +localStorage.getItem('mj.best') || 0;
    const isBest = !best || seconds < best;
    if (isBest) localStorage.setItem('mj.best', seconds);
    $('winText').innerHTML = 'You cleared the board in <b>' + fmt(seconds) + '</b> with ' + moveCount + ' matches.' +
      (isBest ? '<br>New best time!' : '<br>Best time: ' + fmt(best));
    refresh();
    setTimeout(() => bootstrap.Modal.getOrCreateInstance($('winModal')).show(), 500);
  }

  function undo() {
    if (!history.length || over) return;
    const [a, b] = history.pop();
    alive[a] = alive[b] = 1;
    selected = -1; moveCount = Math.max(0, moveCount - 1);
    clearHint(); SFX.undo(); message('');
    refresh();
  }

  function hint() {
    if (over) return;
    const m = L.moves(types, alive);
    clearHint();
    if (!m.length) { SFX.bad(); message('No matches left. Try Shuffle.', 'bad'); return; }
    const [a, b] = m[Math.floor(Math.random() * m.length)];
    els[a].classList.add('hint'); els[b].classList.add('hint');
    hintTimer = setTimeout(clearHint, 2200);
  }

  function shuffleTiles() {
    if (over) return;
    const t = L.reshuffle(types, alive);
    if (!t) return;
    types = t; selected = -1; history = []; clearHint(); SFX.shuffle();   // undo can't cross a re-deal
    message('Tiles re-dealt.');
    // update faces in place
    els.forEach((el, i) => {
      el.querySelector('.band').style.background = BANDS[Math.floor(Math.max(0, types[i]) / 9)];
      if (types[i] >= 0) el.querySelector('.gl').innerHTML = FACES[types[i]];
    });
    refresh();
  }

  function newGame(ask = true) {
    if (ask && started && !over && L.N - alive.reduce((a, b) => a + b, 0) > 0 &&
        !confirm('Start a new game? Your current game will be lost.')) return;
    clearInterval(timer); clearHint();
    types = L.newGame();
    alive = new Uint8Array(L.N).fill(1);
    history = []; selected = -1; moveCount = 0; seconds = 0; started = false; over = false;
    $('time').textContent = '0:00';
    message('Match two free tiles. A tile is free if nothing is on top and its left or right side is open.');
    build();
    size();
  }

  /* ---------- controls ---------- */
  $('btnNew').addEventListener('click', () => newGame(true));
  $('btnAgain').addEventListener('click', () => { bootstrap.Modal.getOrCreateInstance($('winModal')).hide(); newGame(false); });
  $('btnUndo').addEventListener('click', undo);
  $('btnHint').addEventListener('click', hint);
  $('btnShuffle').addEventListener('click', shuffleTiles);
  $('btnMenu').addEventListener('click', e => {
    if (started && !over && history.length && !confirm('You are in the middle of a game. Leave and lose your progress?')) e.preventDefault();
  });
  const soundBtn = $('btnSound');
  const paintSound = () => { soundBtn.textContent = muted ? 'Sound: Off' : 'Sound: On'; };
  soundBtn.addEventListener('click', e => {
    e.preventDefault();
    muted = !muted; localStorage.setItem('mj.muted', muted ? '1' : '0'); paintSound();
    if (!muted) SFX.pick();
  });
  paintSound();
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); }
    else if (e.key.toLowerCase() === 'h') hint();
  });
  window.addEventListener('contextmenu', e => e.preventDefault());
  window.addEventListener('resize', size);
  window.addEventListener('orientationchange', () => setTimeout(size, 200));

  /* ---------- start ---------- */
  newGame(false);
})();
