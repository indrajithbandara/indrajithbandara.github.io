/*
 * art.js — the game's own drawing code, for the /games/ page.
 *
 * Everything below is copied from snakes-and-ladders/game.js, not
 * redrawn: the ten board themes, the painted scenery, the animal
 * tokens, and the spine-based snakes and ladders with the hinged jaw
 * and the swallow bulge. game.js is a working monolith that Indrajith
 * loves as it is, so this page borrows a copy of its pure drawing
 * helpers rather than refactoring the game out from under him. The
 * board layouts themselves are NOT copied — core.js loads directly,
 * so the previews here can never drift from the rules.
 *
 * The only changes from the original, each marked where it happens:
 * spineCurve/buildSnake accept an opts object (explicit points, a
 * slither phase, sizing), and the snake art gains setPhase() and
 * setHeadSway(). Called without opts, the drawing is exactly what
 * the game draws — same seeds, same colours, same heads.
 *
 * If the game ever grows a second page that needs this, the right
 * move is to make game.js load this file and delete its copy, with
 * the game's test suite watching. Until then, a copy is the safer
 * kindness.
 */
(function () {
  "use strict";

  var C = window.SnakesCore;
  var SVGNS = "http://www.w3.org/2000/svg";

  function el(tag, attrs, parent) {
    var n = document.createElementNS(SVGNS, tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (parent) parent.appendChild(n);
    return n;
  }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  /* Lighten (positive) or darken (negative) a hex colour. Snake shading
   * is derived from one base colour per snake, so a palette stays a
   * palette instead of becoming a spreadsheet. */
  function shade(hex, amount) {
    var n = parseInt(hex.slice(1), 16);
    var r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    function f(v) {
      return clamp(Math.round(amount >= 0 ? v + (255 - v) * amount : v * (1 + amount)), 0, 255);
    }
    return "#" + [f(r), f(g), f(b)].map(function (v) {
      return v.toString(16).padStart(2, "0");
    }).join("");
  }

  /* The game's geometry, same numbers: 1000 x 1000 user units, a
     square is exactly 100 across, 1 at the bottom left. */
  /* Previews can be 6x6, 10x10 or 11x11 now that the game saves the
     board itself (First Race, the Upcountry Line, daily and custom
     boards). boardPreview sets this for the length of one drawing;
     everything else on the hub keeps the classic ten. */
  var previewCols = 10;
  function squareCenter(n) {
    var tile = 1000 / previewCols;
    if (n <= 0) return { x: tile / 2, y: 1000 - tile * 0.38 };
    var rc = C.squareToRowCol(n, previewCols);
    return { x: rc.col * tile + tile / 2, y: (previewCols - 1 - rc.row) * tile + tile / 2 };
  }

  /* ======================================================================
     The ten boards: palette, mood and scenery. Layouts (where the snakes
     actually are) live in core.js, because they're rules, not paint.
     `avg` is the simulated average rolls for a lone player, rounded —
     see tests/simulation-results.md.
     ====================================================================== */

  var THEMES = {
    sinharaja: {
      avg: 38, scenery: "forest",
      mood: "Mist, giant trees and snakes that are mostly just pleased to see you.",
      moodSi: "මීදුම, දැවැන්ත ගස්, සහ ඔයාව දැකලා සතුටු වෙන සර්පයෝ.",
      sky: ["#cfe0c0", "#8fb08a"], tile: ["rgba(248,242,220,.83)", "rgba(214,226,188,.71)"],
      frame: ["#7a5a36", "#5d4125", "#463017"], ink: "#4c5a33",
      far: "#6d8f66", near: "#33513a", ladder: ["#6e4a26", "#c99a5f"],
      snakes: ["#2e7d4f", "#c9702c", "#7a4a8a", "#b83a3a", "#2a6b7a"]
    },
    colombo: {
      avg: 43, scenery: "city",
      mood: "Rooftops, cranes and the Galle Face sea breeze. Traffic's easier than this.",
      moodSi: "වහලවල්, දොඹකර සහ ගෝල්ෆේස් මුහුදු හුළඟ. වාහන තදබදය මීට වඩා ලේසියි.",
      sky: ["#f8d9ae", "#eda97c"], tile: ["rgba(253,240,218,.83)", "rgba(246,214,178,.71)"],
      frame: ["#8a5a33", "#6e4525", "#55331a"], ink: "#8a5a33",
      far: "#c97f56", near: "#7a4530", ladder: ["#75502c", "#d9ab6d"],
      snakes: ["#14665c", "#c23b2e", "#d98a1f", "#4a4d8a", "#7a8a2a"]
    },
    galle: {
      avg: 45, scenery: "fort",
      mood: "Ramparts and a lighthouse, with the ocean doing its best to distract you.",
      moodSi: "පවුරවල් සහ ප්‍රදීපාගාරය, මුහුද ඔයාගේ අවධානය වෙනතකට ගන්න හදනවා.",
      sky: ["#f6ddb4", "#e6b57e"], tile: ["rgba(252,238,212,.83)", "rgba(238,208,166,.71)"],
      frame: ["#7c5638", "#62422a", "#4a301c"], ink: "#7c5638",
      far: "#b98a5e", near: "#6e4f33", ladder: ["#6e4a26", "#c99a5f"],
      snakes: ["#1a6b7a", "#b5501f", "#5a7a2a", "#8a3a5a", "#c98a1b"]
    },
    hillcountry: {
      avg: 48, scenery: "hills",
      mood: "Tea country in the early light. Everything's green, including the trouble.",
      moodSi: "උදේ එළියේ තේ වතු. කරදරත් ඇතුළුව හැමදේම කොළ පාටයි.",
      sky: ["#f3e3b8", "#b9cf96"], tile: ["rgba(250,244,222,.83)", "rgba(220,230,190,.71)"],
      frame: ["#6e5230", "#573e22", "#402c16"], ink: "#5a6836",
      far: "#8aa86e", near: "#40603c", ladder: ["#6e4a26", "#c99a5f"],
      snakes: ["#b83a3a", "#2e6b8a", "#c9702c", "#4a6b2a", "#7a3a6b"]
    },
    sea: {
      avg: 53, scenery: "sea",
      mood: "Coral, turtles and sea snakes who have absolutely no manners.",
      moodSi: "කොරල්, කැස්බෑවෝ සහ කිසිම හැදියාවක් නැති මුහුදු සර්පයෝ.",
      sky: ["#9fd4d2", "#3f8a96"], tile: ["rgba(240,248,238,.83)", "rgba(198,228,222,.71)"],
      frame: ["#5d6b52", "#46523d", "#333d2c"], ink: "#2a5a63",
      far: "#5fa8ad", near: "#1d5a66", ladder: ["#7a6a4a", "#d9c48f"],
      snakes: ["#e0653a", "#2a5a8a", "#c94a7a", "#2e7d6b", "#d9a41f"]
    },
    yala: {
      avg: 55, scenery: "savanna",
      mood: "Dry-zone ochre, watering holes and leopard country. Watch the last row.",
      moodSi: "වියළි කලාපයේ රන්වන් පාට, වතුර වළවල් සහ කොටි රට. අන්තිම පේළිය ගැන පරිස්සමෙන්.",
      sky: ["#f8dda6", "#e0a55c"], tile: ["rgba(253,238,205,.83)", "rgba(240,208,150,.71)"],
      frame: ["#7a5228", "#5f3e1e", "#462d14"], ink: "#8a5f1e",
      far: "#c98f4a", near: "#7a5526", ladder: ["#6e4a26", "#c99a5f"],
      snakes: ["#7a6b2a", "#b5501f", "#4a4d6b", "#8a2e2e", "#2a6b5a"]
    },
    sigiriya: {
      avg: 60, scenery: "sigiriya",
      mood: "The rock fortress itself. Kashyapa built stairs; the snakes had other ideas.",
      moodSi: "ගල් බලකොටුවම තමයි. කාශ්‍යප පඩිපෙළ හැදුවා; සර්පයන්ට තිබුණේ වෙන අදහස්.",
      sky: ["#f6d3a0", "#d98f5c"], tile: ["rgba(252,236,208,.83)", "rgba(238,202,158,.71)"],
      frame: ["#6e4525", "#55331a", "#3e2511"], ink: "#7a4a26",
      far: "#a86b42", near: "#5f6b3a", ladder: ["#6e4a26", "#c99a5f"],
      snakes: ["#2e6b45", "#c23b2e", "#d98a1f", "#3a4d8a", "#7a3a5a"]
    },
    monsoon: {
      avg: 62, scenery: "monsoon",
      mood: "Rain coming in sideways. Something very long lives on 99.",
      moodSi: "පැත්තෙන් එන වැස්ස. 99 කොටුවේ හරිම දිග දෙයක් ජීවත් වෙනවා.",
      sky: ["#b8c4c4", "#6b858c"], tile: ["rgba(238,242,236,.83)", "rgba(206,218,216,.71)"],
      frame: ["#4d5560", "#3a414a", "#2a2f36"], ink: "#46565e",
      far: "#7a9296", near: "#33454e", ladder: ["#5a5148", "#b3a189"],
      snakes: ["#1d6b6b", "#c96a2c", "#4a3a7a", "#a83a3a", "#6b7a2a"]
    },
    adamspeak: {
      avg: 69, scenery: "peak",
      mood: "The pilgrim stairs before dawn, bells somewhere above you. 99 drops to 54.",
      moodSi: "පාන්දරට කලින් වන්දනා පඩිපෙළ, ඔයාට උඩින් කොහේ හරි සීනු. 99 ඉඳන් 54ටම වැටෙනවා.",
      sky: ["#e8c4b8", "#8a6b96"], tile: ["rgba(248,236,228,.83)", "rgba(226,204,206,.71)"],
      frame: ["#5d4a52", "#46363e", "#32262c"], ink: "#6b4a63",
      far: "#8a7296", near: "#3f3350", ladder: ["#6e5a4a", "#c9a98a"],
      snakes: ["#c96a2c", "#2a6b7a", "#8a3a6b", "#3a7a45", "#b83a3a"]
    },
    lastclimb: {
      avg: 82, scenery: "nightclimb",
      mood: "Night, stars, one gold square, and a snake on 99 that sends you to 48.",
      moodSi: "රාත්‍රිය, තරු, එක රන් කොටුවක්, සහ 99 ඉඳන් 48ටම යවන සර්පයෙක්.",
      sky: ["#4a548a", "#232a52"], tile: ["rgba(240,234,222,.90)", "rgba(204,200,214,.82)"],
      frame: ["#3d3a52", "#2c2a3e", "#1e1c2c"], ink: "#4a4d7a",
      far: "#3a4270", near: "#191e3d", ladder: ["#6e5a33", "#d9b96d"],
      snakes: ["#e07a3e", "#2fa3a0", "#c94a7a", "#7ac74f", "#e3ac3e"]
    }
  };

  /* ======================================================================
     Animal tokens, drawn as SVG rather than borrowed from an emoji font,
     so they look the same on every phone and they still read at 30px.
     Each face lives in a 0 0 100 100 box.
     ====================================================================== */

  var ANIMALS = {
    cat: {
      en: "Cat", si: "පූසා",
      art:
        '<path d="M20 42 L13 12 L40 25 Z" fill="#d97f2c"/><path d="M80 42 L87 12 L60 25 Z" fill="#d97f2c"/>' +
        '<path d="M21 36 L17 19 L34 27 Z" fill="#f2b8a0"/><path d="M79 36 L83 19 L66 27 Z" fill="#f2b8a0"/>' +
        '<ellipse cx="50" cy="57" rx="35" ry="31" fill="#f09a3e"/>' +
        '<path d="M38 30 v9 M50 27 v10 M62 30 v9" stroke="#c46a17" stroke-width="4.5" stroke-linecap="round"/>' +
        '<path d="M17 52 h9 M74 52 h9 M18 64 h8 M74 64 h8" stroke="#c46a17" stroke-width="4" stroke-linecap="round"/>' +
        '<ellipse cx="50" cy="70" rx="19" ry="13" fill="#fdeeda"/>' +
        '<ellipse cx="36" cy="54" rx="6" ry="7.5" fill="#2c2117"/><ellipse cx="64" cy="54" rx="6" ry="7.5" fill="#2c2117"/>' +
        '<circle cx="38" cy="51" r="2.2" fill="#fff"/><circle cx="66" cy="51" r="2.2" fill="#fff"/>' +
        '<path d="M45 65 h10 l-5 6 Z" fill="#c9564a"/>' +
        '<path d="M50 71 v4 M50 75 q-5 5 -10 2 M50 75 q5 5 10 2" stroke="#8a4a2a" stroke-width="2.6" fill="none" stroke-linecap="round"/>' +
        '<path d="M14 66 l18 3 M15 76 l17 -1 M86 66 l-18 3 M85 76 l-17 -1" stroke="#e8d5bc" stroke-width="2.2" stroke-linecap="round"/>'
    },
    elephant: {
      en: "Elephant", si: "අලියා",
      art:
        '<ellipse cx="19" cy="54" rx="16" ry="25" fill="#7f95ad" transform="rotate(8 19 54)"/>' +
        '<ellipse cx="81" cy="54" rx="16" ry="25" fill="#7f95ad" transform="rotate(-8 81 54)"/>' +
        '<ellipse cx="21" cy="55" rx="10" ry="18" fill="#c9a7a4" transform="rotate(8 21 55)"/>' +
        '<ellipse cx="79" cy="55" rx="10" ry="18" fill="#c9a7a4" transform="rotate(-8 79 55)"/>' +
        '<ellipse cx="50" cy="50" rx="29" ry="31" fill="#a7b8c9"/>' +
        '<path d="M42 22 q8 -7 16 0" stroke="#7f95ad" stroke-width="4" fill="none" stroke-linecap="round"/>' +
        '<path d="M34 78 q-3 10 3 14 q6 -6 5 -13 Z" fill="#fdf6e3"/><path d="M66 78 q3 10 -3 14 q-6 -6 -5 -13 Z" fill="#fdf6e3"/>' +
        '<path d="M50 56 q-1 18 3 27 q3 7 10 5" stroke="#a7b8c9" stroke-width="15" fill="none" stroke-linecap="round"/>' +
        '<path d="M50 56 q-1 18 3 27 q3 7 10 5" stroke="#8ea3b8" stroke-width="15" fill="none" stroke-linecap="round" stroke-dasharray="2.5 7"/>' +
        '<ellipse cx="35" cy="47" rx="5.4" ry="6.8" fill="#22303d"/><ellipse cx="65" cy="47" rx="5.4" ry="6.8" fill="#22303d"/>' +
        '<circle cx="37" cy="44" r="2" fill="#fff"/><circle cx="67" cy="44" r="2" fill="#fff"/>' +
        '<path d="M28 38 q7 -4 14 -1 M58 37 q7 -3 14 1" stroke="#7f95ad" stroke-width="3.4" fill="none" stroke-linecap="round"/>' +
        '<ellipse cx="30" cy="63" rx="6" ry="4" fill="#e8a7a0" opacity=".65"/><ellipse cx="70" cy="63" rx="6" ry="4" fill="#e8a7a0" opacity=".65"/>'
    },
    leopard: {
      en: "Leopard", si: "කොටියා",
      art:
        '<circle cx="22" cy="28" r="13" fill="#c98a2a"/><circle cx="78" cy="28" r="13" fill="#c98a2a"/>' +
        '<circle cx="22" cy="28" r="7" fill="#5a3d17"/><circle cx="78" cy="28" r="7" fill="#5a3d17"/>' +
        '<ellipse cx="50" cy="58" rx="36" ry="32" fill="#e3a93e"/>' +
        '<g fill="#5a3d17">' +
        '<circle cx="30" cy="38" r="3.6"/><circle cx="44" cy="31" r="3"/><circle cx="58" cy="33" r="3.6"/><circle cx="72" cy="40" r="3.2"/>' +
        '<circle cx="20" cy="54" r="3.4"/><circle cx="81" cy="56" r="3.4"/><circle cx="26" cy="70" r="3"/><circle cx="76" cy="72" r="3"/>' +
        '<circle cx="38" cy="42" r="2.4"/><circle cx="65" cy="44" r="2.4"/><circle cx="50" cy="38" r="2.6"/><circle cx="18" cy="42" r="2.6"/><circle cx="84" cy="44" r="2.6"/>' +
        '</g>' +
        '<ellipse cx="50" cy="72" rx="20" ry="14" fill="#fdeeda"/>' +
        '<ellipse cx="36" cy="56" rx="6.4" ry="7.6" fill="#2c2117"/><ellipse cx="64" cy="56" rx="6.4" ry="7.6" fill="#2c2117"/>' +
        '<circle cx="38" cy="53" r="2.2" fill="#fff"/><circle cx="66" cy="53" r="2.2" fill="#fff"/>' +
        '<path d="M44 67 h12 l-6 7 Z" fill="#a84a3a"/>' +
        '<path d="M50 74 v3 M50 77 q-6 5 -11 2 M50 77 q6 5 11 2" stroke="#6b4423" stroke-width="2.6" fill="none" stroke-linecap="round"/>' +
        '<circle cx="40" cy="72" r="1.3" fill="#8a6b45"/><circle cx="60" cy="72" r="1.3" fill="#8a6b45"/><circle cx="37" cy="77" r="1.3" fill="#8a6b45"/><circle cx="63" cy="77" r="1.3" fill="#8a6b45"/>'
    },
    peacock: {
      en: "Peacock", si: "මොනරා",
      art:
        '<path d="M50 34 V14 M42 35 L30 18 M58 35 L70 18" stroke="#14665c" stroke-width="3" stroke-linecap="round"/>' +
        '<ellipse cx="50" cy="11" rx="7" ry="9" fill="#1a8a8a"/><ellipse cx="28" cy="15" rx="6.4" ry="8.4" fill="#1a8a8a" transform="rotate(-24 28 15)"/>' +
        '<ellipse cx="72" cy="15" rx="6.4" ry="8.4" fill="#1a8a8a" transform="rotate(24 72 15)"/>' +
        '<circle cx="50" cy="11" r="3.6" fill="#e3ac3e"/><circle cx="28" cy="15" r="3.2" fill="#e3ac3e"/><circle cx="72" cy="15" r="3.2" fill="#e3ac3e"/>' +
        '<path d="M28 100 q2 -26 22 -30 q20 4 22 30 Z" fill="#175e8a"/>' +
        '<g fill="#1a8a8a"><circle cx="38" cy="90" r="6"/><circle cx="50" cy="94" r="6.6"/><circle cx="62" cy="90" r="6"/></g>' +
        '<g fill="#e3ac3e"><circle cx="38" cy="90" r="2.6"/><circle cx="50" cy="94" r="2.8"/><circle cx="62" cy="90" r="2.6"/></g>' +
        '<ellipse cx="50" cy="52" rx="21" ry="25" fill="#1a6ba8"/>' +
        '<path d="M31 46 q7 -6 13 -2 M56 44 q6 -4 13 2" stroke="#fdf6e3" stroke-width="4.4" fill="none" stroke-linecap="round"/>' +
        '<path d="M32 60 q6 5 12 3 M56 63 q6 2 12 -3" stroke="#fdf6e3" stroke-width="4" fill="none" stroke-linecap="round"/>' +
        '<ellipse cx="40" cy="52" rx="5.2" ry="6.6" fill="#14262e"/><ellipse cx="60" cy="52" rx="5.2" ry="6.6" fill="#14262e"/>' +
        '<circle cx="42" cy="49" r="1.9" fill="#fff"/><circle cx="62" cy="49" r="1.9" fill="#fff"/>' +
        '<path d="M43 60 h14 l-7 13 Z" fill="#e3ac3e"/><path d="M43 60 h14 l-7 4 Z" fill="#c98a1b"/>'
    },
    turtle: {
      en: "Turtle", si: "කැස්බෑවා",
      art:
        '<ellipse cx="14" cy="74" rx="10" ry="6" fill="#6b9a5a" transform="rotate(34 14 74)"/>' +
        '<ellipse cx="86" cy="74" rx="10" ry="6" fill="#6b9a5a" transform="rotate(-34 86 74)"/>' +
        '<circle cx="50" cy="62" r="37" fill="#4f7d3a"/>' +
        '<circle cx="50" cy="62" r="37" fill="none" stroke="#3a5f2c" stroke-width="4"/>' +
        '<g fill="#6b9a4a" stroke="#3a5f2c" stroke-width="2.4">' +
        '<path d="M50 38 l13 7 v14 l-13 7 l-13 -7 V45 Z"/>' +
        '<path d="M24 52 l11 -5 4 12 -8 9 -11 -3 Z"/><path d="M76 52 l-11 -5 -4 12 8 9 11 -3 Z"/>' +
        '<path d="M36 76 l14 -6 14 6 -4 13 H40 Z"/></g>' +
        '<ellipse cx="50" cy="34" rx="19" ry="17" fill="#8fbc72"/>' +
        '<ellipse cx="42" cy="32" rx="4.6" ry="5.8" fill="#22301a"/><ellipse cx="58" cy="32" rx="4.6" ry="5.8" fill="#22301a"/>' +
        '<circle cx="43.6" cy="29.6" r="1.7" fill="#fff"/><circle cx="59.6" cy="29.6" r="1.7" fill="#fff"/>' +
        '<path d="M43 42 q7 6 14 0" stroke="#3a5f2c" stroke-width="2.8" fill="none" stroke-linecap="round"/>' +
        '<ellipse cx="35" cy="40" rx="5" ry="3.4" fill="#e8a7a0" opacity=".7"/><ellipse cx="65" cy="40" rx="5" ry="3.4" fill="#e8a7a0" opacity=".7"/>'
    },
    monkey: {
      en: "Monkey", si: "වඳුරා",
      art:
        '<circle cx="16" cy="54" r="12" fill="#7a4e2a"/><circle cx="84" cy="54" r="12" fill="#7a4e2a"/>' +
        '<circle cx="16" cy="54" r="6.6" fill="#e8b8a0"/><circle cx="84" cy="54" r="6.6" fill="#e8b8a0"/>' +
        '<ellipse cx="50" cy="56" rx="34" ry="33" fill="#8a5a33"/>' +
        '<path d="M40 26 q3 -10 10 -11 q2 7 8 6 q6 -4 9 2 q-8 1 -10 7" fill="#8a5a33"/>' +
        '<ellipse cx="50" cy="60" rx="27" ry="26" fill="#f0cfa8"/>' +
        '<ellipse cx="50" cy="72" rx="19" ry="13" fill="#f8e0c2"/>' +
        '<ellipse cx="37" cy="52" rx="6" ry="7.4" fill="#2c2117"/><ellipse cx="63" cy="52" rx="6" ry="7.4" fill="#2c2117"/>' +
        '<circle cx="39" cy="49" r="2.2" fill="#fff"/><circle cx="65" cy="49" r="2.2" fill="#fff"/>' +
        '<path d="M29 42 q8 -5 16 -2 M55 40 q8 -3 16 2" stroke="#6b4423" stroke-width="3.6" fill="none" stroke-linecap="round"/>' +
        '<ellipse cx="45" cy="67" rx="3" ry="4" fill="#b07a52"/><ellipse cx="55" cy="67" rx="3" ry="4" fill="#b07a52"/>' +
        '<path d="M38 76 q12 9 24 0" stroke="#8a5a33" stroke-width="3" fill="none" stroke-linecap="round"/>'
    }
  };
  var ANIMAL_IDS = Object.keys(ANIMALS);

  /* The two players never differ by colour alone: player one is a round
     disc with a solid double ring, player two is a squircle with a dashed
     ring, and both carry a number badge. Same animal on both sides is
     allowed and still perfectly readable. */
  var DISC = [
    { ring: "#14665c", soft: "#dff0ea", shape: "circle" },
    { ring: "#b5501f", soft: "#fbe6d8", shape: "squircle" }
  ];
  var clipCounter = 0;

  function discShape(player, attrs) {
    var a = attrs || "";
    return DISC[player].shape === "circle"
      ? '<circle cx="50" cy="50" r="46" ' + a + "/>"
      : '<rect x="5" y="5" width="90" height="90" rx="30" ' + a + "/>";
  }

  function tokenMarkup(animal, player) {
    var id = "tok" + (++clipCounter);
    var d = DISC[player];
    var ring = player === 0
      ? discShape(0, 'fill="none" stroke="' + d.ring + '" stroke-width="6"') +
        '<circle cx="50" cy="50" r="39.5" fill="none" stroke="' + d.ring + '" stroke-width="2" opacity=".55"/>'
      : discShape(1, 'fill="none" stroke="' + d.ring + '" stroke-width="6"') +
        '<rect x="11.5" y="11.5" width="77" height="77" rx="25" fill="none" stroke="' + d.ring + '" stroke-width="2.6" stroke-dasharray="5 5" opacity=".8"/>';
    return '<defs><clipPath id="' + id + '">' + discShape(player) + "</clipPath></defs>" +
      discShape(player, 'fill="' + d.soft + '"') +
      '<g clip-path="url(#' + id + ')">' +
        '<g transform="translate(50 52) scale(.86) translate(-50 -50)">' + ANIMALS[animal].art + "</g>" +
      "</g>" + ring +
      '<circle cx="82" cy="82" r="13" fill="' + d.ring + '" stroke="#fdf8ee" stroke-width="3"/>' +
      '<text x="82" y="87.5" text-anchor="middle" font-size="16" font-weight="700" fill="#fdf8ee" font-family="ui-monospace,Menlo,monospace">' + (player + 1) + "</text>";
  }
  function tokenSVG(animal, player) {
    return '<svg viewBox="0 0 100 100" role="img" aria-hidden="true">' + tokenMarkup(animal, player) + "</svg>";
  }

  var ICONS = {
    again: '<svg viewBox="0 0 48 48"><path d="M38 24 a14 14 0 1 1 -4.2 -9.8" fill="none" stroke="#2e6b45" stroke-width="5" stroke-linecap="round"/><path d="M35 5 v11 H24" fill="none" stroke="#2e6b45" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="24" cy="24" r="4" fill="#2e6b45"/></svg>',
    miss: '<svg viewBox="0 0 48 48"><path d="M32 6 a18 18 0 1 0 10 27 A20 20 0 0 1 32 6Z" fill="#4a4d8a"/><path d="M34 8 h9 l-9 9 h9" fill="none" stroke="#4a4d8a" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    swap: '<svg viewBox="0 0 48 48"><path d="M8 17 h26 M27 9 l8 8 -8 8" fill="none" stroke="#a44d1c" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M40 33 H14 M21 25 l-8 8 8 8" fill="none" stroke="#14665c" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    star: '<svg viewBox="0 0 48 48"><path d="M24 3 l6.4 13.4 14.6 1.8 -10.8 10 2.9 14.4 L24 35.4 10.9 42.6 13.8 28.2 3 18.2 17.6 16.4Z" fill="currentColor"/></svg>'
  };

  /* ======================================================================
     Scenery. Painted silhouettes behind translucent tiles, so each board
     feels like a place rather than a recolour. All of it is generated,
     which keeps ten boards from meaning ten image files.
     ====================================================================== */

  function ridge(y, amp, color, opacity, seed) {
    var rnd = C.seededRandom(seed), d = "M0 1000 L0 " + y, x = 0;
    while (x < 1000) {
      var w = 90 + rnd() * 150;
      d += " Q" + (x + w / 2) + " " + (y - amp * (0.4 + rnd())) + " " + Math.min(1000, x + w) + " " + (y - amp * rnd() * 0.35);
      x += w;
    }
    return '<path d="' + d + ' L1000 1000Z" fill="' + color + '" opacity="' + opacity + '"/>';
  }
  function tree(x, y, s, color, opacity) {
    return '<g fill="' + color + '" opacity="' + (opacity || 1) + '" transform="translate(' + x + " " + y + ") scale(" + s + ')">' +
      '<rect x="-4" y="-46" width="8" height="48" rx="3"/>' +
      '<circle cx="0" cy="-78" r="38"/><circle cx="-30" cy="-56" r="27"/><circle cx="30" cy="-58" r="29"/><circle cx="4" cy="-104" r="26"/></g>';
  }
  function palm(x, y, s, color, flip) {
    var fronds = "";
    [-70, -38, -8, 24, 56].forEach(function (a) {
      fronds += '<path d="M0 -120 Q' + (a * 0.9) + " " + (-158 + Math.abs(a) * 0.22) + " " + (a * 1.5) + " " + (-112 + Math.abs(a) * 0.5) + '" fill="none" stroke="' + color + '" stroke-width="7" stroke-linecap="round"/>';
    });
    return '<g transform="translate(' + x + " " + y + ") scale(" + (flip ? -s : s) + " " + s + ')">' +
      '<path d="M0 0 Q14 -62 2 -120" fill="none" stroke="' + color + '" stroke-width="10" stroke-linecap="round"/>' + fronds +
      '<circle cx="-7" cy="-114" r="7" fill="' + color + '"/><circle cx="9" cy="-110" r="7" fill="' + color + '"/></g>';
  }
  function clouds(color, opacity, seed, count) {
    var rnd = C.seededRandom(seed), out = "";
    for (var i = 0; i < (count || 5); i++) {
      var x = 60 + rnd() * 880, y = 50 + rnd() * 190, s = 0.7 + rnd() * 0.9;
      out += '<g fill="' + color + '" opacity="' + opacity + '" transform="translate(' + x + " " + y + ") scale(" + s + ')">' +
        '<ellipse cx="0" cy="0" rx="72" ry="24"/><ellipse cx="-38" cy="8" rx="48" ry="18"/><ellipse cx="42" cy="6" rx="52" ry="20"/></g>';
    }
    return out;
  }
  function birds(color, seed, count) {
    var rnd = C.seededRandom(seed), out = "";
    for (var i = 0; i < (count || 6); i++) {
      var x = 80 + rnd() * 840, y = 60 + rnd() * 220, s = 0.7 + rnd() * 0.8;
      out += '<path d="M-16 0 Q-7 -9 0 0 Q7 -9 16 0" fill="none" stroke="' + color + '" stroke-width="3.4" stroke-linecap="round" opacity=".65" transform="translate(' + x + " " + y + ") scale(" + s + ')"/>';
    }
    return out;
  }
  function sunDisc(x, y, r, color, halo) {
    return '<circle cx="' + x + '" cy="' + y + '" r="' + (r * 1.9) + '" fill="' + (halo || color) + '" opacity=".28"/>' +
      '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + color + '" opacity=".92"/>';
  }
  function stars(seed, count, maxY) {
    var rnd = C.seededRandom(seed), out = "";
    for (var i = 0; i < count; i++) {
      out += '<circle cx="' + (rnd() * 1000) + '" cy="' + (rnd() * (maxY || 640)) + '" r="' + (1.4 + rnd() * 2.6) + '" fill="#fdf3dc" opacity="' + (0.35 + rnd() * 0.65) + '"/>';
    }
    return out;
  }

  var SCENERY = {
    forest: function (th) {
      var out = sunDisc(820, 130, 52, "#f7e3bd") + ridge(430, 130, th.far, .5, 11) + ridge(620, 110, th.far, .72, 12);
      out += '<g fill="#fdf8ee" opacity=".34"><ellipse cx="300" cy="470" rx="420" ry="34"/><ellipse cx="720" cy="640" rx="460" ry="30"/></g>';
      [70, 210, 800, 930].forEach(function (x, i) { out += tree(x, 700 + (i % 2) * 60, 1.7, th.far, .8); });
      out += ridge(850, 60, th.near, .95, 13);
      [40, 160, 300, 700, 850, 970].forEach(function (x, i) { out += tree(x, 1030, 2.1 + (i % 3) * 0.35, th.near, 1); });
      return out + birds(th.near, 14, 5);
    },
    city: function (th) {
      var out = sunDisc(140, 140, 58, "#f8c46b", "#f0a35c") + clouds("#fdf0da", .8, 21, 4);
      var rnd = C.seededRandom(22), x = -10;
      while (x < 1010) {
        var w = 46 + rnd() * 70, h = 200 + rnd() * 260;
        out += '<rect x="' + x + '" y="' + (860 - h) + '" width="' + w + '" height="' + h + '" fill="' + th.far + '" opacity=".62"/>';
        x += w + 8;
      }
      /* The Lotus Tower, because a Colombo skyline without it is just buildings. */
      out += '<g fill="' + th.near + '"><path d="M742 880 L758 430 h14 L788 880Z"/>' +
        '<path d="M765 250 q46 62 30 128 q-8 34 -30 44 q-22 -10 -30 -44 q-16 -66 30 -128Z"/>' +
        '<rect x="761" y="196" width="8" height="66" rx="4"/></g>';
      out += '<circle cx="765" cy="330" r="17" fill="#e8a7c4" opacity=".9"/>';
      x = -20; rnd = C.seededRandom(23);
      while (x < 1020) {
        var w2 = 60 + rnd() * 90, h2 = 120 + rnd() * 220;
        if (x < 690 || x > 820) {
          out += '<rect x="' + x + '" y="' + (1000 - h2) + '" width="' + w2 + '" height="' + h2 + '" fill="' + th.near + '"/>';
          for (var wy = 1000 - h2 + 24; wy < 970; wy += 34) {
            for (var wx = x + 12; wx < x + w2 - 14; wx += 26) {
              if (rnd() > 0.45) out += '<rect x="' + wx + '" y="' + wy + '" width="11" height="15" rx="2" fill="#f8d9a0" opacity=".85"/>';
            }
          }
        }
        x += w2 + 10;
      }
      return out + birds(th.near, 24, 7);
    },
    fort: function (th) {
      var out = sunDisc(850, 150, 56, "#f8c46b") + clouds("#fdf0da", .85, 31, 4);
      out += '<path d="M0 700 Q160 668 330 700 T660 700 T1000 700 L1000 1000 L0 1000Z" fill="#2a7a8a" opacity=".78"/>';
      for (var i = 0; i < 26; i++) {
        var x = (i * 173) % 980 + 10, y = 740 + ((i * 67) % 220);
        out += '<path d="M' + x + " " + y + ' q22 -10 44 0" fill="none" stroke="#fdf3dc" stroke-width="4" stroke-linecap="round" opacity=".5"/>';
      }
      /* Rampart and lighthouse. */
      out += '<g fill="' + th.near + '"><path d="M0 1000 L0 830 L620 790 L700 830 L700 1000Z"/>';
      for (var bx = 6; bx < 610; bx += 62) out += '<rect x="' + bx + '" y="' + (806 - bx * 0.06) + '" width="34" height="30" rx="4"/>';
      out += '</g>';
      out += '<g><path d="M128 830 L142 470 h52 L208 830Z" fill="#fdf6e8"/>' +
        '<path d="M136 660 h64 l6 66 h-76Z" fill="#c2543a"/><path d="M141 520 h54 l4 58 h-62Z" fill="#c2543a"/>' +
        '<rect x="136" y="430" width="64" height="44" rx="8" fill="' + th.near + '"/>' +
        '<circle cx="168" cy="452" r="15" fill="#ffe9a8"/>' +
        '<path d="M128 434 q40 -46 80 0Z" fill="' + th.near + '"/>' +
        '<path d="M184 442 L560 350 L560 520 L184 468Z" fill="#ffe9a8" opacity=".26"/></g>';
      out += palm(760, 1010, 1.5, "#33513a") + palm(900, 1020, 1.2, "#33513a", true);
      return out + birds(th.near, 32, 6);
    },
    hills: function (th) {
      var out = sunDisc(150, 130, 54, "#f8d98a") + clouds("#fdf8ee", .8, 41, 4);
      out += ridge(400, 150, th.far, .48, 42) + ridge(560, 120, th.far, .7, 43) + ridge(720, 90, "#5a7f52", .92, 44);
      /* Tea terraces: contour lines following the slope. */
      for (var i = 0; i < 9; i++) {
        var y = 740 + i * 32;
        out += '<path d="M-20 ' + y + " Q240 " + (y - 46) + " 500 " + (y - 8) + " T1020 " + (y - 30) + '" fill="none" stroke="#33513a" stroke-width="9" opacity=".5"/>';
      }
      out += ridge(930, 40, th.near, 1, 45);
      /* The hill-country train, on its viaduct, taking its time. */
      out += '<g stroke="' + th.near + '" stroke-width="7" opacity=".9"><path d="M60 640 H470" fill="none"/>';
      [110, 190, 270, 350, 430].forEach(function (x) {
        out += '<path d="M' + (x - 32) + ' 760 a32 60 0 0 1 64 0" fill="none"/>';
      });
      out += '</g><g fill="#2c3a30"><rect x="120" y="596" width="86" height="38" rx="7"/><rect x="214" y="602" width="74" height="32" rx="7"/><rect x="296" y="602" width="74" height="32" rx="7"/>';
      [140, 176, 232, 268, 314, 350].forEach(function (x) { out += '<circle cx="' + x + '" cy="640" r="9"/>'; });
      out += '<rect x="128" y="578" width="18" height="20" rx="4"/></g>';
      out += '<g fill="#fdf8ee" opacity=".75"><circle cx="132" cy="556" r="13"/><circle cx="112" cy="532" r="17"/><circle cx="86" cy="504" r="21"/></g>';
      return out + birds(th.near, 46, 4);
    },
    sea: function (th) {
      var out = "";
      for (var i = 0; i < 7; i++) {
        var x = 60 + i * 150;
        out += '<path d="M' + x + ' 0 L' + (x + 90) + " 0 L" + (x + 210) + " 760 L" + (x + 60) + ' 760Z" fill="#fdf3dc" opacity=".13"/>';
      }
      var rnd = C.seededRandom(51);
      for (i = 0; i < 70; i++) {
        out += '<circle cx="' + (rnd() * 1000) + '" cy="' + (rnd() * 900) + '" r="' + (2 + rnd() * 6) + '" fill="none" stroke="#fdf8ee" stroke-width="2" opacity="' + (0.25 + rnd() * 0.5) + '"/>';
      }
      function fish(x, y, s, color, flip) {
        return '<g transform="translate(' + x + " " + y + ") scale(" + (flip ? -s : s) + " " + s + ')" fill="' + color + '" opacity=".88">' +
          '<path d="M-42 0 Q-8 -26 34 -6 Q48 0 34 6 Q-8 26 -42 0Z"/><path d="M-38 0 L-66 -20 L-62 0 L-66 20Z"/>' +
          '<circle cx="26" cy="-4" r="4.4" fill="#14333d"/></g>';
      }
      out += fish(200, 220, 1.1, "#e88a4a") + fish(320, 300, .8, "#e3ac3e") + fish(760, 180, 1, "#c96a8a", true) +
        fish(860, 340, .75, "#7ac7c0", true) + fish(520, 140, .65, "#e88a4a") + fish(140, 470, .7, "#7ac7c0");
      /* A turtle, unbothered. */
      out += '<g transform="translate(690 520)" opacity=".92"><ellipse cx="0" cy="0" rx="86" ry="58" fill="#2e6b5a"/>' +
        '<ellipse cx="0" cy="-4" rx="66" ry="42" fill="#3f8570"/>' +
        '<circle cx="104" cy="-8" r="24" fill="#3f8570"/><circle cx="112" cy="-14" r="4.6" fill="#14333d"/>' +
        '<path d="M-50 44 q-34 34 -8 46 q28 6 40 -30Z" fill="#2e6b5a"/><path d="M46 46 q26 40 52 30 q12 -20 -22 -44Z" fill="#2e6b5a"/></g>';
      out += '<path d="M0 920 Q260 870 520 912 T1000 900 L1000 1000 L0 1000Z" fill="#d9c48f"/>';
      function coral(x, s, color) {
        return '<g transform="translate(' + x + ' 1000) scale(' + s + ')" stroke="' + color + '" stroke-width="13" stroke-linecap="round" fill="none">' +
          '<path d="M0 0 V-70 M0 -38 Q-34 -52 -40 -92 M0 -52 Q30 -66 34 -104 M-40 -92 q-14 -6 -16 -24 M34 -104 q16 -4 20 -22 M0 -70 q-4 -26 8 -40"/></g>';
      }
      out += coral(90, 1.2, "#d96a6a") + coral(240, .85, "#e88a4a") + coral(830, 1.3, "#c96a8a") + coral(950, .9, "#e3ac3e") + coral(560, .7, "#d96a6a");
      for (i = 0; i < 12; i++) {
        var sx = 40 + i * 86;
        out += '<path d="M' + sx + ' 1000 q-12 -70 8 -120 q16 52 6 120Z" fill="#2e7d6b" opacity=".85"/>';
      }
      return out;
    },
    savanna: function (th) {
      var out = sunDisc(790, 160, 66, "#f0a83e", "#e07a2c") + ridge(560, 70, th.far, .55, 61);
      out += '<path d="M0 760 Q300 716 620 756 T1000 740 L1000 1000 L0 1000Z" fill="#c98f4a"/>';
      out += '<ellipse cx="720" cy="900" rx="220" ry="42" fill="#5a8a96" opacity=".8"/><ellipse cx="720" cy="892" rx="180" ry="30" fill="#7aabb4" opacity=".8"/>';
      function dryTree(x, y, s) {
        return '<g transform="translate(' + x + " " + y + ") scale(" + s + ')" stroke="' + th.near + '" stroke-linecap="round" fill="none">' +
          '<path d="M0 0 Q6 -70 0 -130" stroke-width="13"/>' +
          '<path d="M0 -110 Q-60 -140 -96 -128 M0 -124 Q54 -156 98 -140 M0 -130 Q-10 -172 -44 -188 M0 -130 Q22 -170 58 -180" stroke-width="8"/></g>' +
          '<g fill="#6b7a3a" opacity=".92"><ellipse cx="' + (x - 60 * s) + '" cy="' + (y - 175 * s) + '" rx="' + (86 * s) + '" ry="' + (26 * s) + '"/>' +
          '<ellipse cx="' + (x + 66 * s) + '" cy="' + (y - 188 * s) + '" rx="' + (80 * s) + '" ry="' + (24 * s) + '"/></g>';
      }
      out += dryTree(170, 900, 1.25) + dryTree(900, 830, .9) + dryTree(520, 800, .65);
      /* An elephant at the watering hole. */
      out += '<g transform="translate(660 852) scale(1.15)" fill="#5a4632">' +
        '<ellipse cx="0" cy="-58" rx="76" ry="50"/><circle cx="78" cy="-76" r="36"/>' +
        '<ellipse cx="58" cy="-72" rx="30" ry="38" fill="#4a3828"/>' +
        '<path d="M108 -66 q16 46 2 78 q-6 12 -18 8 q10 -40 2 -78Z"/>' +
        '<rect x="-64" y="-34" width="22" height="58" rx="9"/><rect x="-24" y="-30" width="22" height="54" rx="9"/>' +
        '<rect x="26" y="-30" width="22" height="54" rx="9"/><rect x="58" y="-36" width="22" height="60" rx="9"/>' +
        '<path d="M-76 -86 q-14 40 -4 72" stroke="#5a4632" stroke-width="8" fill="none" stroke-linecap="round"/></g>';
      var rnd = C.seededRandom(62);
      for (var i = 0; i < 46; i++) {
        var x = rnd() * 1000, y = 790 + rnd() * 200;
        out += '<path d="M' + x + " " + y + " q4 -26 -4 -40 M" + (x + 10) + " " + y + " q10 -22 20 -30 M" + (x - 8) + " " + y + ' q-12 -20 -22 -26" stroke="#8a6b2e" stroke-width="4" fill="none" stroke-linecap="round" opacity=".7"/>';
      }
      return out + birds(th.near, 63, 5);
    },
    sigiriya: function (th) {
      var out = sunDisc(140, 140, 56, "#f8c46b") + clouds("#fdf0da", .8, 71, 4);
      out += ridge(660, 80, th.far, .5, 72);
      /* The rock: sheer sides, flat top, gardens still up there. */
      out += '<path d="M330 1000 L372 520 Q380 400 420 340 L448 300 L600 292 L648 330 Q692 400 700 540 L726 1000Z" fill="#a86b42"/>';
      out += '<path d="M520 296 L600 292 L648 330 Q692 400 700 540 L726 1000 L560 1000 Q540 640 520 296Z" fill="#8a5533" opacity=".85"/>';
      var rnd = C.seededRandom(73);
      for (var i = 0; i < 30; i++) {
        var x = 390 + rnd() * 290, y = 380 + rnd() * 560;
        out += '<path d="M' + x + " " + y + " q" + (rnd() * 40 - 20) + " 60 " + (rnd() * 30 - 15) + ' 130" stroke="#7a4a2c" stroke-width="5" fill="none" opacity=".45" stroke-linecap="round"/>';
      }
      out += '<path d="M436 304 L612 296 L624 268 L450 274Z" fill="#5f7a45"/>';
      [470, 530, 590].forEach(function (x) { out += tree(x, 282, .62, "#40603c", 1); });
      out += '<rect x="500" y="246" width="52" height="26" rx="4" fill="#8a5533"/>';
      /* The mirror wall and the stair, zig-zagging up the face. */
      out += '<path d="M420 880 L520 800 L436 720 L540 636 L462 556 L556 478 L500 410" fill="none" stroke="#f2d5a8" stroke-width="9" stroke-linejoin="round" opacity=".9"/>';
      out += ridge(920, 46, "#4a5f38", 1, 74);
      [60, 180, 820, 950].forEach(function (x, i) { out += tree(x, 1020, 1.9 + (i % 2) * 0.4, "#3a4f30", 1); });
      return out + birds("#5a3a22", 75, 6);
    },
    monsoon: function (th) {
      var out = ridge(640, 120, th.far, .6, 81) + ridge(800, 80, th.near, .9, 82);
      [80, 240, 760, 920].forEach(function (x, i) { out += tree(x, 1020, 1.8 + (i % 2) * 0.4, th.near, 1); });
      out += clouds("#5a6b74", .95, 83, 7) + clouds("#42525e", .95, 84, 5);
      var rnd = C.seededRandom(85);
      for (var i = 0; i < 130; i++) {
        var x = rnd() * 1060 - 30, y = 120 + rnd() * 860, len = 26 + rnd() * 40;
        out += '<path d="M' + x + " " + y + " l" + (-len * 0.36) + " " + len + '" stroke="#dfe9ec" stroke-width="3.4" stroke-linecap="round" opacity="' + (0.3 + rnd() * 0.55) + '"/>';
      }
      out += '<path d="M700 190 L636 330 h44 L620 470 L726 300 h-50 L742 190Z" fill="#ffe9a8" opacity=".92"/>';
      out += '<g fill="#dfe9ec" opacity=".5"><ellipse cx="260" cy="950" rx="190" ry="20"/><ellipse cx="780" cy="975" rx="230" ry="18"/></g>';
      return out;
    },
    peak: function (th) {
      var out = stars(91, 46, 330) + sunDisc(500, 300, 62, "#f8c46b", "#e88a5c");
      out += ridge(620, 110, th.far, .55, 92);
      /* Sri Pada, with the pilgrim path lit all the way up. */
      out += '<path d="M60 1000 L400 400 Q460 300 500 292 Q545 300 606 400 L950 1000Z" fill="#4a3d5e"/>';
      out += '<path d="M500 292 Q545 300 606 400 L950 1000 L560 1000 Q530 620 500 292Z" fill="#3a2f4c"/>';
      var d = "M180 990", pts = [];
      for (var i = 0; i <= 10; i++) {
        var y = 990 - i * 66, x = 500 + (i % 2 ? -1 : 1) * (300 - i * 27) * 0.72;
        pts.push([x, y]); d += " L" + x + " " + y;
      }
      out += '<path d="' + d + ' L500 320" fill="none" stroke="#f2d5a8" stroke-width="6" opacity=".55" stroke-linejoin="round"/>';
      pts.forEach(function (p) {
        out += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="9" fill="#ffe9a8" opacity=".35"/><circle cx="' + p[0] + '" cy="' + p[1] + '" r="4" fill="#fff3d0"/>';
      });
      /* The bell and the little shrine at the top. */
      out += '<g fill="#2c2338"><rect x="462" y="252" width="76" height="44" rx="5"/><path d="M452 256 L500 214 L548 256Z"/>' +
        '<rect x="495" y="180" width="10" height="40" rx="4"/></g><circle cx="500" cy="172" r="11" fill="#e3ac3e"/>';
      out += '<g fill="#2c2338" opacity=".92">' + ridge(960, 34, "#2c2338", 1, 93) + "</g>";
      return out + birds("#3a2f4c", 94, 4);
    },
    nightclimb: function (th) {
      var out = stars(101, 190, 760);
      out += '<circle cx="824" cy="150" r="64" fill="#f6ead0"/><circle cx="796" cy="132" r="56" fill="#39406e"/>';
      out += '<path d="M120 240 L300 170" stroke="#fdf3dc" stroke-width="4" stroke-linecap="round" opacity=".8"/><circle cx="306" cy="168" r="6" fill="#fdf3dc"/>';
      out += ridge(600, 130, th.far, .7, 102);
      out += '<path d="M0 1000 L330 470 Q420 340 500 330 Q590 340 680 480 L1000 1000Z" fill="' + th.near + '"/>';
      var pts = [], d = "M140 1000";
      for (var i = 0; i <= 11; i++) {
        var y = 990 - i * 58, x = 500 + (i % 2 ? 1 : -1) * (330 - i * 28) * 0.7;
        pts.push([x, y]); d += " L" + x + " " + y;
      }
      out += '<path d="' + d + ' L500 356" fill="none" stroke="#e3ac3e" stroke-width="5" opacity=".5" stroke-linejoin="round"/>';
      pts.forEach(function (p) {
        out += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="11" fill="#e3ac3e" opacity=".3"/><circle cx="' + p[0] + '" cy="' + p[1] + '" r="4.4" fill="#ffe9a8"/>';
      });
      out += '<g fill="#12162e"><rect x="464" y="292" width="72" height="42" rx="5"/><path d="M454 296 L500 256 L546 296Z"/></g>';
      out += '<circle cx="500" cy="310" r="9" fill="#ffe9a8"/>';
      [50, 150, 880, 970].forEach(function (x) { out += tree(x, 1030, 1.7, "#12162e", 1); });
      return out;
    }
  };

  function scenerySVG(theme) {
    return '<svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      SCENERY[theme.scenery](theme) + "</svg>";
  }

  /* ======================================================================
     Snakes and ladders, drawn properly.

     A snake is built from its spine: a curve from head to tail, sampled
     with getPointAtLength so the body can taper, the pattern can follow
     the bends and — most importantly — a swallowed token can travel the
     exact same path later. The head is a little side-profile cartoon
     with a hinged jaw, because that's the view that can actually open
     its mouth and eat somebody.
     ====================================================================== */

  var artCounter = 0;

  /* opts (hero only): H/T explicit points instead of squares, bends/amp
     to size the undulation, bounds [x0,y0,x1,y1] replacing the board's
     34..966 clamp, and phase to travel the bends along the body. The
     phase term is weighted by the same sin(pi t) envelope as the offset,
     so it vanishes at both ends — the head and tail never move and the
     direction the body leaves the head never changes, which is what
     keeps a slithering snake attached to its own head. Without opts
     this is exactly the curve the game draws. */
  function spineCurve(head, tail, seed, opts) {
    opts = opts || {};
    var rnd = C.seededRandom(seed);
    var H = opts.H || squareCenter(head), T = opts.T || squareCenter(tail);
    var dx = T.x - H.x, dy = T.y - H.y;
    var dist = Math.hypot(dx, dy) || 1;
    var px = -dy / dist, py = dx / dist;
    var bends = opts.bends || clamp(Math.round(dist / 215), 1, 4);
    var sign = rnd() > 0.5 ? 1 : -1;
    var amp = opts.amp !== undefined ? opts.amp : clamp(dist * 0.21, 42, 112) * sign;
    var b = opts.bounds || [34, 34, 966, 966];
    var wobble = 0.82 + rnd() * 0.36;
    var pts = [];
    for (var i = 0; i <= 72; i++) {
      var t = i / 72;
      /* The sin(pi t) envelope means the body leaves the head heading
         straight for the tail and settles into the tail the same way,
         so neither end kinks. */
      var off = amp * Math.sin(Math.PI * t) * Math.sin(bends * Math.PI * t * wobble + (wobble - 1) - (opts.phase || 0) * Math.sin(Math.PI * t));
      pts.push({
        x: clamp(lerp(H.x, T.x, t) + px * off, b[0], b[2]),
        y: clamp(lerp(H.y, T.y, t) + py * off, b[1], b[3])
      });
    }
    return {
      H: H, T: T, dist: dist,
      d: "M" + pts.map(function (p) { return p.x.toFixed(1) + " " + p.y.toFixed(1); }).join(" L")
    };
  }

  function bodyProfile(t) {
    if (t < 0.16) { var x = t / 0.16; return 0.6 + 0.4 * (x * x * (3 - 2 * x)); }
    if (t < 0.48) return 1;
    return 1 - 0.95 * Math.pow((t - 0.48) / 0.52, 1.55);
  }

  function sampleSpine(pathEl, count) {
    var len = pathEl.getTotalLength(), out = [];
    for (var i = 0; i <= count; i++) {
      var t = i / count;
      var p = pathEl.getPointAtLength(len * t);
      var q = pathEl.getPointAtLength(len * clamp(t + 0.004, 0, 1));
      var r = pathEl.getPointAtLength(len * clamp(t - 0.004, 0, 1));
      var dx = q.x - r.x, dy = q.y - r.y, m = Math.hypot(dx, dy) || 1;
      out.push({ x: p.x, y: p.y, t: t, tx: dx / m, ty: dy / m, nx: -dy / m, ny: dx / m });
    }
    return { points: out, length: len };
  }

  function buildSnake(head, tail, base, index, parent, opts) {
    opts = opts || {};
    var id = "snake" + (++artCounter);
    var seed = opts.seed !== undefined ? opts.seed : head * 131 + tail * 17 + 7;
    var curve = spineCurve(head, tail, seed, opts);
    var maxW = opts.maxW || clamp(30 + curve.dist / 22, 36, 58);
    var dark = shade(base, -0.42), mid = shade(base, -0.18), light = shade(base, 0.34);
    var g = el("g", { "class": "snake", "data-head": head }, parent);

    var spine = el("path", { d: curve.d, fill: "none", stroke: "none" }, g);
    var sampled = sampleSpine(spine, 90);
    var pts = sampled.points;

    /* The tapered body, as one filled outline. */
    var left = [], right = [];
    pts.forEach(function (p) {
      var w = maxW * bodyProfile(p.t) / 2;
      left.push((p.x + p.nx * w).toFixed(1) + " " + (p.y + p.ny * w).toFixed(1));
      right.unshift((p.x - p.nx * w).toFixed(1) + " " + (p.y - p.ny * w).toFixed(1));
    });
    var tailTip = pts[pts.length - 1];
    var bodyD = "M" + left.join(" L") +
      " Q" + (tailTip.x + tailTip.tx * 26) + " " + (tailTip.y + tailTip.ty * 26) + " " + right[0] +
      " L" + right.slice(1).join(" L") + "Z";

    var defs = el("defs", null, g);
    var clip = el("clipPath", { id: id + "clip" }, defs);
    el("path", { d: bodyD }, clip);

    el("path", { d: bodyD, fill: "rgba(46,28,10,.22)", transform: "translate(5 9)" }, g);
    el("path", { d: bodyD, fill: base }, g);

    var inside = el("g", { "clip-path": "url(#" + id + "clip)" }, g);
    /* A soft lit belly of light down the middle, so the body reads round. */
    el("path", { d: curve.d, fill: "none", stroke: light, "stroke-width": maxW * 0.62, "stroke-linecap": "round", opacity: .5 }, inside);
    el("path", { d: curve.d, fill: "none", stroke: shade(base, 0.55), "stroke-width": maxW * 0.26, "stroke-linecap": "round", opacity: .45 }, inside);

    var pattern = ["bands", "spots", "diamonds", "stripe"][index % 4];
    if (pattern === "bands") {
      el("path", { d: curve.d, fill: "none", stroke: dark, "stroke-width": maxW * 1.5, "stroke-dasharray": "24 62", "stroke-dashoffset": -40, opacity: .88 }, inside);
      el("path", { d: curve.d, fill: "none", stroke: "#fdf3dc", "stroke-width": maxW * 1.5, "stroke-dasharray": "5 81", "stroke-dashoffset": -70, opacity: .8 }, inside);
    } else if (pattern === "stripe") {
      el("path", { d: curve.d, fill: "none", stroke: dark, "stroke-width": maxW * 0.36, "stroke-linecap": "round", opacity: .9 }, inside);
      el("path", { d: curve.d, fill: "none", stroke: "#fdf3dc", "stroke-width": 6, "stroke-dasharray": "2 26", "stroke-linecap": "round", opacity: .95 }, inside);
    } else {
      var step = pattern === "spots" ? 82 : 96;
      for (var s = 70; s < sampled.length - 40; s += step) {
        var p = pts[Math.round(s / sampled.length * 90)];
        if (!p) continue;
        var r = maxW * bodyProfile(p.t) * 0.3;
        if (r < 5) continue;
        if (pattern === "spots") {
          [[0, 1], [-0.62, .55], [0.62, .55]].forEach(function (o, k) {
            if (k && (s / step) % 2) return;
            el("circle", { cx: p.x + p.nx * maxW * o[0] * 0.5, cy: p.y + p.ny * maxW * o[0] * 0.5, r: r * o[1], fill: dark, opacity: .9 }, inside);
          });
          el("circle", { cx: p.x, cy: p.y, r: r * 0.42, fill: light, opacity: .9 }, inside);
        } else {
          var ang = Math.atan2(p.ty, p.tx) * 180 / Math.PI;
          el("path", {
            d: "M" + (r * 1.5) + " 0 L0 " + r + " L" + (-r * 1.5) + " 0 L0 " + (-r) + "Z",
            fill: dark, opacity: .92, transform: "translate(" + p.x + " " + p.y + ") rotate(" + ang + ")"
          }, inside);
          el("circle", { cx: p.x, cy: p.y, r: r * 0.3, fill: "#fdf3dc", opacity: .95 }, inside);
        }
      }
    }
    el("path", { d: bodyD, fill: "none", stroke: shade(base, -0.52), "stroke-width": 3.6, "stroke-linejoin": "round" }, g);

    /* The bulge: thick round-capped dashes of the very same spine, so a
       swallowed token widens the snake rather than riding on top of it.
       Hidden until somebody gets eaten. */
    var bulge = el("g", { "class": "bulge", opacity: 0 }, g);
    var bulgeLayers = [
      el("path", { d: curve.d, fill: "none", stroke: shade(base, -0.52), "stroke-linecap": "round", pathLength: 1000 }, bulge),
      el("path", { d: curve.d, fill: "none", stroke: base, "stroke-linecap": "round", pathLength: 1000 }, bulge),
      el("path", { d: curve.d, fill: "none", stroke: light, "stroke-linecap": "round", pathLength: 1000, opacity: .55 }, bulge),
      el("path", { d: curve.d, fill: "none", stroke: dark, "stroke-linecap": "round", pathLength: 1000, opacity: .5 }, bulge)
    ];

    /* ---- the head ---- */
    var headAngle = Math.atan2(-pts[0].ty, -pts[0].tx) * 180 / Math.PI;
    var headScale = opts.headScale || clamp(0.76 + maxW / 165, 0.94, 1.16);
    var headG = el("g", {
      "class": "snake-head",
      transform: "translate(" + curve.H.x + " " + curve.H.y + ") rotate(" + headAngle + ") scale(" + headScale + ")"
    }, g);
    el("ellipse", { cx: 2, cy: 30, rx: 52, ry: 13, fill: "rgba(46,28,10,.25)" }, headG);
    var inner = el("g", { "class": "head-inner" }, headG);

    var mouth = el("ellipse", { cx: 16, cy: 12, rx: 37, ry: 3, fill: "#5e1420" }, inner);
    var throat = el("ellipse", { cx: 2, cy: 12, rx: 20, ry: 2, fill: "#330a12" }, inner);

    var tongue = el("g", { "class": "tongue" }, inner);
    el("path", {
      d: "M38 13 H74 M74 13 L90 4 M74 13 L90 22", fill: "none",
      stroke: "#c23b4a", "stroke-width": 5.5, "stroke-linecap": "round", "stroke-linejoin": "round"
    }, tongue);

    var jaw = el("g", { "class": "jaw" }, inner);
    el("path", {
      d: "M-22 10 L42 10 Q53 11 49 18 Q40 31 10 33 Q-18 34 -26 24 Q-29 16 -22 10Z",
      fill: shade(base, 0.38), stroke: shade(base, -0.4), "stroke-width": 3, "stroke-linejoin": "round"
    }, jaw);
    el("path", { d: "M-6 34 Q14 38 34 30", fill: "none", stroke: shade(base, 0.2), "stroke-width": 4, "stroke-linecap": "round" }, jaw);
    /* Little lower teeth, revealed with the fangs. */
    var lowerTeeth = el("g", { opacity: 0, fill: "#fdf6e8" }, jaw);
    [8, 24, 38].forEach(function (x) { el("path", { d: "M" + x + " 11 l4.5 -9 4.5 9Z" }, lowerTeeth); });

    var cranium = el("g", { "class": "cranium" }, inner);
    el("path", {
      d: "M-46 14 Q-52 -14 -28 -30 Q2 -47 30 -34 Q54 -24 56 -4 Q57 7 46 10 L-12 12 Q-36 12 -46 14Z",
      fill: base, stroke: shade(base, -0.45), "stroke-width": 3.4, "stroke-linejoin": "round"
    }, cranium);
    el("path", {
      d: "M-40 6 Q-44 -12 -24 -25 Q2 -39 26 -29 Q44 -21 48 -8 Q30 -18 -2 -16 Q-28 -14 -40 6Z",
      fill: light, opacity: .55
    }, cranium);
    /* Forehead marking, so heads aren't blank. */
    el("path", { d: "M-16 -34 L2 -26 L-14 -16 L-28 -25Z", fill: dark, opacity: .85 }, cranium);
    el("circle", { cx: 46, cy: -4, r: 2.8, fill: shade(base, -0.5) }, cranium);
    el("circle", { cx: 38, cy: 1, r: 2.2, fill: shade(base, -0.5) }, cranium);
    /* Cheek blush of pattern colour. */
    el("ellipse", { cx: -22, cy: 2, rx: 12, ry: 7, fill: dark, opacity: .38 }, cranium);

    var fangs = el("g", { opacity: 0, fill: "#fdf6e8", stroke: "rgba(120,90,50,.5)", "stroke-width": 1.4 }, cranium);
    el("path", { d: "M34 10 q3 16 9 24 q5 -12 2 -24Z" }, fangs);
    el("path", { d: "M10 11 q2 12 7 18 q4 -9 2 -18Z" }, fangs);

    function eye(cx, cy, r, suffix) {
      var clipId = id + suffix;
      var cp = el("clipPath", { id: clipId }, defs);
      el("circle", { cx: cx, cy: cy, r: r }, cp);
      var eg = el("g", { "clip-path": "url(#" + clipId + ")" }, cranium);
      el("circle", { cx: cx, cy: cy, r: r, fill: "#fdf6e8" }, eg);
      var pupil = el("g", { "class": "pupil" }, eg);
      el("circle", { cx: cx + r * 0.14, cy: cy, r: r * 0.68, fill: "#d98a1f" }, pupil);
      el("ellipse", { cx: cx + r * 0.2, cy: cy, rx: r * 0.24, ry: r * 0.52, fill: "#221408" }, pupil);
      el("circle", { cx: cx + r * 0.42, cy: cy - r * 0.34, r: r * 0.2, fill: "#fff" }, pupil);
      el("circle", { cx: cx, cy: cy, r: r - 1.4, fill: "none", stroke: shade(base, -0.5), "stroke-width": 3 }, eg);
      var lid = el("g", { "class": "lid" }, eg);
      el("rect", { x: cx - r - 2, y: cy - r - 2, width: r * 2 + 4, height: r * 2 + 4, fill: shade(base, -0.08) }, lid);
      el("path", {
        d: "M" + (cx - r * 0.78) + " " + (cy + r * 0.1) + " Q" + cx + " " + (cy + r * 0.52) + " " + (cx + r * 0.78) + " " + (cy + r * 0.1),
        fill: "none", stroke: shade(base, -0.5), "stroke-width": 3.4, "stroke-linecap": "round"
      }, lid);
      el("path", {
        "class": "brow",
        d: "M" + (cx - r * 1.05) + " " + (cy - r * 0.92) + " Q" + cx + " " + (cy - r * 1.42) + " " + (cx + r * 1.1) + " " + (cy - r * 0.8),
        fill: "none", stroke: dark, "stroke-width": 5, "stroke-linecap": "round"
      }, cranium);
    }
    eye(6, -17, 14.5, "eyeA");
    eye(35, -21, 10, "eyeB");

    var zzz = el("g", { "class": "zzz", fill: shade(base, -0.35), "font-family": "Georgia,serif", "font-weight": "700" }, headG);
    [[-34, -48, 19], [-52, -68, 26]].forEach(function (z) {
      var txt = el("text", { x: z[0], y: z[1], "font-size": z[2] }, zzz);
      txt.textContent = "z";
    });

    var art = {
      head: head, tail: tail, group: g, spine: spine, length: sampled.length,
      H: curve.H, T: curve.T, maxW: maxW, base: base,
      headAngle: headAngle, headScale: headScale,
      mouthOpen: 0,
      setMouth: function (open) {
        art.mouthOpen = open;
        cranium.setAttribute("transform", "rotate(" + (-23 * open) + " -16 10)");
        jaw.setAttribute("transform", "rotate(" + (40 * open) + " -16 10)");
        mouth.setAttribute("ry", 3 + 27 * open);
        mouth.setAttribute("cy", 12 + 7 * open);
        mouth.setAttribute("rx", 37 + 5 * open);
        throat.setAttribute("ry", 2 + 17 * open);
        throat.setAttribute("cy", 12 + 7 * open);
        fangs.setAttribute("opacity", clamp(open * 1.6, 0, 1));
        lowerTeeth.setAttribute("opacity", clamp(open * 1.6, 0, 1));
        inner.setAttribute("transform", "translate(" + (-6 * open) + " " + (-10 * open) + ") scale(" + (1 + 0.2 * open) + ")");
      },
      /* Where the open mouth actually is, in board units. */
      mouthPoint: function () {
        var a = headAngle * Math.PI / 180;
        var lx = 22 * headScale * 1.2, ly = 8 * headScale;
        return { x: curve.H.x + lx * Math.cos(a) - ly * Math.sin(a), y: curve.H.y + lx * Math.sin(a) + ly * Math.cos(a) };
      },
      facing: function () {
        var a = headAngle * Math.PI / 180;
        return { x: Math.cos(a), y: Math.sin(a) };
      },
      setBulge: function (t, strength) {
        if (t === null) { bulge.setAttribute("opacity", 0); return; }
        bulge.setAttribute("opacity", 1);
        var lenN = 118 / sampled.length * 1000;   /* bulge length, normalised */
        var w = maxW * (strength === undefined ? 1 : strength);
        var widths = [w * 1.74, w * 1.63, w * 0.86, w * 1.63];
        var lens = [lenN, lenN, lenN * 0.72, lenN * 0.16];
        var offsets = [0, 0, 0, lenN * 0.3];
        bulgeLayers.forEach(function (layer, i) {
          layer.setAttribute("stroke-width", widths[i]);
          layer.setAttribute("stroke-dasharray", lens[i] + " 1000");
          layer.setAttribute("stroke-dashoffset", -(t * 1000 - lens[i] / 2 + offsets[i]));
        });
      },
      pointAt: function (t) {
        var p = spine.getPointAtLength(sampled.length * clamp(t, 0, 1));
        var q = spine.getPointAtLength(sampled.length * clamp(t + 0.01, 0, 1));
        var r = spine.getPointAtLength(sampled.length * clamp(t - 0.01, 0, 1));
        return { x: p.x, y: p.y, angle: Math.atan2(q.y - r.y, q.x - r.x) * 180 / Math.PI };
      },
      /* Hero slither: rebuild the spine at a new phase and move every
         path that was drawn from it — the tapered body, its shadow and
         clip, the belly light, the bands and the bulge layers all share
         one of two `d` strings, so they can be found by value. Spots and
         diamonds are placed circles/paths and don't travel, which is
         why the hero wears bands. Callers re-apply setBulge afterwards,
         because the spine length changes a little as it undulates. */
      setPhase: function (phase) {
        if (!art._curveEls) {
          art._curveEls = []; art._bodyEls = [];
          g.querySelectorAll("path").forEach(function (p) {
            if (p.getAttribute("d") === curve.d) art._curveEls.push(p);
            else if (p.getAttribute("d") === bodyD) art._bodyEls.push(p);
          });
        }
        var next = spineCurve(head, tail, seed, Object.assign({}, opts, { phase: phase }));
        spine.setAttribute("d", next.d);
        var s2 = sampleSpine(spine, 90);
        var left = [], right = [];
        s2.points.forEach(function (p) {
          var w = maxW * bodyProfile(p.t) / 2;
          left.push((p.x + p.nx * w).toFixed(1) + " " + (p.y + p.ny * w).toFixed(1));
          right.unshift((p.x - p.nx * w).toFixed(1) + " " + (p.y - p.ny * w).toFixed(1));
        });
        var tip = s2.points[s2.points.length - 1];
        var d2 = "M" + left.join(" L") +
          " Q" + (tip.x + tip.tx * 26) + " " + (tip.y + tip.ty * 26) + " " + right[0] +
          " L" + right.slice(1).join(" L") + "Z";
        art._curveEls.forEach(function (p) { p.setAttribute("d", next.d); });
        art._bodyEls.forEach(function (p) { p.setAttribute("d", d2); });
        curve = next; sampled = s2; bodyD = d2; art.length = s2.length;
      },
      /* A few degrees of head sway around the neck. The mouth maths
         (mouthPoint/facing) deliberately ignores it, so the page brings
         the sway back to zero before anybody gets eaten. */
      setHeadSway: function (deg) {
        headG.setAttribute("transform", "translate(" + curve.H.x + " " + curve.H.y +
          ") rotate(" + (headAngle + deg) + ") scale(" + headScale + ")");
      }
    };
    art.setMouth(0);
    return art;
  }

  function buildLadder(foot, top, colors, parent, opts) {
    opts = opts || {};
    var A = opts.A || squareCenter(foot), B = opts.B || squareCenter(top);
    var dx = B.x - A.x, dy = B.y - A.y, dist = Math.hypot(dx, dy) || 1;
    var ux = dx / dist, uy = dy / dist, px = -uy, py = ux;
    var half = 22, over = 28;
    var g = el("g", { "class": "ladder", "data-foot": foot }, parent);
    var dark = colors[0], light = colors[1];

    function line(x1, y1, x2, y2, stroke, w, extra) {
      var a = { x1: x1, y1: y1, x2: x2, y2: y2, stroke: stroke, "stroke-width": w, "stroke-linecap": "round" };
      if (extra) Object.assign(a, extra);
      return el("line", a, g);
    }
    [-half, half].forEach(function (o) {
      line(A.x + px * o - ux * over + 6, A.y + py * o - uy * over + 9,
           B.x + px * o + ux * over + 6, B.y + py * o + uy * over + 9, "rgba(46,28,10,.20)", 13);
    });
    var rungs = [];
    var count = Math.max(2, Math.round(dist / 82));
    for (var i = 0; i <= count; i++) {
      var t = i / count;
      var cx = lerp(A.x, B.x, t), cy = lerp(A.y, B.y, t);
      rungs.push({ x: cx, y: cy });
      line(cx - px * (half + 4), cy - py * (half + 4), cx + px * (half + 4), cy + py * (half + 4), shade(dark, -0.25), 11);
      line(cx - px * (half + 4), cy - py * (half + 4), cx + px * (half + 4), cy + py * (half + 4), light, 7);
    }
    [-half, half].forEach(function (o) {
      var x1 = A.x + px * o - ux * over, y1 = A.y + py * o - uy * over;
      var x2 = B.x + px * o + ux * over, y2 = B.y + py * o + uy * over;
      line(x1, y1, x2, y2, shade(dark, -0.3), 14);
      line(x1, y1, x2, y2, dark, 9.5);
      line(x1 - px * 2.5, y1 - py * 2.5, x2 - px * 2.5, y2 - py * 2.5, light, 3.8, { opacity: .85 });
      line(x1 + px * 3, y1 + py * 3, x2 + px * 3, y2 + py * 3, shade(dark, -0.45), 2.6, { "stroke-dasharray": "16 22", opacity: .55 });
    });
    rungs.forEach(function (r) {
      [-half, half].forEach(function (o) {
        el("circle", { cx: r.x + px * o, cy: r.y + py * o, r: 4.4, fill: shade(dark, -0.5) }, g);
        el("circle", { cx: r.x + px * o - 1.5, cy: r.y + py * o - 1.5, r: 2, fill: light }, g);
      });
    });
    return { foot: foot, top: top, rungs: rungs, A: A, B: B, group: g };
  }

  /* One true preview of a board: sky, its own scenery, the translucent
     checker, the gold 100, special-square badges, then every ladder
     and every snake exactly where core.js puts them, longest snakes
     first — the same order and the same colour cycling as renderBoard()
     in the game, so a card here and the board it opens match snake for
     snake. Square numbers are left off; at card size they'd be mush,
     and the card's text carries the honest numbers instead. */
  var previewCounter = 0;
  function boardPreview(board) {
    var th = THEMES[board.themeId || board.id] || THEMES.sinharaja;
    var cols = board.columns || (board.size === 36 ? 6 : board.size === 121 ? 11 : 10);
    var tile = 1000 / cols, finish = board.size || 100;
    previewCols = cols;
    var id = "pv" + (++previewCounter) + board.id;
    var svg = el("svg", { viewBox: "0 0 1000 1000", "aria-hidden": "true", focusable: "false" });
    var defs = el("defs", null, svg);
    var grad = el("linearGradient", { id: id + "sky", x1: "0", y1: "0", x2: "0", y2: "1" }, defs);
    el("stop", { offset: "0", "stop-color": th.sky[0] }, grad);
    el("stop", { offset: "1", "stop-color": th.sky[1] }, grad);
    var pat = el("pattern", { id: id + "tiles", width: tile * 2, height: tile * 2, patternUnits: "userSpaceOnUse" }, defs);
    /* Rounded, gapped tiles like the game's CSS grid, in the same phase:
       the top-left square (row 9, col 0) is the alt colour there too. */
    [[0, 0, 1], [tile, 0, 0], [0, tile, 0], [tile, tile, 1]].forEach(function (t) {
      el("rect", { x: t[0] + 3, y: t[1] + 3, width: tile - 6, height: tile - 6, rx: 15, fill: th.tile[t[2]] }, pat);
    });
    el("rect", { width: 1000, height: 1000, fill: "url(#" + id + "sky)" }, svg);
    var sc = el("g", null, svg);
    sc.innerHTML = SCENERY[th.scenery](th);
    el("rect", { width: 1000, height: 1000, fill: "url(#" + id + "tiles)" }, svg);
    /* The gold finish square — top left on a ten, elsewhere when the
       board isn't one — with the game's own star. */
    var fc = squareCenter(finish);
    el("rect", { x: fc.x - tile / 2 + 3, y: fc.y - tile / 2 + 3, width: tile - 6, height: tile - 6, rx: 15, fill: "#e9b93f",
                 stroke: "rgba(122,79,8,.55)", "stroke-width": 3 }, svg);
    var star = el("g", { transform: "translate(" + (fc.x - tile * 0.32) + " " + (fc.y - tile * 0.36) + ") scale(" + (tile / 100 * 1.34) + ")", color: "#8a5f10" }, svg);
    star.innerHTML = ICONS.star.replace(/^<svg[^>]*>|<\/svg>$/g, "");
    Object.keys(board.specials).forEach(function (n) {
      var c = squareCenter(Number(n));
      /* Bottom-right badge, game colours: again/miss/swap. */
      var badge = { again: ["#dff0e2", "#2e6b45"], miss: ["#e2e4f5", "#4a4d8a"], swap: ["#fbe3d3", "#a44d1c"] }[board.specials[n]];
      if (!badge || !ICONS[board.specials[n]]) return;
      el("circle", { cx: c.x + 25, cy: c.y + 25, r: 24, fill: badge[0],
                     stroke: badge[1], "stroke-width": 3.4 }, svg);
      var g = el("g", { transform: "translate(" + (c.x + 25 - 17) + " " + (c.y + 25 - 17) + ") scale(0.708)" }, svg);
      g.innerHTML = ICONS[board.specials[n]].replace(/^<svg[^>]*>|<\/svg>$/g, "");
    });
    var ladderLayer = el("g", { "class": "ladders" }, svg);
    var snakeLayer = el("g", { "class": "snakes" }, svg);
    if (board.fog) {
      /* Mist keeps its secrets on the hub too: a wash, not a map. */
      el("rect", { width: 1000, height: 1000, fill: "rgba(205,220,222,.82)" }, svg);
      var q = el("text", { x: 500, y: 560, "text-anchor": "middle", "font-size": 260, fill: "#33565e", "font-family": "Georgia, serif" }, svg);
      q.textContent = "?";
      previewCols = 10;
      return svg;
    }
    Object.keys(board.ladders).forEach(function (foot) {
      buildLadder(Number(foot), board.ladders[foot], th.ladder, ladderLayer);
    });
    Object.keys(board.snakes).map(Number)
      .sort(function (a, b) { return (b - board.snakes[b]) - (a - board.snakes[a]); })
      .forEach(function (head, i) {
        var art = buildSnake(head, board.snakes[head], th.snakes[i % th.snakes.length], i, snakeLayer);
        art.group.classList.add("awake");   /* eyes open for the postcard */
      });
    previewCols = 10;
    return svg;
  }

  window.SnakesArt = {
    THEMES: THEMES, ANIMALS: ANIMALS, ANIMAL_IDS: ANIMAL_IDS, ICONS: ICONS,
    SCENERY: SCENERY, el: el, clamp: clamp, lerp: lerp, shade: shade,
    squareCenter: squareCenter, buildSnake: buildSnake, buildLadder: buildLadder,
    tokenMarkup: tokenMarkup, tokenSVG: tokenSVG, boardPreview: boardPreview
  };
})();
