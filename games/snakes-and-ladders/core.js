/*
 * core.js — Snakes and Ladders rules engine.
 *
 * Pure logic only: no DOM, no timers, no storage, no rendering. The same
 * file runs in the browser (as window.SnakesCore) and in Node
 * (require("./core.js")), which is how the test suite and the board
 * simulations exercise exactly the rules the page plays by.
 *
 * THE RULES, as this engine plays them
 * ------------------------------------
 * 1.  A 10 x 10 board, 1 at the bottom left, 100 at the top left, the
 *     numbers snaking back and forth along each row. Everyone starts
 *     off the board on 0 and any roll gets you moving.
 * 2.  An exact roll is needed to land on 100. Overshoot and you bounce:
 *     you walk up to 100, then the leftover steps walk you back down.
 *     From 98, a roll of 4 goes 99, 100, 99, 98 — you finish on 98,
 *     and whatever waits on 98 (snake included) still applies.
 * 3.  A six earns another roll.
 * 4.  Three sixes in one turn cancel the whole turn. The third six is
 *     not moved at all, and both players go back to the squares they
 *     held when the turn began (so a swap made earlier in that turn is
 *     undone too). Then the turn passes.
 * 5.  Land on a snake's head and it swallows you down to its tail.
 *     Land on the foot of a ladder and you climb it.
 * 6.  Special squares (optional, on by default):
 *       "again" — roll again, whatever you rolled to get there.
 *       "miss"  — you miss your next turn. Landing here also ends this
 *                 turn at once, even if a six brought you.
 *       "swap"  — you and the other player trade squares.
 *     Nothing chains. A snake tail, a ladder top and the square a swap
 *     leaves you on never trigger anything further, and the board
 *     validator keeps every destination clear of heads, feet and
 *     specials so a chain can't even be drawn.
 * 7.  First player to land exactly on 100 wins.
 *
 * The die is the same for everyone: rollDie() draws from
 * crypto.getRandomValues with rejection sampling (values that would
 * bias the faces are thrown away), so there's no modulo skew and no
 * hidden hand for either side.
 */
(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.SnakesCore = api;
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var SIZE = 100;

  /* ------------------------------------------------------------------ *
   * The ten boards
   *
   * snakes:   head -> tail        ladders: foot -> top
   * specials: square -> "again" | "miss" | "swap"
   *
   * Difficulty was tuned by simulation, not by feel: tests/simulate.js
   * plays thousands of solo classic games per board and the average
   * number of rolls to finish climbs steadily from Sinharaja to The
   * Last Climb. See tests/simulation-results.md for the numbers.
   * Visual themes (palette, scenery) live in game.js, keyed by id.
   * ------------------------------------------------------------------ */
  var BOARDS = [
    {
      id: "sinharaja",
      name: "Sinharaja Forest",
      nameSi: "සිංහරාජ වනාන්තරය",
      snakes: { 17: 6, 34: 12, 54: 24, 68: 38, 76: 46, 89: 58, 97: 78 },
      ladders: { 3: 36, 8: 31, 20: 48, 28: 66, 39: 71, 52: 82, 63: 88, 72: 92 },
      specials: { 14: "again", 44: "swap", 60: "miss", 85: "again" }
    },
    {
      id: "colombo",
      name: "Colombo",
      nameSi: "කොළඹ",
      snakes: { 16: 6, 36: 14, 52: 26, 64: 34, 78: 44, 88: 54, 95: 66 },
      ladders: { 4: 32, 9: 38, 21: 50, 30: 63, 42: 72, 55: 82, 67: 90 },
      specials: { 12: "again", 40: "swap", 60: "miss", 85: "again" }
    },
    {
      id: "galle",
      name: "Galle Fort",
      nameSi: "ගාලු කොටුව",
      snakes: { 18: 5, 38: 16, 55: 28, 68: 40, 80: 52, 90: 62, 96: 72 },
      ladders: { 3: 30, 10: 36, 22: 50, 33: 64, 45: 74, 58: 84, 70: 92 },
      specials: { 14: "again", 42: "miss", 60: "swap", 86: "again" }
    },
    {
      id: "hillcountry",
      name: "Hill Country",
      nameSi: "කඳුකරය",
      snakes: { 17: 6, 40: 18, 57: 30, 70: 42, 82: 54, 91: 64, 97: 74 },
      ladders: { 4: 30, 11: 38, 24: 52, 36: 66, 48: 76, 62: 86, 73: 92 },
      specials: { 14: "again", 44: "swap", 60: "miss", 88: "again" }
    },
    {
      id: "sea",
      name: "Under the Sea",
      nameSi: "මුහුද යට",
      snakes: { 16: 5, 38: 14, 56: 26, 72: 42, 84: 54, 94: 70, 97: 80 },
      ladders: { 3: 28, 12: 36, 25: 50, 40: 64, 52: 76, 66: 88, 75: 92 },
      specials: { 18: "again", 44: "miss", 60: "swap", 86: "again" }
    },
    {
      id: "yala",
      name: "Yala",
      nameSi: "යාළ",
      snakes: { 15: 4, 36: 12, 54: 24, 70: 40, 83: 52, 92: 66, 98: 74 },
      ladders: { 3: 28, 11: 34, 23: 48, 38: 62, 50: 74, 64: 86, 72: 90 },
      specials: { 19: "again", 42: "swap", 68: "miss", 88: "again" }
    },
    {
      id: "sigiriya",
      name: "Sigiriya",
      nameSi: "සීගිරිය",
      snakes: { 16: 6, 38: 14, 46: 28, 56: 26, 72: 42, 85: 50, 93: 68, 98: 76 },
      ladders: { 5: 30, 13: 34, 24: 50, 40: 64, 52: 76, 66: 88, 74: 92 },
      specials: { 20: "again", 44: "miss", 60: "swap", 90: "again" }
    },
    {
      id: "monsoon",
      name: "Monsoon",
      nameSi: "මෝසම",
      snakes: { 15: 5, 36: 13, 54: 24, 70: 40, 84: 56, 92: 68, 99: 60 },
      ladders: { 4: 28, 12: 34, 22: 48, 38: 58, 50: 76, 62: 86, 74: 90 },
      specials: { 18: "again", 42: "swap", 66: "miss", 88: "again" }
    },
    {
      id: "adamspeak",
      name: "Adam's Peak",
      nameSi: "ශ්‍රී පාදය",
      snakes: { 16: 6, 38: 14, 56: 26, 72: 42, 86: 58, 93: 70, 99: 54 },
      ladders: { 5: 30, 13: 36, 23: 48, 40: 64, 52: 76, 66: 82, 74: 90 },
      specials: { 19: "again", 44: "miss", 60: "swap", 84: "again" }
    },
    {
      id: "lastclimb",
      name: "The Last Climb",
      nameSi: "අවසන් නැග්ම",
      snakes: { 15: 5, 36: 12, 45: 27, 54: 24, 70: 40, 84: 56, 91: 66, 99: 48 },
      ladders: { 4: 26, 11: 34, 22: 46, 38: 60, 50: 74, 64: 82, 72: 88 },
      specials: { 18: "again", 42: "swap", 68: "miss", 86: "again" }
    }
  ];

  /* Object keys arrive as strings; coerce them once so the rest of the
   * engine (and the page) can treat squares as numbers throughout. */
  function intMap(obj) {
    var out = {};
    Object.keys(obj).forEach(function (k) {
      var v = obj[k];
      out[Number(k)] = typeof v === "number" ? v : v;
    });
    return out;
  }
  BOARDS.forEach(function (b) {
    b.snakes = intMap(b.snakes);
    b.ladders = intMap(b.ladders);
    b.specials = intMap(b.specials);
  });

  function findBoard(id) {
    var all = BOARDS.concat(typeof NEW_BOARDS !== "undefined" ? NEW_BOARDS : []).concat(typeof SEASONAL_BOARDS !== "undefined" ? SEASONAL_BOARDS : []);
    for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i];
    return null;
  }
  function boardById(id) { return findBoard(id) || BOARDS[0]; }

  /* Named snakes. Fictional individuals with local flavour, deliberately
   * not species names: this is a game, not a field guide, and nobody
   * should learn snake identification from it. Temperament changes only
   * the theatre (waking distance, hiss, swallow pace) — never the drop.
   * Real snakes are best left alone; a bite needs a hospital. */
  var SNAKE_POOL = [
    ["Nilmini","නිල්මිණි","patient"],["Ruwan","රුවන්","hurried"],["Seetha","සීතා","sleepy"],
    ["Kalu","කළු","proud"],["Mala","මාලා","curious"],["Soma","සෝම","lazy"],
    ["Thara","තාරා","nervous"],["Gemunu","ගැමුණු","patient"],["Pini","පිණි","shy"],
    ["Wasantha","වසන්ත","hurried"],["Chandri","චන්ද්‍රී","proud"],["Banda","බණ්ඩා","sleepy"],
    ["Rathna","රත්නා","curious"],["Sudu","සුදු","shy"],["Kumari","කුමාරි","proud"],
    ["Loku","ලොකු","lazy"],["Mihiri","මිහිරි","curious"],["Dissa","දිස්සා","nervous"],
    ["Anoma","අනෝමා","patient"],["Podda","පොඩ්ඩා","hurried"],["Siri","සිරි","sleepy"],
    ["Wela","වෙලා","lazy"],["Nelum","නෙළුම්","shy"],["Raja","රාජා","proud"]
  ];
  var TEMPERAMENTS = {
    patient:{wake:6,pace:1,hiss:1,label:"patient",labelSi:"ඉවසිලිවන්ත"},
    hurried:{wake:4,pace:.72,hiss:1.25,label:"always in a hurry",labelSi:"හැමවෙලේම ඉක්මන්"},
    sleepy:{wake:3,pace:1.25,hiss:.8,label:"sleepy",labelSi:"නිදිමත"},
    proud:{wake:7,pace:1.08,hiss:.9,label:"proud",labelSi:"ආඩම්බර"},
    curious:{wake:8,pace:.92,hiss:1.1,label:"curious",labelSi:"කුතුහලයෙන් පිරුණු"},
    lazy:{wake:4,pace:1.3,hiss:.75,label:"lazy",labelSi:"කම්මැලි"},
    nervous:{wake:7,pace:.8,hiss:1.35,label:"nervous",labelSi:"කලබල"},
    shy:{wake:4,pace:1.05,hiss:.85,label:"shy",labelSi:"ලැජ්ජාශීලී"}
  };
  function hashString(str) {
    var h1=0xdeadbeef,h2=0x41c6ce57;
    str=String(str);
    for(var i=0;i<str.length;i++){var ch=str.charCodeAt(i);h1=Math.imul(h1^ch,2654435761);h2=Math.imul(h2^ch,1597334677);}
    h1=Math.imul(h1^(h1>>>16),2246822507)^Math.imul(h2^(h2>>>13),3266489909);
    h2=Math.imul(h2^(h2>>>16),2246822507)^Math.imul(h1^(h1>>>13),3266489909);
    return (h2>>>0)*4294967296+(h1>>>0);
  }
  function nameSnakes(board, seedHint) {
    var heads=Object.keys(board.snakes).map(Number).sort(function(a,b){return a-b;});
    var start=Math.abs(Math.floor(hashString(seedHint||board.id||"board")))%SNAKE_POOL.length;
    board.snakeMeta={};
    heads.forEach(function(head,i){
      var item=SNAKE_POOL[(start+i*5)%SNAKE_POOL.length];
      /* Longest/top snakes read patient or proud whatever the pool said */
      var temp=(head>=95?"patient":(head-board.snakes[head]>=38?"proud":item[2]));
      board.snakeMeta[head]={head:head,name:item[0],nameSi:item[1],temperament:temp};
    });
    return board;
  }
  function snakeMeta(board,head){
    if(!board.snakeMeta||!board.snakeMeta[head]) nameSnakes(board);
    return board.snakeMeta[head]||{head:head,name:"the snake",nameSi:"සර්පයා",temperament:"patient"};
  }
  BOARDS.forEach(function(b,i){b.themeId=b.id;b.difficulty=[1,1,2,2,3,3,4,4,5,5][i];b.avg=[38,43,45,48,53,55,60,62,69,82][i];nameSnakes(b,b.id);});

  function cloneMap(o){var out={};Object.keys(o||{}).forEach(function(k){out[Number(k)]=o[k];});return out;}
  /* A board the engine can trust the shape of. Unknown fields are dropped
   * on purpose: boards arrive from links, and links are untrusted. */
  function normalizeBoard(b){
    if(!b||typeof b!=="object") throw new Error("board must be an object");
    var out={
      id:String(b.id||"custom").slice(0,40),
      name:String(b.name||"My board").slice(0,60),
      nameSi:String(b.nameSi||b.name||"මගේ පුවරුව").slice(0,80),
      themeId:findBoard(b.themeId)&&BOARDS.some(function(x){return x.id===b.themeId;})?b.themeId:(BOARDS.some(function(x){return x.id===b.id;})?b.id:"sinharaja"),
      snakes:cloneMap(b.snakes),ladders:cloneMap(b.ladders),specials:cloneMap(b.specials)
    };
    if(b.mood)out.mood=String(b.mood).slice(0,160);
    if(b.moodSi)out.moodSi=String(b.moodSi).slice(0,200);
    if(b.difficulty)out.difficulty=b.difficulty;
    if(b.avg)out.avg=b.avg;
    if(b.group)out.group=String(b.group).slice(0,24);
    out.size=[36,100,121].indexOf(b.size)>=0?b.size:100;
    out.columns=out.size===36?6:out.size===121?11:10;
    if(Array.isArray(b.checkpoints))out.checkpoints=b.checkpoints.map(Number).filter(function(n){return n>1&&n<out.size;});
    if(b.routers){out.routers={};Object.keys(b.routers).slice(0,8).forEach(function(k){var r=b.routers[k];if(r)out.routers[Number(k)]={odd:Number(r.odd),even:Number(r.even)};});}
    if(b.currents){out.currents={};Object.keys(b.currents).slice(0,8).forEach(function(k){var r=b.currents[k];if(r)out.currents[Number(k)]={calm:Number(r.calm),flood:Number(r.flood)};});out.currentPeriodRounds=b.currentPeriodRounds||8;}
    if(b.fog)out.fog={hintRadius:Math.max(1,Math.min(6,b.fog.hintRadius||3))};
    if(b.rules&&typeof b.rules==="object")out.rules={finish:b.rules.finish==="any"?"any":"bounce",extraOnSix:b.rules.extraOnSix!==false,threeSixesForfeit:b.rules.threeSixesForfeit!==false};
    if(b.seasonal)out.seasonal=String(b.seasonal);
    if(b.nameTa)out.nameTa=String(b.nameTa).slice(0,60);
    if(b.ladderLabels)out.ladderLabels=b.ladderLabels;
    if(b.routerLabels)out.routerLabels=b.routerLabels;
    if(b.snakeMeta){out.snakeMeta={};Object.keys(b.snakeMeta).forEach(function(k){var m=b.snakeMeta[k];if(m&&TEMPERAMENTS[m.temperament])out.snakeMeta[Number(k)]={head:Number(k),name:String(m.name||"").slice(0,32),nameSi:String(m.nameSi||m.name||"").slice(0,40),temperament:m.temperament,character:m.character||"",teaching:m.teaching||"",teachingSi:m.teachingSi||""};});}
    if(!out.snakeMeta||Object.keys(out.snakeMeta).length!==Object.keys(out.snakes).length) nameSnakes(out,out.id+JSON.stringify(out.snakes));
    return out;
  }
  function freezeBoard(b){
    var out=normalizeBoard(b);
    ["snakes","ladders","specials","snakeMeta"].forEach(function(k){Object.freeze(out[k]);});
    Object.keys(out.snakeMeta).forEach(function(k){Object.freeze(out.snakeMeta[k]);});
    return Object.freeze(out);
  }

  /* ----------------------------- geometry ----------------------------- */

  /* Square -> {row, col}, row 0 at the bottom, col 0 at the left.
   * 1 is bottom-left, 10 bottom-right, 11 above 10, 100 top-left. */
  function squareToRowCol(n, columns) {
    var cols = columns || 10;
    var row = Math.floor((n - 1) / cols);
    var within = (n - 1) % cols;
    var col = row % 2 === 0 ? within : cols - 1 - within;
    return { row: row, col: col };
  }
  function boardSize(board){return (board&&board.size)||100;}
  function boardRules(board){return Object.assign({finish:"bounce",extraOnSix:true,threeSixesForfeit:true},(board&&board.rules)||{});}
  function clampedTail(board,head){
    var camps=(board.checkpoints||[]).filter(function(c){return c<=head;});
    return Math.max(board.snakes[head],camps.length?Math.max.apply(null,camps):0);
  }
  function seasonAt(board,round){var period=board.currentPeriodRounds||8;return Math.floor((round-1)/period)%2===0?"calm":"flood";}

  /* ------------------------------- die -------------------------------- */

  /* One fair die for everybody. Uses crypto.getRandomValues with
   * rejection sampling when available (252 is the largest multiple of
   * 6 below 256, so bytes 252-255 are discarded rather than skewing
   * faces 1-4). A custom random() returning [0,1) can be passed in,
   * which is what the simulations use for reproducible runs. */
  function rollDie(random) {
    if (typeof random === "function") {
      /* Rejection sampling here too: 2^32 isn't divisible by 6, and the
       * page's fairness claim shouldn't have a seeded exception. */
      var x;
      do { x = Math.floor(random() * 4294967296); } while (x >= 4294967292);
      return 1 + (x % 6);
    }
    var c = typeof crypto !== "undefined" ? crypto : null;
    if (c && c.getRandomValues) {
      var buf = new Uint8Array(1);
      do {
        c.getRandomValues(buf);
      } while (buf[0] >= 252);
      return 1 + (buf[0] % 6);
    }
    return 1 + Math.floor(Math.random() * 6);
  }

  /* Seeded PRNG (mulberry32) for reproducible simulations and tests. */
  function seededRandom(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ----------------------------- movement ----------------------------- */

  /* The squares a token steps on, in order, bouncing off 100 if the
   * roll overshoots. movePath(98, 4) -> [99, 100, 99, 98]. */
  function movePath(from, die, size) {
    size = size || SIZE;
    var path = [];
    var pos = from;
    var dir = 1;
    for (var i = 0; i < die; i++) {
      if (pos + dir > size) dir = -1;
      if (pos + dir < 0) dir = 1;
      pos += dir;
      path.push(pos);
    }
    return path;
  }

  /* Hand-rolled rather than JSON round-tripping: the simulations run
   * this millions of times, and the state shape is small and fixed. */
  function clone(s) {
    return {
      version: s.version,
      boardId: s.boardId,
      board: s.board, /* by reference: boards are immutable, see freezeBoard */
      rolls: s.rolls ? s.rolls.slice() : null,
      rules: s.rules || "classic",
      specials: s.specials,
      players: s.players.map(function (p) {
        return { pos: p.pos, skip: p.skip, rolls: p.rolls, snakes: p.snakes, ladders: p.ladders, sixes: p.sixes };
      }),
      current: s.current,
      sixesInTurn: s.sixesInTurn,
      turnStart: s.turnStart.map(function (p) { return { pos: p.pos, skip: p.skip }; }),
      winner: s.winner,
      totalRolls: s.totalRolls,
      turnNumber: s.turnNumber,
      completedTurns: s.completedTurns||0,
      revealed: (s.revealed||[]).slice()
    };
  }

  /* ------------------------------- game ------------------------------- */

  function createGame(options) {
    options = options || {};
    var board = options.board ? freezeBoard(options.board)
      : (options.boardId ? (findBoard(options.boardId) || (function(){throw new Error("unknown board: "+options.boardId);})()) : BOARDS[0]);
    var count = options.playerCount || 2;
    var players = [];
    for (var i = 0; i < count; i++) {
      players.push({ pos: 0, skip: 0, rolls: 0, snakes: 0, ladders: 0, sixes: 0 });
    }
    return {
      version: 2,
      boardId: board.id,
      board: board,
      rolls: [],
      rules: ["choice","daily"].indexOf(options.rules)>=0 ? options.rules : "classic",
      specials: options.specials !== false, /* on by default */
      players: players,
      current: 0,
      sixesInTurn: 0,
      turnStart: snapshot(players),
      winner: null,
      totalRolls: 0,
      turnNumber: 1, completedTurns: 0, revealed: []
    };
  }

  function snapshot(players) {
    return players.map(function (p) { return { pos: p.pos, skip: p.skip }; });
  }

  function isFinished(state) {
    return state.winner !== null && state.winner !== undefined;
  }

  /* Pass the turn, consuming any "miss a turn" waiting on the way.
   * Events for missed turns are appended so the page can announce
   * them rather than the turn silently staying put. */
  function endTurn(state, events) {
    var n = state.players.length;
    state.sixesInTurn = 0;
    state.turnNumber += 1;
    state.completedTurns = (state.completedTurns||0)+1;
    for (var guard = 0; guard <= n; guard++) {
      state.current = (state.current + 1) % n;
      var p = state.players[state.current];
      if (p.skip > 0) {
        p.skip -= 1;
        events.push({ type: "missTurn", player: state.current });
        if (n === 1) break;
        continue;
      }
      break;
    }
    state.turnStart = snapshot(state.players);
    events.push({ type: "turn", player: state.current });
  }

  /*
   * Apply one die roll. Pure: the input state isn't touched, and the
   * result carries the new state plus an ordered list of events the
   * page can animate and announce:
   *
   *   {type:"roll",    player, die}
   *   {type:"move",    player, from, to, path:[...], bounced}
   *   {type:"snake",   player, from:head, to:tail}
   *   {type:"ladder",  player, from:foot, to:top}
   *   {type:"special", player, kind, at, other?, from?, to?,
   *                    otherFrom?, otherTo?}
   *   {type:"extra",   player, reason:"six"|"again"}
   *   {type:"forfeit", player, restored:[{player, from, to}, ...]}
   *   {type:"missTurn",player}
   *   {type:"turn",    player}      whose turn it is now
   *   {type:"win",     player}
   */
  function applyRoll(input, die) {
    if (isFinished(input)) throw new Error("applyRoll: the game is already finished");
    if (!(die >= 1 && die <= 6 && Math.floor(die) === die)) {
      throw new Error("applyRoll: die must be an integer from 1 to 6, got " + die);
    }
    var state = clone(input);
    var board = state.board || boardById(state.boardId);
    var events = [];
    var me = state.current;
    var player = state.players[me];

    player.rolls += 1;
    state.totalRolls += 1;
    if (state.rolls) state.rolls.push(die);
    if (die === 6) {
      player.sixes += 1;
      state.sixesInTurn += 1;
    }
    events.push({ type: "roll", player: me, die: die, sixesInTurn: state.sixesInTurn });

    /* Three sixes: the third one isn't moved, and the whole turn is
     * undone — both players return to where they stood when it began. */
    if (boardRules(board).threeSixesForfeit && state.rules!=="daily" && state.sixesInTurn >= 3) {
      var restored = [];
      state.players.forEach(function (p, i) {
        var start = state.turnStart[i];
        if (p.pos !== start.pos) restored.push({ player: i, from: p.pos, to: start.pos });
        p.pos = start.pos;
        p.skip = start.skip;
      });
      events.push({ type: "forfeit", player: me, restored: restored });
      endTurn(state, events);
      return { state: state, events: events };
    }

    var from = player.pos;
    var size = boardSize(board), brules = boardRules(board);
    var path;
    if (brules.finish==="any" && from+die>=size) {
      path=[]; for(var step=from+1;step<=size;step++)path.push(step);
      if(!path.length)path=[size];
    } else {
      path = movePath(from, die, size);
      /* Routers are met by passing: the walk stops at the first one. */
      if (board.routers) {
        var ri = path.findIndex(function(n){return board.routers[n];});
        if (ri>=0) path=path.slice(0,ri+1);
      }
    }
    var landed = path[path.length - 1];
    player.pos = landed;
    events.push({
      type: "move",
      player: me,
      from: from,
      to: landed,
      path: path,
      bounced: path.indexOf(size) !== -1 && landed !== size
    });

    if (landed === size) {
      state.winner = me;
      events.push({ type: "win", player: me });
      return { state: state, events: events };
    }

    var extra = (die === 6 && brules.extraOnSix && state.rules!=="daily") ? "six" : null;
    var endsTurn = false;

    if (board.snakes[landed] !== undefined) {
      var tail = clampedTail(board, landed);
      player.pos = tail;
      player.snakes += 1;
      if(state.revealed.indexOf("snake:"+landed)<0)state.revealed.push("snake:"+landed);
      events.push({ type: "snake", player: me, from: landed, to: tail, drawnTail: board.snakes[landed], caught: tail!==board.snakes[landed] });
    } else if (board.ladders[landed] !== undefined) {
      var top = board.ladders[landed];
      player.pos = top;
      player.ladders += 1;
      if(state.revealed.indexOf("ladder:"+landed)<0)state.revealed.push("ladder:"+landed);
      events.push({ type: "ladder", player: me, from: landed, to: top });
    } else if (board.routers && board.routers[landed]) {
      var parity = die%2===0?"even":"odd";
      var routed = board.routers[landed][parity];
      player.pos = routed;
      events.push({type:"router",player:me,from:landed,to:routed,parity:parity,die:die});
    } else if (board.currents && board.currents[landed]) {
      var round = 1+Math.floor((state.completedTurns||0)/state.players.length);
      var season = seasonAt(board,round);
      player.pos = board.currents[landed][season];
      events.push({type:"current",player:me,from:landed,to:player.pos,season:season,round:round});
    } else if (state.specials && board.specials[landed]) {
      var kind = board.specials[landed];
      if (kind === "again") {
        extra = extra || "again";
        events.push({ type: "special", player: me, kind: kind, at: landed });
      } else if (kind === "miss") {
        player.skip += 1;
        endsTurn = true; /* a siesta beats a six */
        extra = null;
        events.push({ type: "special", player: me, kind: kind, at: landed });
      } else if (kind === "swap" && state.players.length > 1) {
        var other = (me + 1) % state.players.length;
        var otherPos = state.players[other].pos;
        events.push({
          type: "special", player: me, kind: kind, at: landed, other: other,
          from: landed, to: otherPos, otherFrom: otherPos, otherTo: landed,
          noop: otherPos === landed
        });
        player.pos = otherPos;
        state.players[other].pos = landed;
        /* A swap never chains: neither square triggers anything,
         * and swapping onto 100 can't happen because the game would
         * already be over. */
      } else {
        events.push({ type: "special", player: me, kind: kind, at: landed, noop: true });
      }
    }

    if (extra && !endsTurn) {
      events.push({ type: "extra", player: me, reason: extra });
    } else {
      endTurn(state, events);
    }
    return { state: state, events: events };
  }

  /* ---------------------------- validation ---------------------------- */

  /* Everything a board has to satisfy before it's allowed near a
   * player. Returns a list of human-readable problems; empty is good.
   * The test suite runs this over all ten boards. */
  function validateMessages(board) {
    var errors = [];
    var size=boardSize(board), brules=boardRules(board);
    var routerSquares=Object.keys(board.routers||{}).map(Number);
    var currentSquares=Object.keys(board.currents||{}).map(Number);
    var heads = Object.keys(board.snakes).map(Number);
    var feet = Object.keys(board.ladders).map(Number);
    var specialSquares = Object.keys(board.specials).map(Number);
    var tails = heads.map(function (h) { return board.snakes[h]; });
    var tops = feet.map(function (f) { return board.ladders[f]; });

    function has(list, v) { return list.indexOf(v) !== -1; }

    heads.forEach(function (h) {
      var t = board.snakes[h];
      if (!(h >= 2 && h <= size-1)) errors.push("snake head " + h + " is out of range");
      if (!(t >= 1 && t < h)) errors.push("snake " + h + "->" + t + " doesn't go downwards");
      if (has(feet, h)) errors.push("square " + h + " is both a snake head and a ladder foot");
      if (has(specialSquares, h)) errors.push("square " + h + " is both a snake head and a special");
      if (has(heads, t)) errors.push("snake tail " + t + " sits on another snake's head (chain)");
      if (has(feet, t)) errors.push("snake tail " + t + " sits on a ladder foot (chain)");
      if (has(specialSquares, t)) errors.push("snake tail " + t + " sits on a special square (chain)");
    });
    feet.forEach(function (f) {
      var t = board.ladders[f];
      if (!(f >= 1 && f <= size-2)) errors.push("ladder foot " + f + " is out of range");
      if (!(t > f && t <= size-1)) errors.push("ladder " + f + "->" + t + " doesn't climb within the board");
      if (has(specialSquares, f)) errors.push("square " + f + " is both a ladder foot and a special");
      if (has(heads, t)) errors.push("ladder top " + t + " sits on a snake's head (chain)");
      if (has(feet, t)) errors.push("ladder top " + t + " sits on another ladder's foot (chain)");
      if (has(specialSquares, t)) errors.push("ladder top " + t + " sits on a special square (chain)");
    });
    specialSquares.forEach(function (s) {
      if (!(s >= 2 && s <= size-1)) errors.push("special square " + s + " is out of range");
      if (["again", "miss", "swap"].indexOf(board.specials[s]) === -1) {
        errors.push("special square " + s + " has unknown kind " + board.specials[s]);
      }
    });
    if (has(tails, size) || has(tops, size)) errors.push("something delivers you straight to "+size);
    var triggers=heads.concat(feet,specialSquares,routerSquares,currentSquares);
    triggers.forEach(function(t,i){if(triggers.indexOf(t)!==i)errors.push("square "+t+" carries more than one trigger");});
    function destCheck(label,from,to){
      if(!(to>=1&&to<size))errors.push(label+" "+from+"->"+to+" leaves the board");
      if(has(triggers,to))errors.push(label+" "+from+"->"+to+" delivers you onto another trigger (chain)");
    }
    routerSquares.forEach(function(r){["odd","even"].forEach(function(k){
      if(!(board.routers[r][k]>r))errors.push("router "+r+" "+k+" route doesn't forward you");
      destCheck("router",r,board.routers[r][k]);});});
    currentSquares.forEach(function(c){
      if(!(board.currents[c].calm>c))errors.push("current "+c+" doesn't carry you forward when calm");
      if(!(board.currents[c].flood<c))errors.push("current "+c+" doesn't sweep you back in flood");
      destCheck("current",c,board.currents[c].calm);destCheck("current",c,board.currents[c].flood);});
    (board.checkpoints||[]).forEach(function(c){
      if(has(triggers,c))errors.push("checkpoint camp "+c+" sits on a trigger square");
      if(!(c>1&&c<size))errors.push("checkpoint "+c+" is out of range");});
    if((board.checkpoints||[]).length&&specialSquares.some(function(x){return board.specials[x]==="swap";}))
      errors.push("a checkpoint board can't have swap squares without saved checkpoint state");
    heads.forEach(function(h){if(has(triggers,clampedTail(board,h))&&clampedTail(board,h)!==board.snakes[h])errors.push("snake "+h+" is caught by a camp on a trigger square");});
    if(board.fog){var lastRow=size-(board.columns||10);heads.forEach(function(h){if(h>lastRow)errors.push("fog board hides a snake head on "+h+", in the last row");});}
    /* destinations must also avoid routers/currents */
    tails.concat(tops).forEach(function(to){if(has(routerSquares,to)||has(currentSquares,to))errors.push("a destination on "+to+" sits on a router or current (chain)");});

    /* Reachability, classic rules: from every square you can actually
     * rest on, 100 must still be reachable, and 100 must be reachable
     * from the start. This is what rules out a board where the last
     * row is so full of snakes that the game can never end. */
    function settle(n,die) {
      if (board.snakes[n] !== undefined) return clampedTail(board,n);
      if (board.ladders[n] !== undefined) return board.ladders[n];
      if (board.routers&&board.routers[n]) return board.routers[n][die%2===0?"even":"odd"];
      return n;
    }
    var resting = { 0: true };
    var edges = {}; /* resting square -> [resting squares / 100] */
    var queue = [0];
    while (queue.length) {
      var pos = queue.shift();
      if (edges[pos]) continue;
      edges[pos] = [];
      for (var d = 1; d <= 6; d++) {
        if(brules.finish==="any"&&pos+d>=size){edges[pos].push(size);continue;}
        var p = movePath(pos, d, size);
        if(board.routers){var ri=p.findIndex(function(n){return board.routers[n];});if(ri>=0)p=p.slice(0,ri+1);}
        var land = p[p.length - 1];
        var dests = land===size?[size]:(board.currents&&board.currents[land]?[board.currents[land].calm,board.currents[land].flood]:[settle(land,d)]);
        dests.forEach(function(dest){
          edges[pos].push(dest);
          if (dest !== size && !resting[dest]) { resting[dest]=true; queue.push(dest); }
        });
      }
    }
    /* Reverse walk from 100: who can still get home? */
    var canFinish = {}; canFinish[size]=true;
    var changed = true;
    while (changed) {
      changed = false;
      Object.keys(edges).forEach(function (pos) {
        if (canFinish[pos]) return;
        if (edges[pos].some(function (d) { return canFinish[d]; })) {
          canFinish[pos] = true;
          changed = true;
        }
      });
    }
    Object.keys(resting).forEach(function (pos) {
      if (!canFinish[pos]) errors.push(size+" can't be reached from square " + pos);
    });
    if (!canFinish[0]) errors.push(size+" isn't reachable from the start at all");

    return errors;
  }

  /* ---------------------------- simulation ---------------------------- */

  /* Play one solo game to the end and report how it went. A safety cap
   * keeps a pathological board from looping forever; `finished` says
   * whether the cap was what stopped it. */
  function simulateSoloGame(boardId, random, options) {
    options = options || {};
    var state = createGame(Object.assign(
      typeof boardId === "object" ? { board: boardId } : { boardId: boardId }, {
      /* board set above */
      playerCount: 1,
      specials: options.specials === true /* classic unless asked */
    }));
    var cap = options.cap || 10000;
    var jumps={},bounces=0,late=false;
    while (!isFinished(state) && state.totalRolls < cap) {
      var r=applyRoll(state, rollDie(random)); state=r.state;
      r.events.forEach(function(e){
        if(["snake","ladder","router","current"].indexOf(e.type)>=0)jumps[e.type+":"+e.from]=(jumps[e.type+":"+e.from]||0)+1;
        if(e.bounced)bounces++;
        if(e.type==="snake"&&e.from>boardSize(state.board)-10&&e.to<boardSize(state.board)/2)late=true;
      });
    }
    return {
      finished: isFinished(state),
      rolls: state.totalRolls,
      snakes: state.players[0].snakes,
      ladders: state.players[0].ladders, jumps:jumps, bounces:bounces, lastRowToBelowHalf:late
    };
  }


  function validateBoardCodes(board){
    /* Codes first for translation/highlighting; message keeps the old
       English sentence so tests and logs stay readable. Square numbers
       are pulled from the same check that produced the message. */
    return validateMessages(board).map(function(message){
      var nums=(message.match(/\d+/g)||[]).map(Number);
      var code="invalid";
      if(/head .* out of range/.test(message))code="headRange";
      else if(/doesn't go downwards/.test(message))code="snakeDirection";
      else if(/both a snake head and a ladder foot/.test(message))code="headOnFoot";
      else if(/both a snake head and a special/.test(message))code="headOnSpecial";
      else if(/tail .* another snake/.test(message))code="tailOnHead";
      else if(/tail .* ladder foot/.test(message))code="tailOnFoot";
      else if(/tail .* special/.test(message))code="tailOnSpecial";
      else if(/ladder foot .* out of range/.test(message))code="footRange";
      else if(/doesn't climb/.test(message))code="ladderDirection";
      else if(/both a ladder foot and a special/.test(message))code="footOnSpecial";
      else if(/ladder top .* snake/.test(message))code="topOnHead";
      else if(/ladder top .* another ladder/.test(message))code="topOnFoot";
      else if(/ladder top .* special/.test(message))code="topOnSpecial";
      else if(/special square .* out of range/.test(message))code="specialRange";
      else if(/unknown kind/.test(message))code="specialKind";
      else if(/straight to 100/.test(message))code="deliversTo100";
      else if(/can't be reached|isn't reachable/.test(message))code="unreachable";
      return {code:code,square:nums[0],other:nums[1],message:message};
    });
  }
  function validateBoard(board){return validateBoardCodes(board).map(function(e){return e.message;});}

  function migrateState(state){
    if(!state||typeof state!=="object")return null;
    var out=Object.assign({},state);
    if(!out.board){
      var b=findBoard(out.boardId);
      if(!b)return null; /* an unknown board is not quietly Sinharaja */
      out.board=b;
    } else out.board=freezeBoard(out.board);
    if(out.version<2||!Array.isArray(out.rolls)) out.rolls=Array.isArray(out.rolls)?out.rolls.slice():null;
    out.version=2; out.rules=out.rules||"classic";
    return out;
  }

  function simulateBoard(board,options){
    options=options||{};
    var games=options.games||600, rnd=options.random||seededRandom(options.seed==null?12345:options.seed);
    var rolls=[],snakes=0,ladders=0,unfinished=0,jumpGames={},lateCount=0;
    for(var i=0;i<games;i++){var r=simulateSoloGame(board,rnd,{specials:options.specials,cap:options.cap||3000});if(!r.finished)unfinished++;rolls.push(r.rolls);snakes+=r.snakes;ladders+=r.ladders;if(r.lastRowToBelowHalf)lateCount++;Object.keys(r.jumps||{}).forEach(function(k){jumpGames[k]=(jumpGames[k]||0)+1;});}
    rolls.sort(function(a,b){return a-b;});
    function q(f){return rolls[Math.min(rolls.length-1,Math.floor(f*rolls.length))];}
    var mean=rolls.reduce(function(a,b){return a+b;},0)/rolls.length;
    return {games:games,mean:mean,median:q(.5),p90:q(.9),min:rolls[0],max:rolls[rolls.length-1],
      snakesPerGame:snakes/games,laddersPerGame:ladders/games,unfinished:unfinished,
      over100:rolls.filter(function(r){return r>100;}).length/games*100,
      lastRowToBelowHalfPct:lateCount/games*100,
      shortest:shortestGame(board),
      usage:Object.keys(board.snakes).map(function(k){return "snake:"+k;}).concat(Object.keys(board.ladders).map(function(k){return "ladder:"+k;})).map(function(k){return {jump:k,gamesPct:(jumpGames[k]||0)/games*100};})};
  }

  /* Constructive generator: every endpoint is unique by construction, so
   * chains can't occur; then simulation decides whether the board is in
   * band. The top snake is chosen first because it dominates difficulty
   * (a snake on 98/99 is walked over again and again by the bounce). */
  function generateBoard(random,options){
    options=options||{};
    var diff=Math.max(1,Math.min(5,options.difficulty||3));
    var targets=[0,38,46,55,66,78], target=options.target||targets[diff];
    var best=null,bestScore=1e9;
    function ri(lo,hi){return lo+Math.floor(random()*(hi-lo+1));}
    for(var attempt=0;attempt<(options.attempts||40);attempt++){
      var used={0:1,100:1,1:1}, snakes={},ladders={},specials={};
      function free(n){return n>=2&&n<=99&&!used[n];}
      function place(map,a,b){if(!free(a)||!free(b)||a===b)return false;
        if(Object.keys(map).some(function(k){return Math.abs(Number(k)-a)<7;}))return false;
        map[a]=b;used[a]=1;used[b]=1;return true;}
      var topHead=[0,95,96,97,98,99][diff]+(diff<5?ri(0,1):0);
      if(topHead>99)topHead=99;
      place(snakes,topHead,topHead-ri(14+diff*4,24+diff*6));
      var snakeCount=5+diff+(attempt%2), ladderCount=9-Math.floor(diff/2);
      var i,tries;
      for(i=0;i<snakeCount;i++)for(tries=0;tries<80;tries++){
        var zone=14+Math.floor(i*(78/Math.max(1,snakeCount)));
        var head=Math.max(13,Math.min(94,zone+ri(-4,8)));
        if(place(snakes,head,head-ri(10+diff*2,24+diff*4)))break;
      }
      for(i=0;i<ladderCount;i++)for(tries=0;tries<80;tries++){
        var foot=Math.max(2,Math.min(76,3+Math.floor(i*(70/Math.max(1,ladderCount)))+ri(-2,7)));
        if(place(ladders,foot,Math.min(94,foot+ri(16,34))))break;
      }
      ["again","swap","miss","again"].forEach(function(kind,j){
        for(var t2=0;t2<60;t2++){var sq=ri(10+j*16,28+j*18);if(free(sq)){specials[sq]=kind;used[sq]=1;break;}}
      });
      var board={id:options.id||"generated",name:options.name||"A new climb",nameSi:options.nameSi||"අලුත් නැග්මක්",
        themeId:options.themeId||BOARDS[Math.floor(random()*BOARDS.length)].id,
        snakes:snakes,ladders:ladders,specials:specials,difficulty:diff,group:options.group};
      if(options.mood)board.mood=options.mood;
      if(options.moodSi)board.moodSi=options.moodSi;
      if(validateBoard(board).length)continue;
      var stats=simulateBoard(board,{games:options.simGames||350,seed:987654});
      var score=Math.abs(stats.mean-target)+Math.max(0,stats.p90-target*2.6)*.25+stats.unfinished*100;
      if(score<bestScore){bestScore=score;best=board;best.avg=Math.round(stats.mean);best._stats=stats;}
      if(Math.abs(stats.mean-target)<=5&&!stats.unfinished)break;
    }
    if(!best)throw new Error("could not generate a valid board");
    var stats2=best._stats;delete best._stats;
    var out=normalizeBoard(best);out.avg=Math.round(stats2.mean);
    return out;
  }

  function diceStream(seed){
    var n=typeof seed==="number"?seed:hashString(seed);
    var rnd=seededRandom(Math.floor(n)%4294967296);
    return function(){return rollDie(rnd);};
  }
  function diceSequence(seed,count){var f=diceStream(seed),out=[];for(var i=0;i<count;i++)out.push(f());return out;}

  /* Choice mode is separate and labelled: two dice, move by one. Classic
     state never carries it, and the engine still applies exactly one die. */
  function choiceOptions(state,dice){
    return dice.map(function(die){
      var r=applyRoll(state,die), p=r.state.players[state.current];
      var kinds=r.events.map(function(e){return e.type;});
      return {die:die,to:p.pos,events:r.events,snake:kinds.indexOf("snake")>=0,ladder:kinds.indexOf("ladder")>=0,win:kinds.indexOf("win")>=0,bounced:r.events.some(function(e){return e.bounced;})};
    });
  }
  function bestChoice(state,dice){
    /* Greedy and disclosed: finish, then highest resting square, with a
       small bonus for keeping an extra roll. No lookahead at future dice. */
    return choiceOptions(state,dice).sort(function(a,b){
      function score(o){return (o.win?1000:0)+o.to+(o.events.some(function(e){return e.type==="extra";})?4:0);}
      return score(b)-score(a);
    })[0].die;
  }

  var DAILY_VERSION=1;
  /* Daily generator from the boards pass (simulate.mjs), ported as-is:
     zoned placement, clean distinct destinations, a simulated classic
     band, then 48 fixed dice pairs whose par is solved exactly and
     rejected unless choices matter. Rejected candidates draw from the
     same stream, so every phone lands on the same puzzle. */
  function hashSeed(str){var h=2166136261>>>0;for(var i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
  function solveDaily(board,pairs){
    function step(pos,die){var p=movePath(pos,die,100);var landed=p[p.length-1];
      if(landed===100)return 100;
      return board.snakes[landed]!==undefined?board.snakes[landed]:board.ladders[landed]!==undefined?board.ladders[landed]:landed;}
    var reachable={0:true},par=null;
    for(var i=0;i<pairs.length&&par===null;i++){
      var next={};
      Object.keys(reachable).map(Number).forEach(function(pos){pairs[i].forEach(function(die){
        var dest=step(pos,die); if(dest===100)par=i+1; else next[dest]=true;});});
      reachable=next;
    }
    var pos2=0,greedy=null;
    for(var j=0;j<pairs.length;j++){pos2=step(pos2,Math.max.apply(null,pairs[j]));if(pos2===100){greedy=j+1;break;}}
    return {par:par,greedy:greedy};
  }
  function dailyForDate(dateStr){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(dateStr))throw new Error("date must be YYYY-MM-DD");
    var seedString="snakes-daily-v"+DAILY_VERSION+"-"+dateStr;
    var rnd=seededRandom(hashSeed(seedString));
    var LADDER_ZONES=[[2,8],[10,17],[20,28],[32,40],[44,52],[56,64],[68,76],[80,87]];
    var SNAKE_ZONES=[[14,20],[26,33],[38,46],[50,58],[62,70],[74,82],[86,91],[93,96]];
    function candidate(){
      function pick(z){return z[0]+Math.floor(rnd()*(z[1]-z[0]+1));}
      var triggers={};
      function place(zone){for(var i=0;i<30;i++){var n=pick(zone);if(!triggers[n]){triggers[n]=1;return n;}}return null;}
      var feet=LADDER_ZONES.map(place),heads=SNAKE_ZONES.map(place);
      if(feet.indexOf(null)>=0||heads.indexOf(null)>=0)return null;
      var used=Object.assign({},triggers);
      function destination(from,lo,hi,sign){
        for(var i=0;i<40;i++){var to=from+sign*(lo+Math.floor(rnd()*(hi-lo+1)));
          if(to>=2&&to<=97&&!used[to]){used[to]=1;return to;}}
        return null;}
      var ladders={},snakes={};
      for(var a=0;a<feet.length;a++){var t=destination(feet[a],12,34,1);if(t===null)return null;ladders[feet[a]]=t;}
      heads.forEach(function(head,i){var last=i===heads.length-1;var t=destination(head,last?18:10,last?28:30,-1);if(t!==null)snakes[head]=t;});
      if(Object.keys(snakes).length!==8)return null;
      return {id:"daily-"+dateStr,name:"Board of the Day",nameSi:"අද පුවරුව",size:100,columns:10,
        themeId:BOARDS[hashSeed(dateStr)%BOARDS.length].id,group:"daily",
        mood:"Everyone gets this board and these 48 dice pairs today — "+dateStr+" in Colombo. Choose one die from each pair.",
        moodSi:"අද හැමෝටම මේ පුවරුවයි, මේ දාදු ජෝඩු 48යි — කොළඹ දිනය "+dateStr+". හැම ජෝඩුවෙන්ම එක කැටයක් තෝරන්න.",
        snakes:snakes,ladders:ladders,specials:{}};
    }
    var attempts=0,board=null,stats=null;
    while(!board&&attempts<500){
      attempts++;
      var c=candidate(); if(!c)continue;
      var dests=Object.values(c.snakes).concat(Object.values(c.ladders));
      if(new Set(dests).size!==dests.length)continue;
      if(validateBoard(c).length)continue;
      var simRnd=seededRandom(Math.floor(rnd()*Math.pow(2,31)));
      var rolls=[]; for(var g=0;g<1200;g++)rolls.push(simulateSoloGame(c,simRnd,{specials:false}).rolls);
      rolls.sort(function(x,y){return x-y;});
      var m=rolls.reduce(function(x,y){return x+y;},0)/rolls.length,p90=rolls[Math.floor(.9*rolls.length)];
      if(m<32||m>43||p90>74)continue;
      board=c;stats={mean:m,median:rolls[Math.floor(.5*rolls.length)],p90:p90};
    }
    if(!board)throw new Error("daily "+dateStr+": no acceptable board");
    var pairAttempts=0,pairs=null,solved=null;
    while(!pairs&&pairAttempts<500){
      pairAttempts++;
      var cand=[];for(var i=0;i<48;i++)cand.push([1+Math.floor(rnd()*6),1+Math.floor(rnd()*6)]);
      var sv=solveDaily(board,cand);
      if(sv.par===null||sv.par<11||sv.par>18)continue;
      if(sv.greedy!==null&&sv.greedy<=sv.par)continue;
      pairs=cand;solved=sv;
    }
    if(!pairs)throw new Error("daily "+dateStr+": no acceptable dice");
    board=normalizeBoard(board);board.avg=Math.round(stats.mean);
    return {date:dateStr,version:DAILY_VERSION,seedString:seedString,board:board,pairs:pairs,
      par:solved.par,greedy:solved.greedy,stats:stats,attempts:attempts,pairAttempts:pairAttempts,
      starsFor:function(n){return n<=solved.par?3:n<=solved.par+3?2:n<=solved.par+7?1:0;}};
  }
  function shortestGame(board){
    var size=boardSize(board),brules=boardRules(board),frontier=[0],seen={0:true};
    for(var rolls=1;rolls<=200;rolls++){
      var next=[];
      for(var i=0;i<frontier.length;i++){var pos=frontier[i];
        for(var die=1;die<=6;die++){
          if(brules.finish==="any"&&pos+die>=size)return rolls;
          var p=movePath(pos,die,size);
          if(board.routers){var ri=p.findIndex(function(n){return board.routers[n];});if(ri>=0)p=p.slice(0,ri+1);}
          var landed=p[p.length-1]; if(landed===size)return rolls;
          var dest=board.currents&&board.currents[landed]?board.currents[landed].calm:
            board.snakes[landed]!==undefined?clampedTail(board,landed):
            board.ladders[landed]!==undefined?board.ladders[landed]:
            board.routers&&board.routers[landed]?board.routers[landed][die%2===0?"even":"odd"]:landed;
          if(!seen[dest]){seen[dest]=true;next.push(dest);}
        }}
      frontier=next; if(!frontier.length)break;
    }
    return null;
  }
  /* Editor mathematics warnings from the boards pass. Codes + numbers, so
     the page can say them in either language. */
  function editorWarnings(board,stats){
    var warnings=[],size=boardSize(board);
    Object.keys(board.snakes).map(Number).forEach(function(head){
      if(head>=size-2)warnings.push({level:"strong",code:"topSnake",square:head,size:size});
      if(head-clampedTail(board,head)>size*.45)warnings.push({level:"strong",code:"hugeDrop",square:head,n:head-clampedTail(board,head)});
    });
    if(!stats)return warnings;
    if(stats.p90>stats.median*2.2)warnings.push({level:"note",code:"longTail",median:stats.median,p90:stats.p90});
    if(stats.over100>10)warnings.push({level:"strong",code:"over100",n:Math.round(stats.over100)});
    if(stats.lastRowToBelowHalfPct>15)warnings.push({level:"note",code:"lateCruelty",n:Math.round(stats.lastRowToBelowHalfPct)});
    (stats.usage||[]).forEach(function(u){
      if(u.gamesPct<8)warnings.push({level:"note",code:"decoration",jump:u.jump,n:u.gamesPct.toFixed(1)});
      if(u.gamesPct>60)warnings.push({level:"note",code:"toll",jump:u.jump,n:Math.round(u.gamesPct)});
    });
    if(stats.shortest!==null&&stats.shortest<=5)warnings.push({level:"note",code:"tooShort",n:stats.shortest});
    return warnings;
  }

  /* Seasonal dates come from gazettes, never lunar arithmetic.
   * 2026: Gazette Extraordinary 2438/22 (27 May 2025).
   * 2027: Gazette Extraordinary 2493/05 (16 June 2026).
   * Outside the table the game says nothing seasonal at all. */
  var SEASONAL_DATES={
    poya:{
      "2026-01-03":"Duruthu","2026-02-01":"Navam","2026-03-02":"Medin","2026-04-01":"Bak","2026-05-01":"Vesak","2026-05-30":"Adhi Poson","2026-06-29":"Poson","2026-07-29":"Esala","2026-08-27":"Nikini","2026-09-26":"Binara","2026-10-25":"Vap","2026-11-24":"Il","2026-12-23":"Unduvap",
      "2027-01-22":"Duruthu","2027-02-20":"Navam","2027-03-22":"Medin","2027-04-20":"Bak","2027-05-19":"Vesak","2027-06-18":"Poson","2027-07-18":"Esala","2027-08-16":"Nikini","2027-09-15":"Binara","2027-10-15":"Vap","2027-11-13":"Il","2027-12-13":"Unduvap"
    },
    poyaSi:{Duruthu:"දුරුතු",Navam:"නවම්",Medin:"මැදින්",Bak:"බක්",Vesak:"වෙසක්","Adhi Poson":"අධි පොසොන්",Poson:"පොසොන්",Esala:"ඇසළ",Nikini:"නිකිණි",Binara:"බිනර",Vap:"වප්",Il:"ඉල්",Unduvap:"උඳුවප්"},
    avurudu:{"2026-04-13":"eve","2026-04-14":"day","2027-04-13":"eve","2027-04-14":"day"},
    otherFestivals:{"2027-01-15":"Tamil Thai Pongal","2027-03-10":"Id-Ul-Fitre (gazetted; moon sighting can move it)","2027-10-28":"Deepavali","2027-12-25":"Christmas"},
    through:"2027-12-31"
  };
  /* New boards from the boards pass: simulated layouts, named snakes and
     teaching labels, kept off the classic ten's difficulty ramp.
     Spiral geometry and Kelani currents are deliberately deferred rather
     than shipped thin; the engine already understands currents. Sinhala
     names are drafts for Indrajith to correct. */
  var ALL_NEW_BOARDS = [
 {
  "id": "first-race",
  "name": "First Race",
  "size": 36,
  "columns": 6,
  "rules": {
   "finish": "any",
   "threeSixesForfeit": false
  },
  "ladders": {
   "4": 13,
   "9": 18,
   "15": 23,
   "21": 28,
   "27": 31
  },
  "snakes": {
   "17": 7,
   "26": 16,
   "32": 22
  },
  "specials": {
   "12": "again",
   "29": "again"
  },
  "nameSi": "පළමු තරගය",
  "themeId": "hillcountry",
  "avg": 11,
  "group": "different",
  "mood": "36 squares for ages four to six. Any roll home wins, and nobody loses a whole turn. The youngest starts.",
  "moodSi": "අවුරුදු හතරේ ඉඳන් හය දක්වා අයට කොටු 36ක්. ගෙදර යන ඕනම අංකයක් දිනනවා, කාටවත් මුළු වටයක් නැති වෙන්නේ නෑ. බාලම කෙනා පටන් ගන්නවා.",
  "snakeMeta": {
   "17": {
    "head": 17,
    "name": "Nidhi",
    "nameSi": "නිධි",
    "temperament": "sleepy",
    "character": "asleep in the sun; slides you down by accident"
   },
   "26": {
    "head": 26,
    "name": "Podi",
    "nameSi": "පොඩි",
    "temperament": "shy",
    "character": "so small the slide feels like a playground"
   },
   "32": {
    "head": 32,
    "name": "Seeya",
    "nameSi": "සීයා",
    "temperament": "sleepy",
    "character": "slow, kind, and always in the way near home"
   }
  },
  "ladderLabels": {
   "4": "Someone holds the gate",
   "9": "You remembered your shoes",
   "15": "A friend shares the umbrella",
   "21": "You counted the steps out loud",
   "27": "Home is close enough to smell tea"
  }
 },
 {
  "id": "ladder-festival",
  "name": "Ladder Festival",
  "ladders": {
   "2": 20,
   "6": 24,
   "11": 30,
   "16": 36,
   "21": 39,
   "27": 45,
   "32": 51,
   "37": 55,
   "43": 61,
   "48": 65,
   "54": 71,
   "60": 77,
   "66": 83,
   "72": 89,
   "78": 91,
   "85": 96
  },
  "snakes": {
   "25": 15,
   "41": 31,
   "57": 42,
   "75": 58,
   "93": 76
  },
  "specials": {
   "34": "again",
   "81": "again"
  },
  "nameSi": "ඉණිමං උළෙල",
  "themeId": "colombo",
  "avg": 23,
  "group": "different",
  "mood": "Sixteen ladders, five apologetic snakes, and an exact finish. The race is fast; the top row is the drama.",
  "moodSi": "ඉණිමං දහසයක්, සමාව ඉල්ලන සර්පයෝ පස් දෙනෙක්, හරියටම අංකය ඕනි අවසානයක්. තරගය වේගවත්; නාටකය උඩම පේළියේ.",
  "snakeMeta": {
   "25": {
    "head": 25,
    "name": "Kiri",
    "nameSi": "කිරි",
    "temperament": "curious",
    "character": "keeps turning up indoors and apologising"
   },
   "41": {
    "head": 41,
    "name": "Hari",
    "nameSi": "හරි",
    "temperament": "hurried",
    "character": "fast, showy, easily distracted by bunting"
   },
   "57": {
    "head": 57,
    "name": "Malu",
    "nameSi": "මාළු",
    "temperament": "curious",
    "character": "would rather be in the paddy than at a festival"
   },
   "75": {
    "head": 75,
    "name": "Rani",
    "nameSi": "රානි",
    "temperament": "proud",
    "character": "vain about her slender neck; poses on the ladders"
   },
   "93": {
    "head": 93,
    "name": "Banda",
    "nameSi": "බණ්ඩා",
    "temperament": "proud",
    "character": "the festival's unofficial gatekeeper, right by the finish"
   }
  }
 },
 {
  "id": "snake-garden",
  "name": "The Snake Garden",
  "ladders": {
   "5": 28,
   "20": 40,
   "36": 55,
   "53": 73,
   "69": 87,
   "84": 96
  },
  "snakes": {
   "13": 6,
   "17": 10,
   "24": 14,
   "29": 19,
   "33": 23,
   "41": 30,
   "46": 37,
   "51": 42,
   "59": 48,
   "64": 54,
   "67": 58,
   "75": 65,
   "80": 70,
   "88": 62,
   "92": 81,
   "95": 71
  },
  "specials": {
   "9": "again",
   "56": "swap",
   "82": "again"
  },
  "nameSi": "සර්ප උයන",
  "themeId": "sinharaja",
  "avg": 49,
  "group": "different",
  "mood": "Sixteen named neighbours. You will be bitten constantly and ruined rarely.",
  "moodSi": "නම් තියෙන අසල්වැසියෝ දහසයක්. ඔයාට දිගටම දෂ්ට වෙයි, හැබැයි විනාශ වෙන්නේ කලාතුරකින්.",
  "snakeMeta": {
   "13": {
    "head": 13,
    "name": "Kuda",
    "nameSi": "කුඩා",
    "temperament": "shy",
    "character": "barely a snake; the drop is a stumble"
   },
   "17": {
    "head": 17,
    "name": "Pini",
    "nameSi": "පිනි",
    "temperament": "curious",
    "character": "comes out with the dew and leaves early"
   },
   "24": {
    "head": 24,
    "name": "Sudu",
    "nameSi": "සුදු",
    "temperament": "curious",
    "character": "lives in the garden shed, rent-free"
   },
   "29": {
    "head": 29,
    "name": "Nila",
    "nameSi": "නිලා",
    "temperament": "hurried",
    "character": "all speed and no plan"
   },
   "33": {
    "head": 33,
    "name": "Kaha",
    "nameSi": "කහා",
    "temperament": "curious",
    "character": "smells faintly of paddy water"
   },
   "41": {
    "head": 41,
    "name": "Ruwan",
    "nameSi": "රුවන්",
    "temperament": "hurried",
    "character": "always in a hurry, never says where to"
   },
   "46": {
    "head": 46,
    "name": "Muthu",
    "nameSi": "මුතු",
    "temperament": "curious",
    "character": "only truly awake after dark"
   },
   "51": {
    "head": 51,
    "name": "Latha",
    "nameSi": "ලතා",
    "temperament": "curious",
    "character": "indistinguishable from the vines, on purpose"
   },
   "59": {
    "head": 59,
    "name": "Ganga",
    "nameSi": "ගඟා",
    "temperament": "curious",
    "character": "the garden pond is hers and she shares it grudgingly"
   },
   "64": {
    "head": 64,
    "name": "Hela",
    "nameSi": "හෙළ",
    "temperament": "curious",
    "character": "glides between the trees and lands where she likes"
   },
   "67": {
    "head": 67,
    "name": "Tikiri",
    "nameSi": "ටිකිරි",
    "temperament": "sleepy",
    "character": "small, bold, convinced she is enormous"
   },
   "75": {
    "head": 75,
    "name": "Soma",
    "nameSi": "සෝම",
    "temperament": "curious",
    "character": "the garden's gossip; knows every token's business"
   },
   "80": {
    "head": 80,
    "name": "Vina",
    "nameSi": "වීණා",
    "temperament": "curious",
    "character": "sings, or does something she calls singing"
   },
   "88": {
    "head": 88,
    "name": "Maha",
    "nameSi": "මහා",
    "temperament": "sleepy",
    "character": "the long drop, simply because he is enormous and asleep"
   },
   "92": {
    "head": 92,
    "name": "Rathu",
    "nameSi": "රතු",
    "temperament": "proud",
    "character": "guards the top wall and takes it seriously"
   },
   "95": {
    "head": 95,
    "name": "Nokki",
    "nameSi": "නොක්කි",
    "temperament": "curious",
    "character": "the last neighbour before home; teasing, never cruel"
   }
  }
 },
 {
  "id": "packet-trace",
  "name": "Packet Trace",
  "ladders": {
   "5": 16,
   "31": 43,
   "58": 70,
   "84": 93
  },
  "snakes": {
   "19": 8,
   "41": 30,
   "47": 21,
   "67": 57,
   "73": 48,
   "90": 82,
   "96": 72
  },
  "routers": {
   "24": {
    "odd": 28,
    "even": 37
   },
   "50": {
    "odd": 54,
    "even": 63
   },
   "76": {
    "odd": 80,
    "even": 88
   }
  },
  "specials": {
   "12": "again",
   "35": "miss",
   "61": "again"
  },
  "nameSi": "පැකට් ගමන් මඟ",
  "themeId": "colombo",
  "avg": 40,
  "group": "different",
  "mood": "You are a packet. Routers forward you on every crossing — odd takes the local road, even finds the express.",
  "moodSi": "ඔයා පැකට්ටුවක්. හැම මාරුවකම රවුටර ඔයාව ඉස්සරහට යවනවා — ඔත්තේ අංකයට ගමේ පාර, ඉරට්ටේ අංකයට අධිවේගී පාර.",
  "snakeMeta": {
   "19": {
    "head": 19,
    "name": "Weak Signal",
    "nameSi": "දුර්වල සංඥාව",
    "temperament": "curious",
    "character": "fades exactly when you need it",
    "teaching": "The signal faded, so your packet starts the hop again.",
    "teachingSi": "සංඥාව දුර්වල වුණා, ඒ නිසා පැකට්ටුව ආයෙත් පටන් ගන්නවා."
   },
   "41": {
    "head": 41,
    "name": "Congestion",
    "nameSi": "තදබදය",
    "temperament": "patient",
    "character": "patient, immovable, full of other people's videos",
    "teaching": "Too many packets at once. Yours waits its turn, further back.",
    "teachingSi": "පැකට් බොහොමයි. ඔබේ පැකට්ටුවට පිටිපස්සට ගිහින් බලා සිටින්න වෙනවා."
   },
   "47": {
    "head": 47,
    "name": "Retransmission",
    "nameSi": "නැවත යැවීම",
    "temperament": "curious",
    "character": "polite, thorough, and it sends you through the router again",
    "teaching": "No reply came back, so the sender sends you again from before the router.",
    "teachingSi": "පිළිතුරක් ආවේ නෑ, ඒ නිසා යවන කෙනා රවුටරයට කලින් ඉඳන් ආයෙත් යවනවා."
   },
   "67": {
    "head": 67,
    "name": "Flapping Link",
    "nameSi": "ගැහෙන සබැඳිය",
    "temperament": "proud",
    "character": "undecided, and proud of it",
    "teaching": "The link keeps dropping and returning, so traffic takes the long way.",
    "teachingSi": "සබැඳිය වැටෙනවා, ආයෙත් එනවා. ඒ නිසා ගමන දිග පාරෙන් යනවා."
   },
   "73": {
    "head": 73,
    "name": "Routing Loop",
    "nameSi": "රවුටින් ලූපය",
    "temperament": "curious",
    "character": "each one is sure the other knows the way",
    "teaching": "Two routers point at each other until someone fixes the table.",
    "teachingSi": "රවුටර දෙකම එකිනෙකා දිහාට පෙන්වනවා, කවුරු හරි වගුව හදනකම්."
   },
   "90": {
    "head": 90,
    "name": "Bufferbloat",
    "nameSi": "බෆර්බ්ලෝට්",
    "temperament": "sleepy",
    "character": "slow in a way that feels personal",
    "teaching": "The queue is enormous, so even a small packet waits a long time.",
    "teachingSi": "පෝලිම හරිම දිගයි, පොඩි පැකට්ටුවටත් ගොඩක් වෙලා ඉන්න වෙනවා."
   },
   "96": {
    "head": 96,
    "name": "The Last Mile",
    "nameSi": "අවසන් කොටස",
    "temperament": "curious",
    "character": "so close, and the rain does not care",
    "teaching": "Almost home, then the last link drops you back through the router.",
    "teachingSi": "ගෙදරට ළඟමයි, ඒත් අවසන් සබැඳිය ඔබව රවුටරය හරහා ආපස්සට දානවා."
   }
  },
  "ladderLabels": {
   "5": {
    "label": "Cached copy",
    "labelSi": "කෑෂ් එකේ තිබුණා",
    "teaching": "Someone nearby already fetched this, so you skip most of the trip.",
    "teachingSi": "ළඟ කෙනෙක් මේක කලින් අරන් තිබුණා, ඒ නිසා ගමනේ වැඩි හරියක් මගහැරෙනවා."
   },
   "31": {
    "label": "Clean route",
    "labelSi": "පිරිසිදු පාර",
    "teaching": "The routing table knows a short, quiet path.",
    "teachingSi": "රවුටින් වගුව කෙටි, නිස්කලංක පාරක් දන්නවා."
   },
   "58": {
    "label": "Fibre backbone",
    "labelSi": "ෆයිබර් කොන්ද",
    "teaching": "Light in glass. This is the fast part of the internet.",
    "teachingSi": "වීදුරුව ඇතුළේ ආලෝකය. අන්තර්ජාලයේ වේගවත්ම කොටස මේකයි."
   },
   "84": {
    "label": "Anycast, nearest server",
    "labelSi": "ළඟම සර්වර් එක",
    "teaching": "The same address exists in many places, and you got a close one.",
    "teachingSi": "එකම ලිපිනය තැන් ගොඩක තියෙනවා, ඔබට ලැබුණේ ළඟ එකක්."
   }
  },
  "routerLabels": {
   "24": "Home router — odd roll takes the local road, even roll finds the express",
   "50": "ISP router — odd roll is queued politely, even roll rides the backbone",
   "76": "Edge router — odd roll walks the last mile, even roll is nearly home"
  }
 },
 {
  "id": "upcountry-line",
  "name": "The Upcountry Line",
  "checkpoints": [
   30,
   58,
   84
  ],
  "ladders": {
   "4": 24,
   "13": 36,
   "34": 56,
   "48": 70,
   "64": 86,
   "90": 108,
   "104": 112
  },
  "snakes": {
   "22": 9,
   "44": 18,
   "55": 27,
   "78": 42,
   "98": 72,
   "114": 80,
   "68": 45,
   "39": 20
  },
  "specials": {
   "17": "again",
   "62": "again",
   "76": "miss",
   "102": "again"
  },
  "size": 121,
  "columns": 11,
  "nameSi": "කඳුකර දුම්රිය මඟ",
  "themeId": "hillcountry",
  "avg": 38,
  "group": "different",
  "mood": "121 squares into the hills, with station camps at 30, 58 and 84. A snake can never send you below the highest camp you reached.",
  "moodSi": "කඳුකරයට කොටු 121ක්, 30, 58 සහ 84 දුම්රිය ස්ථාන කඳවුරු එක්ක. ඔයා ගිය උසම කඳවුරට පල්ලෙහාට සර්පයෙකුට ඔයාව යවන්න බෑ.",
  "snakeMeta": {
   "22": {
    "head": 22,
    "name": "Pahatha",
    "nameSi": "පහත",
    "temperament": "curious",
    "character": "lowland born, unimpressed by hills"
   },
   "39": {
    "head": 39,
    "name": "Vangu",
    "nameSi": "වංගු",
    "temperament": "curious",
    "character": "lives on the first big bend"
   },
   "44": {
    "head": 44,
    "name": "Kadu",
    "nameSi": "කඳු",
    "temperament": "curious",
    "character": "the first snake a camp will catch for you"
   },
   "55": {
    "head": 55,
    "name": "Seetha",
    "nameSi": "සීත",
    "temperament": "sleepy",
    "character": "cold, slow, and right before the second station"
   },
   "68": {
    "head": 68,
    "name": "Midu",
    "nameSi": "මීදු",
    "temperament": "curious",
    "character": "appears out of mist and vanishes into it"
   },
   "78": {
    "head": 78,
    "name": "Dunu",
    "nameSi": "දුනු",
    "temperament": "curious",
    "character": "drawn all the way to 42; the camp at 58 disagrees"
   },
   "98": {
    "head": 98,
    "name": "Uda",
    "nameSi": "උඩ",
    "temperament": "proud",
    "character": "high-country and territorial about the view"
   },
   "114": {
    "head": 114,
    "name": "Thoppiya",
    "nameSi": "තොප්පිය",
    "temperament": "curious",
    "character": "the summit guard; the last camp still holds you at 84"
   }
  }
 },
 {
  "id": "horton-mist",
  "name": "Mist over Horton Plains",
  "fog": {
   "hintRadius": 3
  },
  "ladders": {
   "4": 24,
   "12": 32,
   "23": 44,
   "35": 55,
   "47": 67,
   "59": 78,
   "71": 86,
   "80": 93
  },
  "snakes": {
   "17": 6,
   "29": 13,
   "40": 22,
   "52": 36,
   "64": 46,
   "75": 57,
   "84": 66,
   "90": 72
  },
  "specials": {},
  "nameSi": "හෝර්ටන් තැන්නේ මීදුම",
  "themeId": "monsoon",
  "avg": 32,
  "group": "different",
  "mood": "Snakes and ladders hide in mist until someone triggers them. A mark warns you within three squares of a head; the last row stays honest.",
  "moodSi": "කවුරු හරි ඒවාට අහුවෙනකම් සර්පයෝයි ඉණිමංයි මීදුමේ හැංගිලා. ඔළුවකට කොටු තුනක් ඇතුළතදී සලකුණක් ඔයාව දැනුවත් කරනවා; අන්තිම පේළිය අවංකවම පේනවා.",
  "snakeMeta": {
   "17": {
    "head": 17,
    "name": "Sanda",
    "nameSi": "සඳ",
    "temperament": "shy",
    "character": "a rumour until someone lands on her"
   },
   "29": {
    "head": 29,
    "name": "Thuna",
    "nameSi": "තුන",
    "temperament": "curious",
    "character": "the hint shivers three squares early"
   },
   "40": {
    "head": 40,
    "name": "Wal",
    "nameSi": "වල්",
    "temperament": "curious",
    "character": "grass-coloured, grass-still"
   },
   "52": {
    "head": 52,
    "name": "Seethala",
    "nameSi": "සීතල",
    "temperament": "sleepy",
    "character": "cold enough that the mist feels warm"
   },
   "64": {
    "head": 64,
    "name": "Kanda",
    "nameSi": "කන්ද",
    "temperament": "shy",
    "character": "halfway up and entirely unseen"
   },
   "75": {
    "head": 75,
    "name": "Rae",
    "nameSi": "රෑ",
    "temperament": "curious",
    "character": "night, arriving early"
   },
   "84": {
    "head": 84,
    "name": "Himi",
    "nameSi": "හිමි",
    "temperament": "curious",
    "character": "the last real surprise"
   },
   "90": {
    "head": 90,
    "name": "Elia",
    "nameSi": "එළිය",
    "temperament": "curious",
    "character": "close to the light, and the last row stays honest and visible"
   }
  }
 },
 {
  "id": "avurudu",
  "name": "Avurudu",
  "ladders": {
   "3": 22,
   "10": 31,
   "20": 41,
   "32": 52,
   "45": 65,
   "58": 76,
   "70": 88,
   "82": 94
  },
  "snakes": {
   "17": 7,
   "27": 14,
   "39": 24,
   "55": 37,
   "68": 49,
   "85": 66,
   "96": 78
  },
  "specials": {
   "15": "again",
   "50": "swap",
   "63": "again",
   "90": "again"
  },
  "nameSi": "අලුත් අවුරුද්ද",
  "nameTa": "புத்தாண்டு",
  "seasonal": "avurudu",
  "themeId": "hillcountry",
  "avg": 35,
  "group": "seasonal",
  "mood": "Erabadu, raban, kokis and one more house to visit. A warm family board, in season or out.",
  "moodSi": "එරබදු, රබන්, කොකිස් සහ තව එක ගෙදරක්. ඍතුවේ වුණත් නැතත්, උණුසුම් පවුල් පුවරුවක්.",
  "snakeMeta": {
   "17": {
    "head": 17,
    "name": "Kokis thief",
    "nameSi": "කොකිස් හොරා",
    "temperament": "curious",
    "character": "in the kitchen, again"
   },
   "27": {
    "head": 27,
    "name": "The cracked pot",
    "nameSi": "බිඳුණු මුට්ටිය",
    "temperament": "curious",
    "character": "kanamuttiya did not go your way"
   },
   "39": {
    "head": 39,
    "name": "Rabana nap",
    "nameSi": "රබාන නින්ද",
    "temperament": "sleepy",
    "character": "asleep through the loudest part"
   },
   "55": {
    "head": 55,
    "name": "Tug-of-war mud",
    "nameSi": "ලණු අදින මඩ",
    "temperament": "curious",
    "character": "everyone fell down; you fell furthest"
   },
   "68": {
    "head": 68,
    "name": "The lost coin",
    "nameSi": "නැති වුණු කාසිය",
    "temperament": "curious",
    "character": "the kiribath coin was not in your piece"
   },
   "85": {
    "head": 85,
    "name": "Firecracker fright",
    "nameSi": "රතිඤ්ඤා බය",
    "temperament": "hurried",
    "character": "gone before the echo"
   },
   "96": {
    "head": 96,
    "name": "One more visit",
    "nameSi": "තව එක ගෙදරක්",
    "temperament": "curious",
    "character": "there is always one more house to visit"
   }
  },
  "ladderLabels": {
   "3": "The rabana starts and everyone comes out",
   "10": "You won the lime-and-spoon race",
   "20": "Kokis, still warm",
   "32": "The tug-of-war team needed exactly you",
   "45": "You found the hidden coin in the kiribath",
   "58": "New clothes, first visit done well",
   "70": "The pillow fight champion",
   "82": "Firecrackers, and nobody's fingers hurt"
  }
 },
 {
  "id": "poya-moon",
  "name": "The Full Moon",
  "ladders": {
   "4": 23,
   "12": 32,
   "24": 45,
   "37": 56,
   "50": 70,
   "63": 81,
   "76": 90
  },
  "snakes": {
   "18": 9,
   "30": 20,
   "43": 31,
   "59": 47,
   "73": 62,
   "88": 75
  },
  "specials": {
   "15": "again",
   "54": "again",
   "84": "again"
  },
  "nameSi": "පුර හඳ",
  "seasonal": "poya",
  "themeId": "lastclimb",
  "avg": 28,
  "group": "seasonal",
  "mood": "Lanterns, vines and drifting clouds. Gentle on purpose, with no miss-a-turn and no swaps.",
  "moodSi": "පහන් කූඩු, වැල් සහ පාවෙන වලාකුළු. හිතාමතාම මෘදුයි, වට මගහැරීමුත් නෑ මාරු වීමුත් නෑ.",
  "snakeMeta": {
   "18": {
    "head": 18,
    "name": "A drifting cloud",
    "nameSi": "පාවෙන වලාකුළ",
    "temperament": "sleepy",
    "character": "slow, and it passes"
   },
   "30": {
    "head": 30,
    "name": "Dew on the path",
    "nameSi": "මඟේ පිනි",
    "temperament": "curious",
    "character": "careful steps for a while"
   },
   "43": {
    "head": 43,
    "name": "A lantern to relight",
    "nameSi": "ආයෙත් දල්වන කූඩුව",
    "temperament": "curious",
    "character": "you go back and light it properly"
   },
   "59": {
    "head": 59,
    "name": "Cloud over the moon",
    "nameSi": "හඳ උඩ වලාකුළ",
    "temperament": "curious",
    "character": "a short dark stretch"
   },
   "73": {
    "head": 73,
    "name": "The quiet lane",
    "nameSi": "නිස්කලංක පාර",
    "temperament": "curious",
    "character": "longer than it looked"
   },
   "88": {
    "head": 88,
    "name": "Almost morning",
    "nameSi": "උදේට ළඟයි",
    "temperament": "curious",
    "character": "the last gentle slide"
   }
  },
  "ladderLabels": {
   "4": "A lantern lit early",
   "12": "The road is quiet and bright",
   "24": "Someone shares their tea",
   "37": "Moonlight on the paddy",
   "50": "A slow walk, no hurry",
   "63": "Lanterns all along the lane",
   "76": "The moon is high and the air is cool"
  }
 }
];
  var NEW_BOARDS = ALL_NEW_BOARDS.filter(function(b){return b.group!=="seasonal";});
  var SEASONAL_BOARDS = ALL_NEW_BOARDS.filter(function(b){return b.group==="seasonal";})
    .sort(function(a,b){return a.id==="poya-moon"?-1:1;});
  ALL_NEW_BOARDS.forEach(function(b){
    ["snakes","ladders","specials"].forEach(function(k){b[k]=intMap(b[k]||{});});
    if(b.routers)b.routers=intMap(b.routers);
    var meta={};Object.keys(b.snakeMeta||{}).forEach(function(k){meta[Number(k)]=b.snakeMeta[k];});b.snakeMeta=meta;
  });
  function seasonForDate(dateStr){
    if(SEASONAL_DATES.poya[dateStr])return {kind:"poya",name:SEASONAL_DATES.poya[dateStr],nameSi:SEASONAL_DATES.poyaSi[SEASONAL_DATES.poya[dateStr]],board:SEASONAL_BOARDS[0]};
    /* Avurudu week around the gazetted days, not invented auspicious times */
    var keys=Object.keys(SEASONAL_DATES.avurudu);
    for(var i=0;i<keys.length;i++){
      var d=(Date.parse(dateStr)-Date.parse(keys[i]))/86400000;
      if(SEASONAL_DATES.avurudu[keys[i]]==="day"&&d>=-3&&d<=4)return {kind:"avurudu",name:"Sinhala and Tamil New Year",nameSi:"සිංහල හා දෙමළ අලුත් අවුරුද්ද",board:SEASONAL_BOARDS[1],exact:d===0};
    }
    return null;
  }

  function replayStates(board,rolls,options){
    options=options||{};
    var state=createGame({board:board,playerCount:options.playerCount||2,specials:options.specials,rules:options.rules});
    var states=[state],allEvents=[];
    (rolls||[]).forEach(function(die){
      if(isFinished(state))throw new Error("replay continues past the win");
      var r=applyRoll(state,die);state=r.state;states.push(state);allEvents.push(r.events);
    });
    return {states:states,events:allEvents,final:state};
  }
  function replayHighlights(events){
    var out=[];
    events.forEach(function(evs,i){
      evs.forEach(function(e){
        if(e.type==="snake")out.push({roll:i+1,kind:"snake",drop:e.from-e.to,player:e.player,at:e.from});
        if(e.type==="ladder"&&e.to-e.from>=25)out.push({roll:i+1,kind:"ladder",player:e.player,at:e.from});
        if(e.type==="move"&&e.bounced)out.push({roll:i+1,kind:"bounce",player:e.player,at:e.to});
        if(e.type==="forfeit")out.push({roll:i+1,kind:"forfeit",player:e.player});
        if(e.type==="win")out.push({roll:i+1,kind:"win",player:e.player});
      });
    });
    return out;
  }

  /* Tournaments are local and say so. Pure bracket/run logic here; the
     page supplies boards and records results. */
  function createTournament(kind,options){
    options=options||{};
    if(kind==="climb")return {kind:kind,boardIndex:0,lives:options.lives||3,wins:0,totalRolls:0,history:[],done:false,champion:null};
    if(kind==="bestOfFive")return {kind:kind,names:(options.names||["Human","Site Agent"]).slice(0,2),score:[0,0],match:0,history:[],done:false,champion:null};
    if(kind==="knockout"){
      var names=(options.names||[]).filter(Boolean);
      if([4,8].indexOf(names.length)<0)throw new Error("knockout needs 4 or 8 names");
      return {kind:kind,names:names,alive:names.slice(),pair:0,winners:[],round:1,history:[],done:false,champion:null};
    }
    throw new Error("unknown tournament "+kind);
  }
  function tournamentMatch(t){
    if(t.done)return null;
    if(t.kind==="climb")return {boardId:BOARDS[t.boardIndex].id,names:["Human","Site Agent"]};
    if(t.kind==="bestOfFive")return {boardId:BOARDS[Math.min(BOARDS.length-1,2+t.match*2)].id,names:t.names};
    return {boardId:BOARDS[Math.min(BOARDS.length-1,1+t.round*2+t.pair)].id,names:[t.alive[t.pair*2],t.alive[t.pair*2+1]]};
  }
  function recordTournament(t,winner,info){
    info=info||{};var out=JSON.parse(JSON.stringify(t));
    if(out.done)throw new Error("tournament is finished");
    out.history.push({winner:winner,rolls:info.rolls||0,boardId:info.boardId,replay:info.replay||null,names:info.names||null});
    if(out.kind==="climb"){
      out.totalRolls+=info.rolls||0;
      if(winner===0){out.wins++;out.boardIndex++;if(out.boardIndex>=BOARDS.length){out.done=true;out.champion="Human";}}
      else{out.lives--;if(out.lives<=0){out.done=true;out.champion="Site Agent";}}
    }else if(out.kind==="bestOfFive"){
      out.score[winner]++;out.match++;
      if(out.score[winner]>=3){out.done=true;out.champion=out.names[winner];}
    }else{
      out.winners.push(out.alive[out.pair*2+winner]);out.pair++;
      if(out.pair*2>=out.alive.length){
        if(out.winners.length===1){out.done=true;out.champion=out.winners[0];}
        else{out.alive=out.winners;out.winners=[];out.pair=0;out.round++;}
      }
    }
    return out;
  }

  return {
    SIZE: SIZE,
    BOARDS: BOARDS,
    boardById: boardById,
    squareToRowCol: squareToRowCol,
    rollDie: rollDie,
    seededRandom: seededRandom,
    movePath: movePath,
    createGame: createGame,
    applyRoll: applyRoll,
    isFinished: isFinished,
    validateBoard: validateBoard, validateBoardCodes: validateBoardCodes,
    simulateSoloGame: simulateSoloGame, simulateBoard: simulateBoard,
    findBoard: findBoard, normalizeBoard: normalizeBoard, freezeBoard: freezeBoard,
    migrateState: migrateState, hashString: hashString, diceStream: diceStream, diceSequence: diceSequence,
    generateBoard: generateBoard, dailyForDate: dailyForDate, DAILY_VERSION: DAILY_VERSION,
    SNAKE_POOL: SNAKE_POOL, TEMPERAMENTS: TEMPERAMENTS, snakeMeta: snakeMeta, nameSnakes: nameSnakes,
    SEASONAL_DATES: SEASONAL_DATES, SEASONAL_BOARDS: SEASONAL_BOARDS, seasonForDate: seasonForDate,
    choiceOptions: choiceOptions, bestChoice: bestChoice,
    replayStates: replayStates, replayHighlights: replayHighlights,
    NEW_BOARDS: NEW_BOARDS, boardSize: boardSize, boardRules: boardRules, clampedTail: clampedTail,
    seasonAt: seasonAt, solveDaily: solveDaily, shortestGame: shortestGame, editorWarnings: editorWarnings,
    createTournament: createTournament, tournamentMatch: tournamentMatch, recordTournament: recordTournament
  };
});
