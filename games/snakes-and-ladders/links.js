/*
 * links.js — boards, replays and two-player games as links.
 *
 * No server, no account, no network request: a link carries a small,
 * versioned, checksummed payload in the URL fragment (fragments aren't
 * sent to a server and they survive WhatsApp). Positions are never in a
 * link-game payload. A game is a board, a seed both players committed
 * to, and a number of rolls; the engine replays it, so there's nothing
 * to edit that produces a better square.
 *
 * Honest limits, also stated in the UI: anyone who reads the seed can
 * know future dice, but classic Snakes and Ladders has no decisions, so
 * that knowledge can't be spent on a better move. This is resistant to
 * the cheats that matter, not "cheat-proof".
 */
(function (root, factory) {
  "use strict";
  var C = typeof module === "object" && module.exports ? require("./core.js") : root.SnakesCore;
  var api = factory(C);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.SnakesLinks = api;
})(typeof self !== "undefined" ? self : this, function (C) {
  "use strict";
  var VERSION = 1;
  var ALL = C.BOARDS.concat(C.NEW_BOARDS||[]).concat(C.SEASONAL_BOARDS);
  var KINDS = ["again", "miss", "swap"];

  /* SHA-256, synchronous and dependency-free. Constants are derived from
   * prime roots exactly as the standard defines them; a test pins the
   * well-known "abc" vector so this can't drift quietly. */
  function sha256(ascii) {
    function rr(v, a) { return (v >>> a) | (v << (32 - a)); }
    var mathPow = Math.pow, maxWord = mathPow(2, 32), result = "";
    var words = [], asciiBitLength = ascii.length * 8;
    var hash = sha256.h = sha256.h || [], k = sha256.k = sha256.k || [];
    var primeCounter = k.length, isComposite = {};
    for (var candidate = 2; primeCounter < 64; candidate++) {
      if (!isComposite[candidate]) {
        for (var i = 0; i < 313; i += candidate) isComposite[i] = candidate;
        hash[primeCounter] = (mathPow(candidate, .5) * maxWord) | 0;
        k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
      }
    }
    ascii += "\x80";
    while (ascii.length % 64 - 56) ascii += "\x00";
    for (i = 0; i < ascii.length; i++) {
      var j = ascii.charCodeAt(i);
      if (j >> 8) throw new Error("sha256 input must be bytes");
      words[i >> 2] |= j << ((3 - i) % 4) * 8;
    }
    words[words.length] = ((asciiBitLength / maxWord) | 0);
    words[words.length] = (asciiBitLength);
    for (j = 0; j < words.length;) {
      var w = words.slice(j, j += 16), oldHash = hash;
      hash = hash.slice(0, 8);
      for (i = 0; i < 64; i++) {
        var w15 = w[i - 15], w2 = w[i - 2];
        var a = hash[0], e = hash[4];
        var temp1 = hash[7]
          + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25))
          + ((e & hash[5]) ^ ((~e) & hash[6]))
          + k[i]
          + (w[i] = (i < 16) ? w[i] : (
              w[i - 16]
              + (rr(w15, 7) ^ rr(w15, 18) ^ (w15 >>> 3))
              + w[i - 7]
              + (rr(w2, 17) ^ rr(w2, 19) ^ (w2 >>> 10))
            ) | 0);
        var temp2 = (rr(a, 2) ^ rr(a, 13) ^ rr(a, 22))
          + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
        hash = [(temp1 + temp2) | 0].concat(hash);
        hash[4] = (hash[4] + temp1) | 0;
      }
      for (i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
    }
    for (i = 0; i < 8; i++) {
      for (j = 3; j + 1; j--) {
        var b = (hash[i] >> (j * 8)) & 255;
        result += ((b < 16) ? "0" : "") + b.toString(16);
      }
    }
    return result;
  }
  function utf8Bytes(str) {
    var encoded = unescape(encodeURIComponent(String(str))), out = [];
    for (var i = 0; i < encoded.length; i++) out.push(encoded.charCodeAt(i));
    return out;
  }
  function sha256Text(str) {
    return sha256(utf8Bytes(str).map(function (b) { return String.fromCharCode(b); }).join(""));
  }

  function Writer() { this.bytes = []; }
  Writer.prototype.u8 = function (n) { this.bytes.push(n & 255); };
  Writer.prototype.varint = function (n) {
    n = Math.floor(n);
    do { var b = n % 128; n = Math.floor(n / 128); this.u8(n ? b + 128 : b); } while (n);
  };
  Writer.prototype.text = function (str, maxBytes) {
    var s = String(str == null ? "" : str);
    while (utf8Bytes(s).length > (maxBytes || 80)) s = s.slice(0, -1);
    var bytes = utf8Bytes(s);
    this.varint(bytes.length);
    this.bytes = this.bytes.concat(bytes);
  };
  function Reader(bytes) { this.bytes = bytes; this.at = 0; }
  Reader.prototype.u8 = function () {
    if (this.at >= this.bytes.length) throw new Error("link looks cut off");
    return this.bytes[this.at++];
  };
  Reader.prototype.varint = function () {
    var n = 0, shift = 1;
    for (var i = 0; i < 5; i++) {
      var b = this.u8();
      n += (b & 127) * shift;
      if (!(b & 128)) return n;
      shift *= 128;
    }
    throw new Error("link number is too large");
  };
  Reader.prototype.text = function (maxBytes) {
    var len = this.varint();
    if (len > (maxBytes || 120) || this.at + len > this.bytes.length) throw new Error("link looks cut off");
    var bytes = this.bytes.slice(this.at, this.at + len); this.at += len;
    return decodeURIComponent(escape(bytes.map(function (b) { return String.fromCharCode(b); }).join("")));
  };

  function crc8(bytes) {
    var crc = 0;
    bytes.forEach(function (b) {
      crc ^= b;
      for (var i = 0; i < 8; i++) crc = (crc & 128) ? ((crc << 1) ^ 7) & 255 : (crc << 1) & 255;
    });
    return crc;
  }
  function toBase64Url(bytes) {
    var bin = bytes.map(function (b) { return String.fromCharCode(b); }).join("");
    var b64 = typeof btoa === "function" ? btoa(bin) : Buffer.from(bytes).toString("base64");
    return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function fromBase64Url(str) {
    if (!/^[A-Za-z0-9_-]+$/.test(str)) throw new Error("link contains unexpected characters");
    var b64 = str.replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4) b64 += "=";
    var bin;
    try { bin = typeof atob === "function" ? atob(b64) : Buffer.from(b64, "base64").toString("binary"); }
    catch (e) { throw new Error("link looks cut off or changed"); }
    var out = [];
    for (var i = 0; i < bin.length; i++) out.push(bin.charCodeAt(i));
    return out;
  }
  function pack(type, writer) {
    var bytes = [VERSION, type.charCodeAt(0)].concat(writer.bytes);
    bytes.push(crc8(bytes));
    return type + "=" + toBase64Url(bytes);
  }

  function writeBoard(w, board) {
    board = C.normalizeBoard(board);
    var idx = ALL.findIndex(function (b) {
      return b.id === board.id && JSON.stringify(b.snakes) === JSON.stringify(board.snakes)
        && JSON.stringify(b.ladders) === JSON.stringify(board.ladders)
        && JSON.stringify(b.specials) === JSON.stringify(board.specials);
    });
    if (idx >= 0) { w.u8(0); w.u8(idx); return; }
    w.u8(1);
    w.u8(Math.max(0, C.BOARDS.findIndex(function (b) { return b.id === board.themeId; })));
    w.text(board.id, 40); w.text(board.name, 80); w.text(board.nameSi, 120);
    [board.snakes, board.ladders].forEach(function (map) {
      var keys = Object.keys(map).map(Number).sort(function (a, b) { return a - b; });
      w.u8(keys.length);
      keys.forEach(function (k) { w.u8(k); w.u8(map[k]); });
    });
    var sp = Object.keys(board.specials).map(Number).sort(function (a, b) { return a - b; });
    w.u8(sp.length);
    sp.forEach(function (k) { w.u8(k); w.u8(KINDS.indexOf(board.specials[k])); });
  }
  function readBoard(r) {
    var mode = r.u8();
    if (mode === 0) {
      var idx = r.u8();
      if (!ALL[idx]) throw new Error("link names a board this version doesn't know");
      return ALL[idx];
    }
    if (mode !== 1) throw new Error("link board format isn't understood");
    var theme = C.BOARDS[r.u8()] || C.BOARDS[0];
    var board = { themeId: theme.id, id: r.text(40), name: r.text(80), nameSi: r.text(120), snakes: {}, ladders: {}, specials: {} };
    ["snakes", "ladders"].forEach(function (key) {
      var n = r.u8();
      if (n > 20) throw new Error("link board has too many " + key);
      for (var i = 0; i < n; i++) board[key][r.u8()] = r.u8();
    });
    var n = r.u8();
    if (n > 12) throw new Error("link board has too many specials");
    for (var i = 0; i < n; i++) {
      var sq = r.u8(), kind = KINDS[r.u8()];
      if (!kind) throw new Error("link board has an unknown special");
      board.specials[sq] = kind;
    }
    board = C.normalizeBoard(board);
    var errors = C.validateBoard(board);
    if (errors.length) throw new Error("that board isn't playable: " + errors[0]);
    return board;
  }
  function writeRolls(w, rolls) {
    w.varint(rolls.length);
    var acc = 0, bits = 0;
    rolls.forEach(function (d) {
      if (!(d >= 1 && d <= 6)) throw new Error("bad roll in replay");
      acc |= (d - 1) << bits; bits += 3;
      while (bits >= 8) { w.u8(acc & 255); acc >>= 8; bits -= 8; }
    });
    if (bits) w.u8(acc & 255);
  }
  function readRolls(r) {
    var n = r.varint();
    if (n > 5000) throw new Error("replay is implausibly long");
    var out = [], acc = 0, bits = 0;
    while (out.length < n) {
      while (bits < 3) { acc |= r.u8() << bits; bits += 8; }
      var d = (acc & 7) + 1; acc >>= 3; bits -= 3;
      if (d > 6) throw new Error("replay contains an impossible die");
      out.push(d);
    }
    return out;
  }
  function writePeople(w, names, tokens) {
    (names || []).slice(0, 2).forEach(function (n) { w.text(n, 48); });
    (tokens || []).slice(0, 2).forEach(function (n) { w.text(n, 20); });
  }

  function encodeBoard(board) { var w = new Writer(); writeBoard(w, board); return pack("b", w); }
  function encodeReplay(data) {
    var w = new Writer();
    writeBoard(w, data.board);
    w.u8(data.specials === false ? 0 : 1);
    w.u8(data.playerCount || (data.names || []).length || 2);
    w.u8(data.rules === "choice" ? 1 : 0);
    w.text((data.names || [])[0] || "Human", 48); w.text((data.names || [])[1] || "Site Agent", 48);
    w.text((data.tokens || [])[0] || "elephant", 20); w.text((data.tokens || [])[1] || "cat", 20);
    w.varint(data.startAt || 0);
    writeRolls(w, data.rolls || []);
    return pack("r", w);
  }
  function randomSecret() {
    var bytes = new Uint8Array(16);
    if (typeof crypto !== "undefined" && crypto.getRandomValues) crypto.getRandomValues(bytes);
    else for (var i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
    return Array.from(bytes).map(function (b) { return b.toString(16).padStart(2, "0"); }).join("");
  }
  function commitmentFor(secret) { return sha256Text("snakes-commit-v1:" + secret).slice(0, 32); }
  function seedFor(hostSecret, guestSecret) { return sha256Text("snakes-seed-v1:" + hostSecret + ":" + guestSecret); }

  function writeInvite(w, d) {
    w.text(d.gameId, 40); writeBoard(w, d.board);
    w.u8(d.specials === false ? 0 : 1);
    w.text(d.hostName, 48); w.text(d.hostToken || "elephant", 20); w.text(d.commitment, 40);
  }
  function readInvite(r) {
    return { gameId: r.text(40), board: readBoard(r), specials: !!r.u8(),
      hostName: r.text(48), hostToken: r.text(20), commitment: r.text(40) };
  }
  function encodeInvite(d) { var w = new Writer(); writeInvite(w, d); return pack("i", w); }
  function encodeAccept(d) {
    var w = new Writer(); writeInvite(w, d);
    w.text(d.guestName, 48); w.text(d.guestToken || "cat", 20); w.text(d.guestSecret, 40);
    return pack("a", w);
  }
  function encodeGame(d) {
    var w = new Writer(); writeInvite(w, d);
    w.text(d.guestName, 48); w.text(d.guestToken || "cat", 20);
    w.text(d.guestSecret, 40); w.text(d.hostSecret, 40);
    w.varint(d.rollsPlayed || 0);
    return pack("g", w);
  }

  function decode(input) {
    var str = String(input || "").trim();
    var match = str.match(/(?:^|[#?&])([briag]=[A-Za-z0-9_-]+)/);
    if (!match) throw new Error("no game link found");
    var token = match[1];
    var type = token[0], bytes = fromBase64Url(token.slice(2));
    if (bytes.length < 3) throw new Error("link looks cut off");
    if (crc8(bytes.slice(0, -1)) !== bytes[bytes.length - 1]) throw new Error("link looks cut off or changed");
    if (bytes[0] !== VERSION) throw new Error("this link needs a newer version of the game");
    if (String.fromCharCode(bytes[1]) !== type) throw new Error("link type doesn't match its contents");
    var r = new Reader(bytes.slice(2, -1));
    var out;
    if (type === "b") out = { type: "board", board: readBoard(r) };
    else if (type === "r") {
      out = { type: "replay", board: readBoard(r), specials: !!r.u8(), playerCount: r.u8(),
        rules: r.u8() ? "choice" : "classic" };
      if ([1, 2].indexOf(out.playerCount) < 0) throw new Error("replay player count isn't supported");
      out.names = [r.text(48), r.text(48)]; out.tokens = [r.text(20), r.text(20)];
      out.startAt = r.varint(); out.rolls = readRolls(r);
      C.replayStates(out.board, out.rolls, out); /* hostile rolls fail here, politely */
    } else if (type === "i") out = Object.assign({ type: "invite" }, readInvite(r));
    else if (type === "a") {
      out = Object.assign({ type: "accept" }, readInvite(r));
      out.guestName = r.text(48); out.guestToken = r.text(20); out.guestSecret = r.text(40);
    } else if (type === "g") {
      out = Object.assign({ type: "game" }, readInvite(r));
      out.guestName = r.text(48); out.guestToken = r.text(20);
      out.guestSecret = r.text(40); out.hostSecret = r.text(40); out.rollsPlayed = r.varint();
      validateGame(out);
    } else throw new Error("unknown link type");
    if (r.at !== r.bytes.length) throw new Error("link has unexpected extra data");
    return out;
  }

  /* Replays a link game from its seed and checks the roll count lands on a
     real turn boundary (or the win), so a sender can't claim a turn and
     a half. Returns the engine state; positions come from the engine. */
  function gameState(d) {
    var seed = seedFor(d.hostSecret, d.guestSecret);
    var dice = C.diceSequence(seed, d.rollsPlayed);
    var replay = C.replayStates(d.board, dice, { specials: d.specials, playerCount: 2 });
    return { seed: seed, dice: dice, state: replay.final, states: replay.states, events: replay.events };
  }
  function validateGame(d) {
    if (commitmentFor(d.hostSecret) !== d.commitment) throw new Error("the host's revealed secret doesn't match the invite");
    if (d.rollsPlayed > 5000) throw new Error("link game is implausibly long");
    var played = gameState(d);
    if (d.rollsPlayed > 0) {
      var last = played.events[played.events.length - 1];
      if (!last.some(function (e) { return e.type === "turn" || e.type === "win"; })) {
        throw new Error("link doesn't end at the end of a turn");
      }
    }
    return played;
  }
  function checkProgress(stored, incoming) {
    if (!stored) return { ok: true, fresh: true };
    if (stored.gameId !== incoming.gameId) return { ok: false, reason: "different-game" };
    var a = seedFor(stored.hostSecret, stored.guestSecret), b = seedFor(incoming.hostSecret, incoming.guestSecret);
    if (a !== b || stored.board.id !== incoming.board.id) return { ok: false, reason: "different-game" };
    if (incoming.rollsPlayed < (stored.seenRolls || stored.rollsPlayed || 0)) return { ok: false, reason: "old-link" };
    return { ok: true };
  }
  function linkFor(fragment, base) {
    var url = base || (typeof location !== "undefined" ? location.href.split("#")[0] : "");
    return url + "#" + fragment;
  }
  return {
    VERSION: VERSION, sha256Text: sha256Text, encodeBoard: encodeBoard, encodeReplay: encodeReplay,
    encodeInvite: encodeInvite, encodeAccept: encodeAccept, encodeGame: encodeGame,
    decode: decode, randomSecret: randomSecret, commitmentFor: commitmentFor, seedFor: seedFor,
    gameState: gameState, validateGame: validateGame, checkProgress: checkProgress, linkFor: linkFor
  };
});
