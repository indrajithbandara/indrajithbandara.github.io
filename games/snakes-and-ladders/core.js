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

  function boardById(id) {
    for (var i = 0; i < BOARDS.length; i++) {
      if (BOARDS[i].id === id) return BOARDS[i];
    }
    return BOARDS[0];
  }

  /* ----------------------------- geometry ----------------------------- */

  /* Square -> {row, col}, row 0 at the bottom, col 0 at the left.
   * 1 is bottom-left, 10 bottom-right, 11 above 10, 100 top-left. */
  function squareToRowCol(n) {
    var row = Math.floor((n - 1) / 10);
    var within = (n - 1) % 10;
    var col = row % 2 === 0 ? within : 9 - within;
    return { row: row, col: col };
  }

  /* ------------------------------- die -------------------------------- */

  /* One fair die for everybody. Uses crypto.getRandomValues with
   * rejection sampling when available (252 is the largest multiple of
   * 6 below 256, so bytes 252-255 are discarded rather than skewing
   * faces 1-4). A custom random() returning [0,1) can be passed in,
   * which is what the simulations use for reproducible runs. */
  function rollDie(random) {
    if (typeof random === "function") {
      return 1 + Math.floor(random() * 6);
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
  function movePath(from, die) {
    var path = [];
    var pos = from;
    var dir = 1;
    for (var i = 0; i < die; i++) {
      if (pos + dir > SIZE) dir = -1;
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
      specials: s.specials,
      players: s.players.map(function (p) {
        return { pos: p.pos, skip: p.skip, rolls: p.rolls, snakes: p.snakes, ladders: p.ladders, sixes: p.sixes };
      }),
      current: s.current,
      sixesInTurn: s.sixesInTurn,
      turnStart: s.turnStart.map(function (p) { return { pos: p.pos, skip: p.skip }; }),
      winner: s.winner,
      totalRolls: s.totalRolls,
      turnNumber: s.turnNumber
    };
  }

  /* ------------------------------- game ------------------------------- */

  function createGame(options) {
    options = options || {};
    var board = boardById(options.boardId || BOARDS[0].id);
    var count = options.playerCount || 2;
    var players = [];
    for (var i = 0; i < count; i++) {
      players.push({ pos: 0, skip: 0, rolls: 0, snakes: 0, ladders: 0, sixes: 0 });
    }
    return {
      version: 1,
      boardId: board.id,
      specials: options.specials !== false, /* on by default */
      players: players,
      current: 0,
      sixesInTurn: 0,
      turnStart: snapshot(players),
      winner: null,
      totalRolls: 0,
      turnNumber: 1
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
    var board = boardById(state.boardId);
    var events = [];
    var me = state.current;
    var player = state.players[me];

    player.rolls += 1;
    state.totalRolls += 1;
    if (die === 6) {
      player.sixes += 1;
      state.sixesInTurn += 1;
    }
    events.push({ type: "roll", player: me, die: die, sixesInTurn: state.sixesInTurn });

    /* Three sixes: the third one isn't moved, and the whole turn is
     * undone — both players return to where they stood when it began. */
    if (state.sixesInTurn >= 3) {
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
    var path = movePath(from, die);
    var landed = path[path.length - 1];
    player.pos = landed;
    events.push({
      type: "move",
      player: me,
      from: from,
      to: landed,
      path: path,
      bounced: path.indexOf(SIZE) !== -1 && landed !== SIZE
    });

    if (landed === SIZE) {
      state.winner = me;
      events.push({ type: "win", player: me });
      return { state: state, events: events };
    }

    var extra = die === 6 ? "six" : null;
    var endsTurn = false;

    if (board.snakes[landed] !== undefined) {
      var tail = board.snakes[landed];
      player.pos = tail;
      player.snakes += 1;
      events.push({ type: "snake", player: me, from: landed, to: tail });
    } else if (board.ladders[landed] !== undefined) {
      var top = board.ladders[landed];
      player.pos = top;
      player.ladders += 1;
      events.push({ type: "ladder", player: me, from: landed, to: top });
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
  function validateBoard(board) {
    var errors = [];
    var heads = Object.keys(board.snakes).map(Number);
    var feet = Object.keys(board.ladders).map(Number);
    var specialSquares = Object.keys(board.specials).map(Number);
    var tails = heads.map(function (h) { return board.snakes[h]; });
    var tops = feet.map(function (f) { return board.ladders[f]; });

    function has(list, v) { return list.indexOf(v) !== -1; }

    heads.forEach(function (h) {
      var t = board.snakes[h];
      if (!(h >= 2 && h <= 99)) errors.push("snake head " + h + " is out of range (2-99)");
      if (!(t >= 1 && t < h)) errors.push("snake " + h + "->" + t + " doesn't go downwards");
      if (has(feet, h)) errors.push("square " + h + " is both a snake head and a ladder foot");
      if (has(specialSquares, h)) errors.push("square " + h + " is both a snake head and a special");
      if (has(heads, t)) errors.push("snake tail " + t + " sits on another snake's head (chain)");
      if (has(feet, t)) errors.push("snake tail " + t + " sits on a ladder foot (chain)");
      if (has(specialSquares, t)) errors.push("snake tail " + t + " sits on a special square (chain)");
    });
    feet.forEach(function (f) {
      var t = board.ladders[f];
      if (!(f >= 1 && f <= 98)) errors.push("ladder foot " + f + " is out of range (1-98)");
      if (!(t > f && t <= 99)) errors.push("ladder " + f + "->" + t + " doesn't climb within the board");
      if (has(specialSquares, f)) errors.push("square " + f + " is both a ladder foot and a special");
      if (has(heads, t)) errors.push("ladder top " + t + " sits on a snake's head (chain)");
      if (has(feet, t)) errors.push("ladder top " + t + " sits on another ladder's foot (chain)");
      if (has(specialSquares, t)) errors.push("ladder top " + t + " sits on a special square (chain)");
    });
    specialSquares.forEach(function (s) {
      if (!(s >= 2 && s <= 99)) errors.push("special square " + s + " is out of range (2-99)");
      if (["again", "miss", "swap"].indexOf(board.specials[s]) === -1) {
        errors.push("special square " + s + " has unknown kind " + board.specials[s]);
      }
    });
    if (has(tails, 100) || has(tops, 100)) errors.push("something delivers you straight to 100");

    /* Reachability, classic rules: from every square you can actually
     * rest on, 100 must still be reachable, and 100 must be reachable
     * from the start. This is what rules out a board where the last
     * row is so full of snakes that the game can never end. */
    function settle(n) {
      if (board.snakes[n] !== undefined) return board.snakes[n];
      if (board.ladders[n] !== undefined) return board.ladders[n];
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
        var p = movePath(pos, d);
        var land = p[p.length - 1];
        var dest = land === SIZE ? SIZE : settle(land);
        edges[pos].push(dest);
        if (dest !== SIZE && !resting[dest]) {
          resting[dest] = true;
          queue.push(dest);
        }
      }
    }
    /* Reverse walk from 100: who can still get home? */
    var canFinish = { 100: true };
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
      if (!canFinish[pos]) errors.push("100 can't be reached from square " + pos);
    });
    if (!canFinish[0]) errors.push("100 isn't reachable from the start at all");

    return errors;
  }

  /* ---------------------------- simulation ---------------------------- */

  /* Play one solo game to the end and report how it went. A safety cap
   * keeps a pathological board from looping forever; `finished` says
   * whether the cap was what stopped it. */
  function simulateSoloGame(boardId, random, options) {
    options = options || {};
    var state = createGame({
      boardId: boardId,
      playerCount: 1,
      specials: options.specials === true /* classic unless asked */
    });
    var cap = options.cap || 10000;
    while (!isFinished(state) && state.totalRolls < cap) {
      state = applyRoll(state, rollDie(random)).state;
    }
    return {
      finished: isFinished(state),
      rolls: state.totalRolls,
      snakes: state.players[0].snakes,
      ladders: state.players[0].ladders
    };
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
    validateBoard: validateBoard,
    simulateSoloGame: simulateSoloGame
  };
});
