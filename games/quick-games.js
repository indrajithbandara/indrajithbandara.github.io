/* Three quick games for /games/ — Tic-Tac-Toe vs the Site Agent,
   Memory Pairs, and Reaction. Everything runs locally; only the
   reaction best time is kept, in this browser. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };

  /* ---- Tic-Tac-Toe ---- */
  var LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  var board, over;
  function winner(b) {
    for (var i = 0; i < LINES.length; i++) {
      var l = LINES[i];
      if (b[l[0]] && b[l[0]] === b[l[1]] && b[l[1]] === b[l[2]]) return b[l[0]];
    }
    return b.every(Boolean) ? "draw" : null;
  }
  function agentMove() {
    var empty = board.map(function (v, i) { return v ? null : i; }).filter(function (v) { return v !== null; });
    function tryFor(mark) {
      for (var i = 0; i < empty.length; i++) {
        board[empty[i]] = mark;
        var w = winner(board) === mark;
        board[empty[i]] = "";
        if (w) return empty[i];
      }
      return -1;
    }
    var move = tryFor("O");
    if (move < 0) move = tryFor("X");            /* block */
    if (move < 0 && !board[4]) move = 4;          /* centre */
    if (move < 0) {
      var corners = [0, 2, 6, 8].filter(function (i) { return !board[i]; });
      var pool = corners.length && Math.random() < 0.8 ? corners : empty;
      move = pool[Math.floor(Math.random() * pool.length)];
    }
    board[move] = "O";
  }
  function renderTTT(status) {
    var el = $("tttBoard"); el.innerHTML = "";
    board.forEach(function (v, i) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "ttt-cell" + (v === "O" ? " agent" : "");
      b.textContent = v; b.disabled = !!v || over;
      b.setAttribute("aria-label", "Square " + (i + 1) + (v ? ", " + v : ", empty"));
      b.addEventListener("click", function () {
        if (over || board[i]) return;
        board[i] = "X";
        var w = winner(board);
        if (!w) { agentMove(); w = winner(board); }
        over = !!w;
        renderTTT(w === "X" ? "You win. The cat is pretending not to care." :
                  w === "O" ? "Site Agent wins. Rematch?" :
                  w === "draw" ? "A draw. Honours even." : "Your move.");
      });
      el.appendChild(b);
    });
    if (status) $("tttStatus").textContent = status;
  }
  function resetTTT() { board = Array(9).fill(""); over = false; renderTTT("Your move. You are X."); }
  if ($("tttBoard")) { resetTTT(); $("tttReset").addEventListener("click", resetTTT); }

  /* ---- Memory Pairs ---- */
  var SYMBOLS = ["◆", "●", "▲", "■", "★", "✿"];
  var first, lock, flips, matched;
  function resetMemory() {
    var deck = SYMBOLS.concat(SYMBOLS);
    for (var i = deck.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = deck[i]; deck[i] = deck[j]; deck[j] = t;
    }
    first = null; lock = false; flips = 0; matched = 0;
    var el = $("memoryBoard"); el.innerHTML = "";
    deck.forEach(function (sym, i) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "memory-card"; b.textContent = "?";
      b.dataset.symbol = sym;
      b.setAttribute("aria-label", "Card " + (i + 1) + ", face down");
      b.addEventListener("click", function () {
        if (lock || b.classList.contains("matched") || b === first) return;
        b.textContent = sym; flips++;
        if (!first) { first = b; $("memoryStatus").textContent = flips + " flips. Find its pair."; return; }
        if (first.dataset.symbol === sym) {
          first.classList.add("matched"); b.classList.add("matched");
          first.disabled = b.disabled = true; first = null; matched++;
          $("memoryStatus").textContent = matched === 6 ?
            "All six pairs in " + flips + " flips." :
            matched + " of 6 pairs · " + flips + " flips.";
        } else {
          lock = true; var prev = first; first = null;
          $("memoryStatus").textContent = flips + " flips. Not a pair.";
          setTimeout(function () { prev.textContent = "?"; b.textContent = "?"; lock = false; }, 700);
        }
      });
      el.appendChild(b);
    });
    $("memoryStatus").textContent = "Flip a card.";
  }
  if ($("memoryBoard")) { resetMemory(); $("memoryReset").addEventListener("click", resetMemory); }

  /* ---- Reaction ---- */
  var pad = $("reactionPad"), timer = null, readyAt = 0, state = "idle";
  function best() { try { return Number(localStorage.getItem("quick-games:reaction-best")) || 0; } catch (e) { return 0; } }
  if (pad) {
    if (best()) $("reactionStatus").textContent = "Best so far: " + best() + " ms (this device only).";
    pad.addEventListener("click", function () {
      if (state === "idle" || state === "done") {
        state = "waiting"; pad.className = "reaction-pad waiting";
        pad.textContent = "Wait for green…";
        $("reactionStatus").textContent = "Steady…";
        timer = setTimeout(function () {
          state = "ready"; readyAt = performance.now();
          pad.className = "reaction-pad ready"; pad.textContent = "Tap!";
        }, 1200 + Math.random() * 2800);
      } else if (state === "waiting") {
        clearTimeout(timer); state = "idle";
        pad.className = "reaction-pad"; pad.textContent = "Too soon — tap to try again";
        $("reactionStatus").textContent = "Early tap. The wait restarts.";
      } else if (state === "ready") {
        var ms = Math.round(performance.now() - readyAt);
        state = "done"; pad.className = "reaction-pad";
        pad.textContent = ms + " ms — tap to go again";
        var b = best();
        if (!b || ms < b) {
          try { localStorage.setItem("quick-games:reaction-best", String(ms)); } catch (e) {}
          $("reactionStatus").textContent = "New best: " + ms + " ms.";
        } else {
          $("reactionStatus").textContent = ms + " ms · best " + b + " ms.";
        }
      }
    });
  }
})();
