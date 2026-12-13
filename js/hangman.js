/* Mudroom Saloon Hangman - western words, six wrong guesses */
const HangmanLogic = (() => {
  const MAX_WRONG = 6;
  const WORDS = {
    'Wild West': ['SHERIFF', 'DEPUTY', 'OUTLAW', 'BANDIT', 'SALOON', 'STAGECOACH', 'REVOLVER', 'RIFLE', 'HOLSTER', 'SPURS',
      'LASSO', 'RODEO', 'CORRAL', 'RANCH', 'PRAIRIE', 'FRONTIER', 'POSSE', 'BOUNTY', 'SADDLE', 'STIRRUP', 'CHAPS',
      'BANDANA', 'TUMBLEWEED', 'CANYON', 'PROSPECTOR', 'NUGGET', 'BOOT HILL', 'STAMPEDE', 'WAGON TRAIN', 'HIGH NOON',
      'GOLD RUSH', 'WILD WEST', 'COVERED WAGON', 'PONY EXPRESS', 'SIX SHOOTER', 'CATTLE DRIVE', 'WANTED POSTER',
      'MARSHAL', 'GUNSLINGER', 'DESPERADO', 'RUSTLER', 'CATTLE RUSTLER', 'BOUNTY HUNTER', 'GAMBLER', 'CARD SHARK', 'POKER FACE', 'SHOWDOWN', 'DUEL', 'GUNFIGHT', 'QUICK DRAW', 'SHOOTOUT', 'AMBUSH', 'HIDEOUT', 'JAILHOUSE', 'GALLOWS', 'VIGILANTE', 'FRONTIERSMAN', 'PIONEER', 'SETTLER', 'HOMESTEAD', 'HOMESTEADER', 'COWBOY', 'COWGIRL', 'COWHAND', 'WRANGLER', 'TRAIL BOSS', 'CHUCK WAGON', 'ROUNDUP', 'BRANDING IRON', 'HITCHING POST', 'WATERING HOLE', 'BOARDWALK', 'SWINGING DOORS', 'WHISKEY BARREL', 'PIANO PLAYER', 'DANCE HALL', 'BARTENDER', 'TENDERFOOT', 'GREENHORN', 'OLD TIMER', 'STAGE ROBBERY', 'TRAIN ROBBERY', 'GOLD MINE', 'SILVER MINE', 'PANNING FOR GOLD', 'LAND RUSH', 'MANIFEST DESTINY', 'WAGON WHEEL', 'SUNDOWN', 'POWDER KEG', 'DYNAMITE', 'TIN STAR', 'BADGE', 'LAWMAN', 'RANGER', 'TEXAS RANGER', 'CAVALRY', 'SCOUT', 'TRAPPER', 'MOUNTAIN MAN', 'MEDICINE SHOW', 'SNAKE OIL', 'CIRCUIT RIDER', 'PREACHER', 'UNDERTAKER', 'PEACEMAKER', 'WINCHESTER', 'DERRINGER', 'SHOTGUN', 'BULLWHIP', 'SADDLE SORE'],
    'Animals': ['BUFFALO', 'COYOTE', 'RATTLESNAKE', 'ARMADILLO', 'ROADRUNNER', 'SCORPION', 'MUSTANG', 'LONGHORN',
      'PRONGHORN', 'EAGLE', 'VULTURE', 'BADGER', 'JACKRABBIT', 'TARANTULA', 'BOBCAT', 'COUGAR', 'RACCOON', 'PORCUPINE',
      'ANTELOPE', 'GRIZZLY', 'BEAVER', 'SKUNK', 'DONKEY', 'BURRO', 'GILA MONSTER', 'PRAIRIE DOG', 'MOUNTAIN LION',
      'BISON', 'ELK', 'MOOSE', 'WOLF', 'RED FOX', 'GRAY WOLF', 'BIGHORN SHEEP', 'MOUNTAIN GOAT', 'PRAIRIE CHICKEN', 'WILD TURKEY', 'QUAIL', 'PHEASANT', 'HAWK', 'FALCON', 'OWL', 'OSPREY', 'CONDOR', 'PELICAN', 'HERON', 'WOODPECKER', 'MEADOWLARK', 'HUMMINGBIRD', 'SIDEWINDER', 'COPPERHEAD', 'GARTER SNAKE', 'KING SNAKE', 'IGUANA', 'HORNED TOAD', 'LIZARD', 'TORTOISE', 'BULLFROG', 'JAVELINA', 'WILD BOAR', 'OPOSSUM', 'CHIPMUNK', 'SQUIRREL', 'GOPHER', 'MUSKRAT', 'WEASEL', 'FERRET', 'LYNX', 'PANTHER', 'JAGUAR', 'MULE', 'PONY', 'STALLION', 'MARE', 'FOAL', 'BRONCO', 'APPALOOSA', 'PALOMINO', 'SHEEPDOG', 'STEER', 'HEIFER'],
    'Food & Drink': ['BISCUITS', 'BEANS', 'BACON', 'COFFEE', 'WHISKEY', 'BARBECUE', 'CORNBREAD', 'STEW', 'JERKY', 'PANCAKES',
      'MOLASSES', 'SARSAPARILLA', 'CHILI', 'SOURDOUGH', 'APPLE PIE', 'PEACH COBBLER', 'FRIED CHICKEN', 'SALT PORK',
      'BEEF STEW', 'HONEY', 'SAUSAGE', 'BUTTERMILK', 'FLAPJACKS', 'ROOT BEER', 'CORN ON THE COB',
      'BEEF JERKY', 'HARDTACK', 'SALT BEEF', 'HOT COFFEE', 'CAMPFIRE COFFEE', 'CORN PONE', 'JOHNNYCAKE', 'BISCUITS AND GRAVY', 'SAUSAGE GRAVY', 'SKILLET', 'DUTCH OVEN', 'COBBLER', 'PUMPKIN PIE', 'PECAN PIE', 'BLACKBERRY PIE', 'CHERRY PIE', 'SWEET POTATO', 'MASHED POTATOES', 'FRIED POTATOES', 'ROAST BEEF', 'POT ROAST', 'BEEF BRISKET', 'PULLED PORK', 'SPARE RIBS', 'PORK CHOPS', 'CHICKEN AND DUMPLINGS', 'DUMPLINGS', 'CHICKEN POT PIE', 'MEATLOAF', 'CHILI CON CARNE', 'TAMALES', 'TORTILLAS', 'ENCHILADAS', 'REFRIED BEANS', 'PINTO BEANS', 'BLACK EYED PEAS', 'COLLARD GREENS', 'OKRA', 'CORN CHOWDER', 'CORNMEAL', 'GRITS', 'OATMEAL', 'MAPLE SYRUP', 'SUGAR COOKIES', 'GINGERBREAD', 'LEMONADE', 'SWEET TEA', 'CIDER', 'ROOT BEER FLOAT', 'RED EYE GRAVY'],
    'Places': ['TOMBSTONE', 'DEADWOOD', 'ABILENE', 'LARAMIE', 'SANTA FE', 'ALAMO', 'ARIZONA', 'NEVADA', 'TEXAS', 'WYOMING',
      'MONTANA', 'COLORADO', 'OKLAHOMA', 'KANSAS', 'NEBRASKA', 'UTAH', 'DAKOTA', 'OREGON TRAIL', 'MISSISSIPPI',
      'GRAND CANYON', 'MONUMENT VALLEY', 'ROCKY MOUNTAINS', 'RIO GRANDE', 'CHISHOLM TRAIL', 'DODGE CITY', 'DEATH VALLEY',
      'AUSTIN', 'DALLAS', 'HOUSTON', 'SAN ANTONIO', 'EL PASO', 'PHOENIX', 'TUCSON', 'ALBUQUERQUE', 'DENVER', 'CHEYENNE', 'BOISE', 'RENO', 'LAS VEGAS', 'CARSON CITY', 'SALT LAKE CITY', 'SACRAMENTO', 'SAN FRANCISCO', 'VIRGINIA CITY', 'SILVERTON', 'LEADVILLE', 'DURANGO', 'FORT WORTH', 'WICHITA', 'TOPEKA', 'OMAHA', 'FARGO', 'BISMARCK', 'RAPID CITY', 'BILLINGS', 'HELENA', 'SANTA FE TRAIL', 'OLD SPANISH TRAIL', 'MISSOURI RIVER', 'PECOS RIVER', 'COLORADO RIVER', 'SNAKE RIVER', 'PLATTE RIVER', 'BLACK HILLS', 'BADLANDS', 'SIERRA NEVADA', 'YELLOWSTONE', 'YOSEMITE', 'MOJAVE DESERT', 'SONORAN DESERT', 'PAINTED DESERT', 'FOUR CORNERS', 'DEVILS TOWER', 'MOUNT RUSHMORE', 'PANHANDLE', 'NEW MEXICO', 'IDAHO', 'CALIFORNIA'],
    'Everyday Things': ['ADVENTURE', 'MOUNTAIN', 'BLANKET', 'LANTERN', 'CAMPFIRE', 'HORSESHOE', 'SADDLEBAG', 'WHISTLE',
      'GUITAR', 'HARMONICA', 'BANJO', 'TELEGRAM', 'RAILROAD', 'LOCOMOTIVE', 'TELEGRAPH', 'BLACKSMITH', 'GENERAL STORE',
      'POCKET WATCH', 'PLAYING CARDS', 'WHEELBARROW', 'BARBED WIRE', 'WINDMILL', 'LEATHER', 'COWBELL', 'CANTEEN',
      'ROPE', 'BUCKET', 'SHOVEL', 'PICKAXE', 'HAMMER', 'ANVIL', 'BELLOWS', 'BRIDLE', 'REINS', 'SADDLE BLANKET', 'CINCH', 'BEDROLL', 'TENT', 'KETTLE', 'FRYING PAN', 'COFFEE POT', 'TIN PLATE', 'CANDLE', 'MATCHBOX', 'TOBACCO', 'PIPE', 'SPITTOON', 'ROCKING CHAIR', 'PORCH SWING', 'QUILT', 'RAIN BARREL', 'PUMP HANDLE', 'HAY BALE', 'PITCHFORK', 'SCARECROW', 'FENCE POST', 'BARN DOOR', 'WEATHERVANE', 'CHURCH BELL', 'SCHOOLHOUSE', 'LETTER', 'POSTCARD', 'MAILBAG', 'TELESCOPE', 'SPYGLASS', 'COMPASS', 'POCKET KNIFE', 'BOWIE KNIFE', 'FIDDLE', 'ACCORDION', 'MUSIC BOX', 'DOMINOES', 'CHECKERS', 'DICE', 'TOP HAT']
  };
  const CATEGORIES = Object.keys(WORDS);

  const shuffle = a => {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  // a "bag" per category so a word does not repeat until every word has been used
  const bags = {};
  function pickWord(category) {
    const key = category && WORDS[category] ? category : 'Any';
    if (!bags[key] || !bags[key].length) {
      const pool = key === 'Any' ? CATEGORIES.flatMap(c => WORDS[c].map(w => ({ w, c }))) : WORDS[key].map(w => ({ w, c: key }));
      bags[key] = shuffle(pool);
    }
    return bags[key].pop();
  }
  const letters = word => [...new Set(word.replace(/[^A-Z]/g, ''))];
  const isSolved = (word, guessed) => letters(word).every(l => guessed.has(l));

  return { WORDS, CATEGORIES, MAX_WRONG, pickWord, letters, isSolved };
})();
if (typeof module !== 'undefined') module.exports = HangmanLogic;

/* ------------------------------ UI ------------------------------ */
if (typeof document !== 'undefined') (() => {
  'use strict';
  const L = HangmanLogic;
  const $ = id => document.getElementById(id);
  const ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];

  let word = '', category = '', guessed = new Set(), wrong = 0, over = false, hinted = false;
  let wins = +localStorage.getItem('hm.wins') || 0, losses = +localStorage.getItem('hm.losses') || 0;
  let streak = +localStorage.getItem('hm.streak') || 0, bestStreak = +localStorage.getItem('hm.best') || 0;
  let muted = localStorage.getItem('hm.muted') === '1';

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
    hit: () => { tone(880, 0.07, 'triangle', 0.13); tone(1320, 0.1, 'triangle', 0.1, 0.05); },
    miss: () => tone(150, 0.2, 'sawtooth', 0.09, 0, 90),
    buzz: () => tone(130, 0.18, 'sawtooth', 0.1),
    hint: () => tone(700, 0.12, 'triangle', 0.1, 0, 1000),
    win: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.18, 'triangle', 0.13, i * 0.1)),
    lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, 'sawtooth', 0.08, i * 0.22))
  };

  /* ---------- keyboard ---------- */
  const kb = $('keyboard');
  const keyEls = {};
  ROWS.forEach(r => {
    const row = document.createElement('div');
    row.className = 'krow';
    [...r].forEach(ch => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'key'; b.textContent = ch;
      b.addEventListener('click', () => guess(ch));
      keyEls[ch] = b; row.appendChild(b);
    });
    kb.appendChild(row);
  });

  /* ---------- category menu ---------- */
  const catSel = $('category');
  catSel.innerHTML = '<option value="Any">Any category</option>' + L.CATEGORIES.map(c => `<option>${c}</option>`).join('');
  catSel.value = localStorage.getItem('hm.cat') || 'Any';
  if (catSel.selectedIndex < 0) catSel.value = 'Any';

  /* ---------- rendering ---------- */
  const PARTS = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'];
  function render() {
    // gallows figure: one part per wrong guess
    PARTS.forEach((id, i) => $(id).classList.toggle('show', wrong > i));
    // word
    const w = $('word');
    w.innerHTML = '';
    // each word is its own non-breaking group, so a long phrase only wraps at the spaces
    word.split(' ').forEach(part => {
      const g = document.createElement('div');
      g.className = 'wd';
      [...part].forEach(ch => {
        const s = document.createElement('span');
        s.className = 'ltr';
        if (guessed.has(ch)) s.textContent = ch;
        else if (over) { s.textContent = ch; s.classList.add('missed'); }
        g.appendChild(s);
      });
      w.appendChild(g);
    });
    // keys
    Object.entries(keyEls).forEach(([ch, b]) => {
      const used = guessed.has(ch);
      b.disabled = over;
      b.classList.toggle('used', used);   // stays clickable so a repeat pick can buzz
      b.classList.toggle('good', used && word.includes(ch));
      b.classList.toggle('bad', used && !word.includes(ch));
    });
    $('wrongCount').textContent = wrong + ' / ' + L.MAX_WRONG;
    $('catName').textContent = category;
    $('btnHint').disabled = over || hinted || wrong >= L.MAX_WRONG - 1;
    $('stats').textContent = `Wins ${wins} · Losses ${losses} · Streak ${streak} · Best ${bestStreak}`;
  }
  const message = (t, cls = '') => { const m = $('msg'); m.textContent = t; m.className = 'msg ' + cls; };

  /* ---------- play ---------- */
  function newWord(ask = true) {
    if (ask && !over && (guessed.size > 0) && !confirm('Give up on this word and start a new one? It counts as a loss.')) return;
    if (ask && !over && guessed.size > 0) recordLoss();
    const pick = L.pickWord(catSel.value);
    word = pick.w; category = pick.c;
    guessed = new Set(); wrong = 0; over = false; hinted = false;
    message('Guess a letter, partner.');
    $('scene').classList.remove('won', 'lost');
    render();
  }

  function recordLoss() { losses++; streak = 0; save(); }
  function save() {
    bestStreak = Math.max(bestStreak, streak);
    localStorage.setItem('hm.wins', wins); localStorage.setItem('hm.losses', losses);
    localStorage.setItem('hm.streak', streak); localStorage.setItem('hm.best', bestStreak);
  }

  function guess(ch) {
    if (over) return;
    if (guessed.has(ch)) { audio(); SFX.buzz(); return; }
    audio();
    guessed.add(ch);
    if (word.includes(ch)) {
      SFX.hit();
      if (L.isSolved(word, guessed)) return finish(true);
      message('Yep, there\'s a ' + ch + '.');
    } else {
      wrong++;
      SFX.miss();
      if (wrong >= L.MAX_WRONG) return finish(false);
      message('No ' + ch + ' in this one. ' + (L.MAX_WRONG - wrong) + (L.MAX_WRONG - wrong === 1 ? ' guess' : ' guesses') + ' left.', 'bad');
    }
    render();
  }

  function finish(won) {
    over = true;
    if (won) {
      wins++; streak++; save();
      message('You got it!', 'good');
      $('scene').classList.add('won');
      SFX.win();
    } else {
      recordLoss();
      message('OUTLAW HANGED!', 'bad');
      $('scene').classList.add('lost');
      SFX.lose();
    }
    render();
  }

  function hint() {
    if (over || hinted || wrong >= L.MAX_WRONG - 1) return;
    const left = L.letters(word).filter(l => !guessed.has(l));
    if (!left.length) return;
    const ch = left[Math.floor(Math.random() * left.length)];
    hinted = true;
    guessed.add(ch);
    wrong++;                                    // a hint costs one life
    SFX.hint();
    if (L.isSolved(word, guessed)) return finish(true);
    message('Hint: there\'s a ' + ch + ' (that cost you a move).');
    render();
  }

  /* ---------- controls ---------- */
  $('btnNew').addEventListener('click', () => newWord(true));
  $('btnHint').addEventListener('click', hint);
  catSel.addEventListener('change', () => { localStorage.setItem('hm.cat', catSel.value); newWord(true); });
  $('btnMenu').addEventListener('click', e => {
    if (!over && guessed.size > 0 && !confirm('You are in the middle of a word. Leave the game?')) e.preventDefault();
  });
  const soundBtn = $('btnSound');
  const paintSound = () => { soundBtn.textContent = muted ? 'Sound: Off' : 'Sound: On'; };
  soundBtn.addEventListener('click', e => {
    e.preventDefault();
    muted = !muted; localStorage.setItem('hm.muted', muted ? '1' : '0'); paintSound();
    if (!muted) SFX.hit();
  });
  paintSound();
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (['SELECT', 'INPUT', 'BUTTON'].includes(e.target.tagName) && e.key === 'Enter') return;
    if (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT') return;
    const k = e.key.toUpperCase();
    if (/^[A-Z]$/.test(k)) guess(k);
    else if (e.key === 'Enter' && over) { e.preventDefault(); newWord(false); }
  });
  window.addEventListener('contextmenu', e => e.preventDefault());

  /* ---------- start ---------- */
  newWord(false);
})();
