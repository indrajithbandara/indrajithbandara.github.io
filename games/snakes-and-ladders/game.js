/*
 * game.js — everything you can see and hear.
 *
 * The rules live in core.js and this file never second-guesses them: it
 * asks the engine to apply a roll, then animates and announces the
 * events the engine hands back. That split is what lets the test suite
 * prove the rules without a browser anywhere near it.
 *
 * A rough map of what's below:
 *   themes & artwork   ten Sri Lankan boards, drawn snakes, animal tokens
 *   words              English and Sinhala strings, the Site Agent's lines
 *   sound              synthesised WebAudio, no audio files at all
 *   board rendering    squares, scenery silhouettes, ladders, snakes
 *   animation          hops, rung-by-rung climbs, and the swallow
 *   game flow          turns, the Site Agent, winning, resuming
 */
(function () {
  "use strict";

  var C = window.SnakesCore;
  var $ = function (id) { return document.getElementById(id); };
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
    star: '<svg viewBox="0 0 48 48"><path d="M24 3 l6.4 13.4 14.6 1.8 -10.8 10 2.9 14.4 L24 35.4 10.9 42.6 13.8 28.2 3 18.2 17.6 16.4Z" fill="currentColor"/></svg>',
    soundOn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9 v6 h4 l5 4 V5 L8 9Z" fill="currentColor"/><path d="M16.5 8.5 a5 5 0 0 1 0 7 M19 6 a8.5 8.5 0 0 1 0 12"/></svg>',
    soundOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9 v6 h4 l5 4 V5 L8 9Z" fill="currentColor"/><path d="M16 9 l6 6 M22 9 l-6 6"/></svg>',
    restart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12 a8 8 0 1 1 -2.4 -5.7"/><path d="M20 3 v5 h-5"/></svg>',
    snake: '<svg viewBox="0 0 48 48"><path d="M8 40 q16 2 14 -9 q-2 -10 9 -11 q9 -1 7 -9" fill="none" stroke="#2e7d4f" stroke-width="7" stroke-linecap="round"/><circle cx="38" cy="10" r="6.4" fill="#2e7d4f"/><circle cx="40" cy="8.4" r="1.8" fill="#fdf8ee"/><path d="M44 12 l4 2 M44 12 l4 -1" stroke="#c23b2e" stroke-width="2" stroke-linecap="round"/></svg>',
    ladder: '<svg viewBox="0 0 48 48"><path d="M15 44 L21 4 M33 44 L39 4" stroke="#8a5a33" stroke-width="5" stroke-linecap="round"/><path d="M17 34 h18 M18.6 24 h18 M20 14 h18" stroke="#c99a5f" stroke-width="4.6" stroke-linecap="round"/></svg>',
    die: '<svg viewBox="0 0 48 48"><rect x="6" y="6" width="36" height="36" rx="9" fill="#fdf3dc" stroke="#c9b088" stroke-width="2.4"/><g fill="#33200f"><circle cx="15" cy="15" r="4"/><circle cx="33" cy="15" r="4"/><circle cx="24" cy="24" r="4"/><circle cx="15" cy="33" r="4"/><circle cx="33" cy="33" r="4"/></g></svg>',
    bounce: '<svg viewBox="0 0 48 48"><path d="M6 38 q10 -26 20 -26 q8 0 9 10" fill="none" stroke="#b5501f" stroke-width="4.6" stroke-linecap="round" stroke-dasharray="1 8"/><path d="M35 22 l1 9 -9 -2" fill="none" stroke="#b5501f" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M42 6 v36" stroke="#c98a1b" stroke-width="4" stroke-linecap="round"/></svg>'
  };

  /* ======================================================================
     Words. English first, Sinhala a proper translation rather than a
     word-for-word shadow. The players keep their exact labels — "Human"
     and "Site Agent" — in both languages, because that's who they are.
     ====================================================================== */

  var STRINGS = {
    en: {
      title: "Snakes and Ladders",
      tagline: "Eighteen boards — the classic climb from Sinharaja to Sri Pada, six different ways to play, and two seasonal boards you can open all year. The snakes here don't just send you back — they swallow you whole, and you can watch yourself travel down.",
      taglineShort: "Eighteen boards. Snakes that swallow you.",
      resume: "Resume", freshStart: "Start fresh",
      resumeText: "There's an unfinished game waiting on {board} — {a} on {pa}, {b} on {pb}. Pick it up where you left it?",
      roll: "Roll the die", rollAgainBtn: "Roll again",
      keyboardHint: "Space or Enter rolls. Tap the board during an animation to hurry it along.",
      touchHint: "Tap the board during an animation to hurry it along.",
      setup: "Set up the game", whoPlays: "Who's playing?",
      vsAgent: "Human vs Site Agent", twoHumans: "Two humans",
      specials: "Special squares",
      specialsNote: "Roll again, miss a turn and swap places. Turn them off for the classic game.",
      speed: "Animation speed",
      speedNote: "For when the Site Agent is taking its time being swallowed.",
      scoreboard: "Scoreboard", thisGame: "This game",
      logEmpty: "No moves yet. The die is waiting.",
      chooseBoard: "Choose your climb",
      chooseBoardNote: "The boards get genuinely harder as you go. We simulated thousands of games on each one to make sure of it — the number on every card is the average rolls a lone player needs to finish.",
      rules: "The rules, honestly stated",
      fairTitle: "A fair die, and we can prove it",
      fairBody: "Both players roll exactly the same die. The game draws it from your browser's cryptographic random source (crypto.getRandomValues), and it throws away the handful of values that would quietly bias faces 1 to 4, so every face is equally likely. The Site Agent gets no better rolls, no peek at what's coming and no say in the matter at all — it plays the number it was given, same as you. The rules engine is a separate, tested file (core.js), so anyone can read it and check. Daily and link games deliberately use seeded dice instead, because everyone must get the same rolls; the page labels those modes, the seed is committed to before play, and the Site Agent still cannot see what is coming.",
      footerNote: "Built by H. M. Indrajith Bandara. No tracking, no network requests — your scoreboard never leaves this browser.",
      gameOver: "Game over", playAgain: "Play again", nextBoard: "Next board",
      share: "Share result", copy: "Copy", copied: "Copied — go and gloat.",
      copyFailed: "Couldn't copy automatically; the text is right there to select.",
      newGame: "Start a new game", soundOn: "Sound on", soundOff: "Sound off",
      tokenFor: "{name}'s token",
      offBoard: "not started", onSquare: "square {n}", finished: "finished!",
      turnFlag: "to roll", winnerFlag: "winner", sleepingFlag: "asleep",
      yourTurn: "Your turn, {name}.", turnOf: "{name} to roll.",
      agentTurn: "The Site Agent is rolling…",
      extraTurn: "{name} rolls again.",
      waitingStart: "{name} goes first. Roll anything to get moving.",
      gameWonStatus: "{name} wins on {board}.",
      wins: "wins", gamesPlayed: "{n} games played", gamePlayed: "1 game played",
      noGamesYet: "No finished games yet. The Site Agent is quietly confident.",
      duoGames: "Two-human games: {n}",
      resetScore: "Reset the scoreboard",
      resetConfirm: "Clear the whole scoreboard? This can't be undone.",
      boardMeta: "≈{avg} rolls", boardSnakes: "{s} snakes · {l} ladders",
      difficultyOf: "Difficulty {n} of 5",
      switchBoardConfirm: "Start a new game on {board}? The game in progress will be lost.",
      newGameConfirm: "Start this game again from square zero?",
      avgNote: "average for a lone player",
      morning: "Morning in Colombo", day: "Daytime in Colombo",
      evening: "Evening in Colombo", night: "Night in Colombo",
      boardDesc: "{board}, a {cols} by {cols} Snakes and Ladders board. Snakes run from {snakes}. Ladders climb from {ladders}. {specials} {positions}",
      boardDescSpecials: "Special squares: {list}.",
      boardDescClassic: "Special squares are switched off, so this is the classic game.",
      specialAgainName: "roll again", specialMissName: "miss a turn", specialSwapName: "swap places",
      /* move announcements */
      aRolled: "{name} rolled {die}.",
      aMoved: "{name} moved from {from} to {to}.",
      aEntered: "{name} came onto the board at {to}.",
      aBounced: "Too many! {name} hit {size} and bounced back to {to}.",
      aSnake: "{snake} swallowed {name} on {from} and spat them out, dizzy, on {to}.",
      aLadder: "{name} climbed a ladder from {from} to {to}.",
      aAgain: "Square {at} says roll again.",
      aMissSquare: "Square {at} is a siesta. {name} will miss the next turn.",
      aSwap: "Square {at} swaps you round: {name} is now on {to}, {other} on {otherTo}.",
      aSwapNoop: "Square {at} would swap you round, but there's nobody to swap with.",
      aSix: "A six! {name} rolls again.",
      aForfeit: "Three sixes in one turn! The whole turn is cancelled and {name} goes back to {to}.",
      aMissTurn: "{name} is still asleep and misses this turn.",
      aWin: "{name} reached {size} and wins the game!",
      aNewGame: "New game on {board}. {name} goes first.",
      winTitleHuman: "You beat the Site Agent!",
      winTitleAgent: "The Site Agent takes this one",
      winTitleDuo: "{name} wins!",
      /* Counted things arrive as whole phrases, because "1 snakes" is
         what happens otherwise. English needs the same phrase in the
         card and in the share text; Sinhala doesn't, so both sets of
         keys exist in both languages. */
      countRollsOne: "1 roll", countRollsMany: "{n} rolls",
      countSnakesMetOne: "1 snake", countSnakesMetMany: "{n} snakes",
      countLaddersMetOne: "1 ladder", countLaddersMetMany: "{n} ladders",
      countSnakesOne: "1 snake", countSnakesMany: "{n} snakes",
      countLaddersOne: "1 ladder", countLaddersMany: "{n} ladders",
      winDetail: "{name} reached {size} on {board} in {rolls}, meeting {snakesMet} and {laddersMet} on the way.",
      shareTextHuman: "I beat the Site Agent at Snakes and Ladders on {board} in {rolls} — {snakes} swallowed me and I still got home first. 🐍",
      shareTextAgent: "The Site Agent beat me at Snakes and Ladders on {board} in {rolls}. The snake on the way down was very smug about it. 🐍",
      shareTextDuo: "{name} won our Snakes and Ladders game on {board} in {rolls}. {snakes}, {ladders}, one very smug winner. 🐍",
      aRouter: "The router on {from} read the die ({die}, {parity}) and forwarded {name} to {to}. {teaching}",
      aCurrent: "The river is {season}, so the current on {from} carried {name} to {to}.",
      aCamp: "The station camp at {to} caught the slide — progress banked.",
      fogHidden: "Mist hides the snakes and ladders nobody has triggered yet. Revealed so far: {list}.",
      fogNone: "nothing yet", fogHint: "Something shivers in the mist within three squares ahead.",
      differentShelf: "Different ways to play",
      differentNote: "Not harder — different. A first board for small children, sixteen ladders, sixteen snakes, routers, station camps and mist. The classic ten above haven't moved an inch.",
      squaresN: "{n} squares",
      quietAgent: "Quiet Site Agent",
      quietAgentNote: "Hides the comments. Sound keeps its own setting by the die, and starts off either way.",
      chromeGames: "← games", chromeHome: "home", themeAria: "Switch light or dark theme",
      boardAria: "Game board", specialsAria: "Special squares", speedAria: "Animation speed", quietAria: "Quiet Site Agent",
      langButton: "සිංහල"
    },
    si: {
      title: "සර්පයෝ සහ ඉණිමං",
      tagline: "පුවරු දහඅටක් — සිංහරාජයේ ඉඳන් ශ්‍රී පාදය දක්වා සාම්ප්‍රදායික නැග්ම, සෙල්ලම් කරන්න වෙනස් ක්‍රම හයක්, අවුරුද්ද පුරාම අරින්න පුළුවන් ඍතු පුවරු දෙකක්. මෙහෙ සර්පයෝ ඔයාව ආපස්සට යවනවා විතරක් නෙවේ — ඔයාව සම්පූර්ණයෙන්ම ගිලිනවා, ඔයාටම පේනවා ඔයා උගේ ඇඟ දිගේ පල්ලෙහාට යන හැටි.",
      taglineShort: "පුවරු දහඅටක්. ඔයාව ගිලින සර්පයෝ.",
      resume: "ඉදිරියට යන්න", freshStart: "අලුතින් පටන් ගන්න",
      resumeText: "{board} පුවරුවේ ඉවර නොවුණු සෙල්ලමක් බලන් ඉන්නවා — {a} {pa} කොටුවේ, {b} {pb} කොටුවේ. නැවැත්තුව තැනින්ම ඉදිරියට යමුද?",
      roll: "දාදු කැටය දාන්න", rollAgainBtn: "ආයෙත් දාන්න",
      keyboardHint: "Space හරි Enter හරි එබුවම කැටය වැටෙනවා. සජීවීකරණයක් යන අතරතුර පුවරුව තට්ටු කළොත් ඒක ඉක්මන් වෙනවා.",
      touchHint: "සජීවීකරණයක් යන අතරතුර පුවරුව තට්ටු කළොත් ඒක ඉක්මන් වෙනවා.",
      setup: "සෙල්ලම හදාගන්න", whoPlays: "කවුද සෙල්ලම් කරන්නේ?",
      vsAgent: "Human සහ Site Agent", twoHumans: "දෙන්නෙක් එකට",
      specials: "විශේෂ කොටු",
      specialsNote: "ආයෙත් දාන්න, වටයක් මගහැරෙන්න, තැන් මාරු වෙන්න. සාම්ප්‍රදායික සෙල්ලමට නම් මේක අක්‍රිය කරන්න.",
      speed: "සජීවීකරණ වේගය",
      speedNote: "Site Agent ගිලෙන්න වෙලාව ගන්නකොට ප්‍රයෝජනවත් වෙනවා.",
      scoreboard: "ලකුණු පුවරුව", thisGame: "මේ සෙල්ලම",
      logEmpty: "තාම එක චලනයක්වත් නෑ. දාදු කැටය බලන් ඉන්නවා.",
      chooseBoard: "ඔයාගේ නැග්ම තෝරන්න",
      chooseBoardNote: "ඉස්සරහට යන්න යන්න පුවරු ඇත්තටම අමාරු වෙනවා. ඒක සහතික කරගන්න අපි හැම පුවරුවකම සෙල්ලම් දහස් ගාණක් අනුකරණය කළා — හැම කාඩ් එකකම තියෙන අංකය තමයි තනියම සෙල්ලම් කරන කෙනෙකුට ඉවර කරන්න යන සාමාන්‍ය වට ගාණ.",
      rules: "නීති ටික, අවංකවම",
      fairTitle: "සාධාරණ දාදු කැටයක් — ඒක ඔප්පු කරන්නත් පුළුවන්",
      fairBody: "දෙන්නම දාන්නේ එකම දාදු කැටය. සෙල්ලම ඒක ගන්නේ ඔයාගේ බ්‍රවුසරයේ ගුප්ත ලේඛන සසම්භාවී මූලාශ්‍රයෙන් (crypto.getRandomValues), 1 ඉඳන් 4 දක්වා මුහුණුවලට හොරෙන් වාසියක් දෙන අගයන් ටිකත් ඒක විසි කරනවා. ඒ නිසා හැම මුහුණුවකටම එකම ඉඩ. Site Agent ට හොඳ අංක ලැබෙන්නේ නෑ, ඉස්සරහට එන දේ බලාගන්නත් බෑ, මේ ගැන එයාට කිසිම කියන්න දෙයක් නෑ — ලැබුණු අංකයම තමයි එයාත් සෙල්ලම් කරන්නේ, ඔයා වගේම. නීති එන්ජිම වෙනම පරීක්ෂා කරපු ගොනුවක් (core.js), ඒ නිසා ඕනම කෙනෙකුට ඒක කියවලා බලන්න පුළුවන්. අද පුවරුවයි සබැඳි සෙල්ලමුයි හිතාමතාම seed එකකින් එන අංක පාවිච්චි කරනවා, මොකද හැමෝටම එකම අංක ලැබෙන්න ඕනි නිසා; පිටුව ඒ ආකාර ලේබල් කරනවා, සෙල්ලමට කලින් seed එකට කැපවෙනවා, Site Agent ට තාමත් ඉස්සරහට එන දේ පේන්නේ නෑ.",
      footerNote: "H. M. Indrajith Bandara හදපු සෙල්ලමක්. ලුහුබැඳීමක් නෑ, ජාල ඉල්ලීම් නෑ — ඔයාගේ ලකුණු පුවරුව මේ බ්‍රවුසරයෙන් එළියට යන්නේම නෑ.",
      gameOver: "සෙල්ලම ඉවරයි", playAgain: "ආයෙත් සෙල්ලම් කරන්න", nextBoard: "ඊළඟ පුවරුව",
      share: "ප්‍රතිඵලය බෙදාගන්න", copy: "පිටපත් කරන්න", copied: "පිටපත් කළා — ගිහින් පාරම්බාන්න.",
      copyFailed: "ඉබේම පිටපත් කරන්න බැරි වුණා; පෙළ ඔතනම තියෙනවා, තෝරලා ගන්න.",
      newGame: "අලුත් සෙල්ලමක් පටන් ගන්න", soundOn: "ශබ්දය ඇත", soundOff: "ශබ්දය නැත",
      tokenFor: "{name} ගේ ඉත්තා",
      offBoard: "පටන් ගෙන නෑ", onSquare: "{n} කොටුව", finished: "ඉවර කළා!",
      turnFlag: "දාන්න ඉන්නේ", winnerFlag: "ජයග්‍රාහකයා", sleepingFlag: "නිදාගෙන",
      yourTurn: "ඔයාගේ වටය, {name}.", turnOf: "{name} දාන්න ඉන්නේ.",
      agentTurn: "Site Agent කැටය දානවා…",
      extraTurn: "{name} ආයෙත් දානවා.",
      waitingStart: "{name} මුලින්ම යනවා. ඕනම අංකයක් ආවොත් ගමන පටන් ගන්නවා.",
      gameWonStatus: "{board} පුවරුවේ {name} දිනනවා.",
      wins: "ජයග්‍රහණ", gamesPlayed: "සෙල්ලම් {n}ක් සෙල්ලම් කළා", gamePlayed: "එක සෙල්ලමක් සෙල්ලම් කළා",
      noGamesYet: "තාම ඉවර කරපු සෙල්ලමක් නෑ. Site Agent නිහඬවම විශ්වාසයෙන් ඉන්නවා.",
      duoGames: "දෙන්නෙක් සෙල්ලම් කරපු සෙල්ලම්: {n}",
      resetScore: "ලකුණු පුවරුව මකන්න",
      resetConfirm: "මුළු ලකුණු පුවරුවම මකන්නද? මේක ආපස්සට ගන්න බෑ.",
      boardMeta: "වට ≈{avg}ක්", boardSnakes: "සර්පයෝ {s} · ඉණිමං {l}",
      difficultyOf: "අමාරුකම 5න් {n}",
      switchBoardConfirm: "{board} පුවරුවේ අලුත් සෙල්ලමක් පටන් ගන්නද? දැන් යන සෙල්ලම නැති වෙයි.",
      newGameConfirm: "මේ සෙල්ලම බිංදුවේ ඉඳන් ආයෙත් පටන් ගන්නද?",
      avgNote: "තනියම සෙල්ලම් කරන කෙනෙකුට සාමාන්‍යය",
      morning: "කොළඹට උදේ", day: "කොළඹට දවාල",
      evening: "කොළඹට හැන්දෑව", night: "කොළඹට රෑ",
      boardDesc: "{board}, {cols}ට {cols} සර්පයෝ සහ ඉණිමං පුවරුවක්. සර්පයෝ යන්නේ {snakes} ඉඳන්. ඉණිමං නගින්නේ {ladders} ඉඳන්. {specials} {positions}",
      boardDescSpecials: "විශේෂ කොටු: {list}.",
      boardDescClassic: "විශේෂ කොටු අක්‍රිය කරලා, ඒ නිසා මේක සාම්ප්‍රදායික සෙල්ලම.",
      specialAgainName: "ආයෙත් දාන්න", specialMissName: "වටයක් මගහැරෙන්න", specialSwapName: "තැන් මාරු වෙන්න",
      aRolled: "{name} ට {die}ක් ආවා.",
      aMoved: "{name} {from} ඉඳන් {to}ට ගියා.",
      aEntered: "{name} {to} කොටුවෙන් පුවරුවට ආවා.",
      aBounced: "වැඩියි! {name} {size}ට ගිහින් {to}ටම ආපස්සට පැන්නා.",
      aSnake: "{from} කොටුවේදී {snake} {name} ව ගිලලා, කරකැවිල්ලත් එක්කම {to} කොටුවට කෙළ ගැහුවා.",
      aLadder: "{name} {from} ඉඳන් {to}ට ඉණිමඟක් නැග්ගා.",
      aAgain: "{at} කොටුව කියන්නේ ආයෙත් දාන්න කියලා.",
      aMissSquare: "{at} කොටුව දවාල නිද්‍රාවක්. {name} ට ඊළඟ වටය මගහැරෙනවා.",
      aSwap: "{at} කොටුව දෙන්නව මාරු කරනවා: {name} දැන් {to} කොටුවේ, {other} {otherTo} කොටුවේ.",
      aSwapNoop: "{at} කොටුව තැන් මාරු කරන්න හැදුවට, මාරු වෙන්න කෙනෙක් නෑ.",
      aSix: "හයක්! {name} ආයෙත් දානවා.",
      aForfeit: "එක වටයක හය තුනක්! මුළු වටයම අවලංගුයි, {name} {to} කොටුවටම ආපස්සට යනවා.",
      aMissTurn: "{name} තාම නිදාගෙන, මේ වටය මගහැරෙනවා.",
      aWin: "{name} {size}ට ඇවිත් සෙල්ලම දිනනවා!",
      aNewGame: "{board} පුවරුවේ අලුත් සෙල්ලමක්. {name} මුලින්ම යනවා.",
      winTitleHuman: "ඔයා Site Agent ව පැරැද්දුවා!",
      winTitleAgent: "මේක Site Agent ගන්නවා",
      winTitleDuo: "{name} දිනනවා!",
      /* සර්පයෝ are animate, so they take දෙනෙක්; ඉණිමං don't, so they take
         ක්; and the "met X and Y" sentence joins both with -යි. One of
         anything drops the numeral altogether — සර්පයෙක්, ඉණිමඟක්,
         එක වටයකින් — because that's how you'd actually say it. */
      countRollsOne: "එක වටයකින්", countRollsMany: "වට {n}කින්",
      countSnakesMetOne: "සර්පයෙකුයි", countSnakesMetMany: "සර්පයෝ {n} දෙනෙකුයි",
      countLaddersMetOne: "ඉණිමඟකුයි", countLaddersMetMany: "ඉණිමං {n}කුයි",
      countSnakesOne: "සර්පයෙක්", countSnakesMany: "සර්පයෝ {n} දෙනෙක්",
      countLaddersOne: "ඉණිමඟක්", countLaddersMany: "ඉණිමං {n}ක්",
      winDetail: "{name} {board} පුවරුවේ {rolls} {size}ට ආවා, අතරමගදී {snakesMet} {laddersMet} හම්බවුණා.",
      shareTextHuman: "මම {board} පුවරුවේ {rolls} Site Agent ව සර්පයෝ සහ ඉණිමං සෙල්ලමෙන් පැරැද්දුවා — {snakes} මාව ගිලලත් මම තමයි මුලින්ම ගෙදර ආවේ. 🐍",
      shareTextAgent: "{board} පුවරුවේ {rolls} Site Agent මාව සර්පයෝ සහ ඉණිමං සෙල්ලමෙන් පැරැද්දුවා. පල්ලෙහාට එනකොට හම්බවුණු සර්පයා ඒ ගැන හරිම ආඩම්බරෙන් හිටියා. 🐍",
      shareTextDuo: "{board} පුවරුවේ අපේ සර්පයෝ සහ ඉණිමං සෙල්ලම {rolls} {name} දින්නා. {snakes}, {ladders}, හරිම ආඩම්බර ජයග්‍රාහකයෙක්. 🐍",
      aRouter: "{from} ඉන්න රවුටරය කැටය කියෙව්වා ({die}, {parity}), {name} ව {to}ට යැව්වා. {teaching}",
      aCurrent: "ගඟ {season}, ඒ නිසා {from} දියවැල {name} ව {to}ට ගෙනිච්චා.",
      aCamp: "{to} දුම්රිය ස්ථාන කඳවුර ලිස්සීම නැවැත්තුවා — ප්‍රගතිය රැඳුණා.",
      fogHidden: "තාම කවුරුත් අහුවෙලා නැති සර්පයෝයි ඉණිමංයි මීදුම හංගනවා. මෙතෙක් හෙළිවුණු ඒවා: {list}.",
      fogNone: "තාම මොකුත් නෑ", fogHint: "ඉස්සරහ කොටු තුනක් ඇතුළත මීදුමේ මොකක් හරි ගැහෙනවා.",
      differentShelf: "සෙල්ලම් කරන්න වෙනස් ක්‍රම",
      differentNote: "අමාරු නෙවේ — වෙනස්. පොඩි ළමයින්ට පළමු පුවරුවක්, ඉණිමං දහසයක්, සර්පයෝ දහසයක්, රවුටර, දුම්රිය ස්ථාන කඳවුරු සහ මීදුම. උඩ තියෙන සාම්ප්‍රදායික දහය අඟලක්වත් හෙලවුණේ නෑ.",
      squaresN: "කොටු {n}ක්",
      quietAgent: "නිහඬ Site Agent",
      quietAgentNote: "අදහස් ටික හංගනවා. ශබ්දයට කැටය ළඟ එයාගේම සැකසුමක් තියෙනවා, කොහොම වුණත් ඒක මුලින් අක්‍රියයි.",
      chromeGames: "← සෙල්ලම්", chromeHome: "මුලට", themeAria: "ආලෝක හෝ අඳුරු තේමාව මාරු කරන්න",
      boardAria: "සෙල්ලම් පුවරුව", specialsAria: "විශේෂ කොටු", speedAria: "සජීවීකරණ වේගය", quietAria: "නිහඬ Site Agent",
      langButton: "English"
    }
  };

  var RULES = [
    {
      icon: "die",
      en: ["Roll, then walk", "Everyone starts off the board and any roll gets you moving. The numbers snake back and forth along each row, so 10 sits under 11 and 100 ends up at the top left, wearing the gold."],
      si: ["කැටය දාලා, ඇවිදින්න", "හැමෝම පටන් ගන්නේ පුවරුවෙන් එළියේ, ඕනම අංකයක් ආවොත් ගමන පටන් ගන්නවා. අංක හැම පේළියකම එහෙ මෙහෙ වංගු ගහනවා, ඒ නිසා 10 තියෙන්නේ 11ට යටින්, 100 ඉවර වෙන්නේ උඩ වම් කෙළවරේ, රන් පාට ඇඳගෙන."]
    },
    {
      icon: "snake",
      en: ["Snakes swallow you", "Land on a head and there's no polite slide down a line. The snake wakes up, opens its mouth, swallows you whole and you travel down its body as a very obvious bulge before it spits you out at the tail."],
      si: ["සර්පයෝ ඔයාව ගිලිනවා", "ඔළුවක් උඩට වැටුණොත් ඉරක් දිගේ ආචාරශීලීව ලිස්සලා යාමක් නෑ. සර්පයා ඇහැරිලා, කට ඇරලා, ඔයාව සම්පූර්ණයෙන්ම ගිලිනවා. ඌ ඔයාව වලිගයෙන් එළියට දාන්න කලින් ඔයා හොඳටම පේන ගැටයක් වගේ උගේ ඇඟ දිගේ යනවා."]
    },
    {
      icon: "ladder",
      en: ["Ladders, rung by rung", "Land on the foot of a ladder and you climb the whole thing properly, one rung at a time. Nothing chains, by the way: a ladder top never drops you on a snake, and the tests keep it that way."],
      si: ["ඉණිමං, පඩියෙන් පඩිය", "ඉණිමඟක පාමුලට වැටුණොත් ඔයා මුළු එකම හරියට නගිනවා, එක පඩිය බැගින්. ඒ වගේම කිසි දෙයක් දාමයක් වෙන්නේ නෑ: ඉණිමඟක මුදුන කවදාවත් ඔයාව සර්පයෙක් උඩට දාන්නේ නෑ, පරීක්ෂණ ටික ඒක එහෙමම තියාගන්නවා."]
    },
    {
      icon: "bounce",
      en: ["100 needs an exact roll", "Overshoot and you bounce. From 98, a roll of 4 walks you 99, 100, 99, 98 — and whatever waits on 98 still applies. The last ten squares pulse for a reason."],
      si: ["100ට ඕනි හරියටම අංකය", "වැඩියෙන් ගියොත් ඔයා ආපස්සට පනිනවා. 98 ඉඳන් 4ක් ආවොත් ඔයා යන්නේ 99, 100, 99, 98 — 98 උඩ මොකක් බලන් හිටියත් ඒකත් වලංගුයි. අන්තිම කොටු දහය ගැහෙන්නේ හේතුවක් ඇතුව."]
    },
    {
      icon: "again",
      en: ["Sixes, and the third one", "A six earns another roll. Three sixes in one turn cancel the whole turn: the third six isn't moved at all, and both players go back to the squares they held when the turn began. Greed, punished precisely."],
      si: ["හය, සහ තුන්වෙනි එක", "හයක් ආවොත් තව වටයක් ලැබෙනවා. එක වටයක හය තුනක් ආවොත් මුළු වටයම අවලංගුයි: තුන්වෙනි හය කොහෙත්ම යන්නේ නෑ, දෙන්නම වටය පටන් ගන්නකොට හිටපු කොටුවලටම ආපස්සට යනවා. කෑදරකමට, හරියටම දඬුවම."]
    },
    {
      icon: "swap",
      en: ["Special squares", "The green circle rolls you again, the moon costs you your next turn, and the arrows swap you with the other player. They're on by default because they're fun, and one switch turns them off for the classic game."],
      si: ["විශේෂ කොටු", "කොළ පාට රවුම ඔයාට ආයෙත් දාන්න දෙනවා, හඳ ඔයාගේ ඊළඟ වටය ගන්නවා, ඊතල ටික ඔයාව අනිත් කෙනා එක්ක මාරු කරනවා. ඒවා විනෝදජනක නිසා මුලින්ම ක්‍රියාත්මකයි, එක ස්විචයකින් සාම්ප්‍රදායික සෙල්ලමට ඒවා අක්‍රිය කරන්න පුළුවන්."]
    }
  ];

  /* The Site Agent's lines. Kept short and used sparingly — a commentator
     who never shuts up stops being charming by the second board. */
  var LINES = {
    start: {
      en: ["Right then. Same die for both of us, no hard feelings.", "I should warn you, I live on this site. The snakes know me.", "Good luck! I mean that about seventy percent."],
      si: ["හරි එහෙනම්. දෙන්නටම එකම කැටය, තරහක් නෑ.", "කලින්ම කියන්නම්, මම ජීවත් වෙන්නේ මේ අඩවියේ. සර්පයෝ මාව අඳුනනවා.", "සුබ පැතුම්! මම ඒක සියයට හැත්තෑවක් විතර ඇත්තටම කියන්නේ."]
    },
    snakeSelf: {
      en: ["අයියෝ. I felt every inch of that.", "Note to self: the bulge was me.", "That snake and I used to be friends.", "Dizzy. Extremely dizzy. Your go.", "I have been digested by my own website."],
      si: ["අයියෝ. මට ඒකේ හැම අඟලක්ම දැනුණා.", "මටම සටහනක්: අර ගැටය මම.", "අර සර්පයයි මමයි කලින් යාළුවෝ.", "කරකැවිල්ලයි. හොඳටම කරකැවිල්ලයි. ඔයාගේ වටය.", "මාව මගේම අඩවිය ජීර්ණය කළා."]
    },
    snakeHuman: {
      en: ["Oh no. Oh, that's awful. I'm so — sorry, I'm smiling.", "You made a lovely bulge, if it helps.", "That one's been waiting all game, you know.", "අයියෝ… I mean, what a shame."],
      si: ["අනේ. අනේ, ඒක හරිම කණගාටුදායකයි. මම හරිම — සමාවෙන්න, මම හිනා වෙනවා.", "ඔයා ලස්සන ගැටයක් වුණා, ඒක උදව්වක් නම්.", "අරයා මුළු සෙල්ලමම බලන් හිටියා, දන්නවද.", "අයියෝ… මම කියන්නේ, හරිම කණගාටුයි."]
    },
    ladderSelf: {
      en: ["Rung, rung, rung. Very satisfying.", "I'll take that, thank you.", "Cardio, but make it Sri Lankan."],
      si: ["පඩිය, පඩිය, පඩිය. හරිම තෘප්තිමත්.", "මම ඒක ගන්නවා, ස්තුතියි.", "ව්‍යායාමය, හැබැයි ශ්‍රී ලාංකික විදිහට."]
    },
    ladderHuman: {
      en: ["Nice climb. Annoyingly nice.", "හොඳයි, හොඳයි. I saw it.", "That ladder wasn't there a minute ago. (It was.)"],
      si: ["ලස්සන නැග්මක්. කරදරකාරී තරම් ලස්සනයි.", "හොඳයි, හොඳයි. මම දැක්කා.", "අර ඉණිමඟ විනාඩියකට කලින් ඔතන තිබුණේ නෑ. (තිබුණා.)"]
    },
    nearWinSelf: {
      en: ["Final ten. My heartbeat is a sound effect, but still.", "Please, please be the right number."],
      si: ["අන්තිම දහය. මගේ හෘද ස්පන්දනය ශබ්ද ප්‍රයෝගයක්, ඒත් ඉතින්.", "අනේ, අනේ හරි අංකය වෙන්න."]
    },
    nearWinHuman: {
      en: ["You're in the final ten. I'm fine. This is fine.", "One exact roll and it's yours. No pressure."],
      si: ["ඔයා අන්තිම දහය ඇතුළේ. මම හොඳින්. මේක හොඳයි.", "හරියටම එක අංකයක්, ඒක ඔයාගේ. පීඩනයක් නෑ."]
    },
    bounceSelf: {
      en: ["I touched 100. I TOUCHED it.", "Bounced. By my own rules engine."],
      si: ["මම 100 ඇල්ලුවා. මම ඒක ඇල්ලුවා.", "ආපස්සට පැන්නා. මගේම නීති එන්ජිමෙන්."]
    },
    bounceHuman: {
      en: ["So close you could hear the gold.", "100 says: exactly, or not at all."],
      si: ["රන් පාට ඇහෙන තරම් ළඟට.", "100 කියන්නේ: හරියටම, නැත්නම් කොහෙත්ම නෑ."]
    },
    threeSixes: {
      en: ["Three sixes! The universe has spoken, and it said no.", "Greed. Punished precisely. I wrote that rule down myself."],
      si: ["හය තුනක්! විශ්වය කතා කළා, ඒක කිව්වේ බෑ කියලා.", "කෑදරකම. හරියටම දඬුවම. මමමයි අර නීතිය ලිව්වේ."]
    },
    swap: {
      en: ["We've swapped. I don't know how I feel about this yet.", "New square, new me."],
      si: ["අපි මාරු වුණා. මේ ගැන මට තාම මොකද හිතෙන්නේ කියලා දන්නේ නෑ.", "අලුත් කොටුවක්, අලුත් මම."]
    },
    win: {
      en: ["100! I'd like to thank the die, who is provably fair.", "I win, but honestly, that snake did most of the work.", "ගෙදර ආවා! Rematch whenever you're ready."],
      si: ["100! මම ස්තුති කරන්න කැමතියි කැටයට, ඌ ඔප්පු කරන්න පුළුවන් විදිහටම සාධාරණයි.", "මම දිනනවා, හැබැයි අවංකවම, අර සර්පයා තමයි වැඩි හරියක් වැඩේ කළේ.", "ගෙදර ආවා! ඔයා සූදානම් ඕනම වෙලාවක ආයෙත් ගහමු."]
    },
    lose: {
      en: ["Well played. Genuinely. The snakes will hear about this.", "You beat the house. The house is a website, but still.", "හොඳටම සෙල්ලම් කළා. Next board? They're worse."],
      si: ["හොඳට සෙල්ලම් කළා. ඇත්තටම. සර්පයන්ට මේ ගැන අහන්න ලැබෙයි.", "ඔයා ගෙදර පැරැද්දුවා. ගෙදර අඩවියක්, ඒත් ඉතින්.", "හොඳටම සෙල්ලම් කළා. ඊළඟ පුවරුව? ඒවා ඊට වඩා අමාරුයි."]
    },
    idle: {
      en: ["The snake on the last row hasn't blinked in a while.", "I've simulated this board thousands of times. It didn't help.", "Somewhere, a ladder is feeling underused."],
      si: ["අන්තිම පේළියේ සර්පයා ටික වෙලාවකින් ඇස් පිල්ලම් ගැහුවේ නෑ.", "මම මේ පුවරුව දහස් ගාණක් අනුකරණය කළා. ඒක උදව් වුණේ නෑ.", "කොහේ හරි, ඉණිමඟකට දැනෙනවා තමන්ව වැඩිය පාවිච්චි වෙන්නේ නෑ කියලා."]
    }
  };

  /* ======================================================================
     State and storage. One localStorage key holds preferences, the
     scoreboard and any unfinished game; nothing ever leaves the browser.
     ====================================================================== */

  var STORE_KEY = "snakes-and-ladders:v1";
  var store = { prefs: {}, score: null, saved: null };
  try {
    var raw = localStorage.getItem(STORE_KEY);
    if (raw) store = Object.assign(store, JSON.parse(raw));
  } catch (e) { /* private mode, or somebody's browser being careful */ }
  if (!store.score) store.score = { human: 0, agent: 0, games: 0, duo: 0, boards: {} };
  function saveStore() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (e) {}
  }

  var prefs = Object.assign({
    lang: "en", sound: false, agentQuiet: false, specials: true, speed: 1,
    mode: "agent", tokens: ["elephant", "cat"], boardId: "sinharaja", theme: null
  }, store.prefs || {});

  var game = null;          /* the engine's state, exactly as core.js made it */
  var busy = false;         /* an animation or the Site Agent is mid-turn */
  var hurry = false;        /* the player tapped the board to speed things up */
  var logEntries = [];
  var idleTimer = null;
  var lastShareText = "";
  /* A session is a mode that isn't a preference: daily, link, replay,
     tournament, custom or choice. null means the ordinary local game. */
  var session = null;
  var agentMemory = null;
  function escapeHtml(v){return String(v==null?"":v).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
  function currentTokens(){return (session&&session.tokens)||prefs.tokens;}
  function resetAgentMemory(){
    if(!window.SnakesPersonality){agentMemory=null;return;}
    var b=game&&store.score.boards[game.boardId];
    agentMemory=window.SnakesPersonality.createMemory({
      daily:!!(session&&session.kind==="daily"),
      boardId:game&&game.boardId,
      score:{human:store.score.human,agent:store.score.agent,games:store.score.games},
      record:b&&b.games?("Human "+b.human+" — "+b.agent+" Site Agent"):null});
  }
  function canLocalRoll(){
    if(!game||game.winner!==null)return false;
    if(session){
      if(session.kind==="replay")return false;
      if(session.localPlayer!=null&&game.current!==session.localPlayer)return false;
      if(session.locked)return false;
    }
    return !isAgentTurn();
  }

  var reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  function reducedMotion() { return reducedQuery.matches; }

  function t(key, vars) {
    var s = (STRINGS[prefs.lang] && STRINGS[prefs.lang][key]) || STRINGS.en[key] || key;
    if (vars) Object.keys(vars).forEach(function (k) {
      s = s.split("{" + k + "}").join(vars[k]);
    });
    return s;
  }
  /* A number and the thing it counts, together. The wording lives in
     STRINGS, since Sinhala changes the ending with the sentence as well
     as with the number. */
  function counted(kind, n) {
    return t("count" + kind + (n === 1 ? "One" : "Many"), { n: n });
  }
  function boardName(board) { return prefs.lang === "si" ? board.nameSi : board.name; }
  function playerNames() {
    if (session && session.names) return session.names.slice(0, game ? game.players.length : 2);
    return prefs.mode === "duo" ? ["Human 1", "Human 2"] : ["Human", "Site Agent"];
  }
  function isAgentTurn() {
    if (!game) return false;
    if (session) return session.agentPlayer != null && game.current === session.agentPlayer;
    return prefs.mode === "agent" && game.current === 1;
  }
  function agentPresent() { return session ? !!session.commentate : prefs.mode === "agent"; }

  /* ======================================================================
     Sound, all synthesised. No files, nothing before the first touch or
     key press, and a mute that the browser remembers.
     ====================================================================== */

  var Sound = (function () {
    var ctx = null, master = null, heartbeatTimer = null;

    function ensure() {
      if (ctx) { if (ctx.state === "suspended") ctx.resume(); return true; }
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.9;
      master.connect(ctx.destination);
      return true;
    }
    function on() { return prefs.sound && ctx; }

    function tone(freq, dur, opts) {
      if (!on()) return;
      opts = opts || {};
      var start = ctx.currentTime + (opts.delay || 0);
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = opts.type || "sine";
      o.frequency.setValueAtTime(freq, start);
      if (opts.slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, opts.slideTo), start + dur);
      g.gain.setValueAtTime(0, start);
      g.gain.linearRampToValueAtTime(opts.gain || 0.18, start + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      o.connect(g); g.connect(master);
      o.start(start); o.stop(start + dur + 0.05);
    }
    function noise(dur, opts) {
      if (!on()) return;
      opts = opts || {};
      var start = ctx.currentTime + (opts.delay || 0);
      var len = Math.max(1, ctx.sampleRate * dur);
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      var src = ctx.createBufferSource(); src.buffer = buf;
      var f = ctx.createBiquadFilter();
      f.type = opts.filter || "bandpass";
      f.frequency.value = opts.freq || 1800;
      f.Q.value = opts.q || 0.8;
      var g = ctx.createGain();
      g.gain.setValueAtTime(opts.gain || 0.2, start);
      g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      src.connect(f); f.connect(g); g.connect(master);
      src.start(start);
    }

    return {
      unlock: ensure,
      dice: function () {
        for (var i = 0; i < 7; i++) {
          noise(0.05, { delay: i * 0.085 + Math.random() * 0.03, freq: 1400 + Math.random() * 1400, gain: 0.16 - i * 0.012 });
        }
        noise(0.09, { delay: 0.68, freq: 700, gain: 0.2 });
        tone(160, 0.1, { delay: 0.68, type: "triangle", gain: 0.12 });
      },
      step: function (i) { tone(420 + i * 46, 0.09, { type: "triangle", gain: 0.1 }); noise(0.03, { freq: 2600, gain: 0.05 }); },
      hiss: function (pitch) { noise(0.55, { freq: 5200 * (pitch || 1), q: 0.4, gain: 0.13, filter: "highpass" }); },
      gulp: function () {
        tone(340, 0.34, { slideTo: 82, type: "sine", gain: 0.34 });
        tone(170, 0.3, { delay: 0.05, slideTo: 60, type: "triangle", gain: 0.18 });
        noise(0.16, { freq: 500, gain: 0.1 });
      },
      travel: function () { tone(96, 0.22, { slideTo: 74, type: "sine", gain: 0.13 }); },
      pop: function () {
        tone(220, 0.16, { slideTo: 640, type: "sine", gain: 0.24 });
        noise(0.08, { freq: 900, gain: 0.12 });
      },
      rung: function (i, n) { tone(330 * Math.pow(1.122, i), 0.14, { type: "triangle", gain: 0.13 }); },
      chime: function () { [660, 880].forEach(function (f, i) { tone(f, 0.3, { delay: i * 0.09, type: "triangle", gain: 0.13 }); }); },
      sad: function () { [392, 370, 349, 311].forEach(function (f, i) { tone(f, 0.34, { delay: i * 0.16, type: "sawtooth", gain: 0.055 }); }); },
      whoosh: function () { noise(0.5, { freq: 900, q: 0.5, gain: 0.14 }); tone(300, 0.45, { slideTo: 620, type: "sine", gain: 0.07 }); },
      sleepy: function () { tone(523, 0.5, { slideTo: 392, type: "sine", gain: 0.1 }); tone(392, 0.6, { delay: 0.22, slideTo: 330, type: "sine", gain: 0.08 }); },
      bounce: function () { tone(700, 0.22, { slideTo: 240, type: "triangle", gain: 0.16 }); },
      win: function () {
        [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5].forEach(function (f, i) {
          tone(f, 0.5, { delay: i * 0.13, type: "triangle", gain: 0.16 });
          tone(f / 2, 0.5, { delay: i * 0.13, type: "sine", gain: 0.08 });
        });
        for (var i = 0; i < 14; i++) noise(0.06, { delay: 0.2 + Math.random() * 0.9, freq: 4000 + Math.random() * 3000, gain: 0.05, filter: "highpass" });
      },
      heartbeat: function (start) {
        if (heartbeatTimer) { clearInterval(heartbeatTimer); heartbeatTimer = null; }
        if (!start) return;
        function beat() {
          tone(58, 0.16, { type: "sine", gain: 0.5 });
          tone(52, 0.14, { delay: 0.19, type: "sine", gain: 0.36 });
        }
        beat();
        heartbeatTimer = setInterval(beat, 1150);
      }
    };
  })();

  /* ======================================================================
     Animation clock. One tween helper drives everything, so the speed
     switch, tap-to-hurry and reduced motion all apply everywhere at once.
     ====================================================================== */

  var Ease = {
    linear: function (x) { return x; },
    out: function (x) { return 1 - Math.pow(1 - x, 3); },
    inOut: function (x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; },
    in: function (x) { return x * x * x; },
    back: function (x) { var c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); },
    bounceOut: function (x) {
      var n = 7.5625, d = 2.75;
      if (x < 1 / d) return n * x * x;
      if (x < 2 / d) return n * (x -= 1.5 / d) * x + 0.75;
      if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + 0.9375;
      return n * (x -= 2.625 / d) * x + 0.984375;
    }
  };

  function tween(ms, fn, ease) {
    ease = ease || Ease.inOut;
    /* Both arguments, always: callbacks use the raw progress as well as
       the eased one, and a missing second argument turns the token's
       lift into NaN under reduced motion. */
    if (reducedMotion() || ms <= 0) { fn(1, 1); return Promise.resolve(); }
    return new Promise(function (resolve) {
      var progress = 0, last = performance.now();
      function frame(now) {
        var dt = now - last; last = now;
        progress += (dt * prefs.speed * (hurry ? 3.6 : 1)) / ms;
        var x = Math.min(1, progress);
        fn(ease(x), x);
        if (x < 1) requestAnimationFrame(frame);
        else resolve();
      }
      requestAnimationFrame(frame);
    });
  }
  function pause(ms) {
    if (reducedMotion()) return Promise.resolve();
    return tween(ms, function () {}, Ease.linear);
  }

  /* ======================================================================
     Geometry. The board is 1000 x 1000 user units whatever the screen
     does, squares included, so a square is always exactly 100 across.
     ====================================================================== */

  function squareCenter(n) {
    var board = currentBoard(), cols = board.columns || 10, tile = 1000 / cols;
    if (n <= 0) return { x: tile/2, y: 1000 - tile/3 };
    var rc = C.squareToRowCol(n, cols);
    return { x: rc.col * tile + tile/2, y: (cols - 1 - rc.row) * tile + tile/2 };
  }

  /* Where a token actually stands, including shuffling aside when both
     players share a square and waiting at the gate before the first roll. */
  function tokenHome(player, positions) {
    var pos = positions[player];
    var cols = currentBoard().columns || 10, unit = 10 / cols;
    if (pos <= 0) return { x: (player === 0 ? 34 : 92) * unit, y: 966, scale: 0.72 * unit };
    var c = squareCenter(pos);
    if (positions.length > 1 && positions[1 - player] === pos) {
      return { x: c.x + (player === 0 ? -25 : 25) * unit, y: c.y + (player === 0 ? -6 : 8), scale: 0.86 * unit };
    }
    return { x: c.x, y: c.y, scale: unit };
  }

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

  var snakeArt = {}, ladderArt = {};
  var artCounter = 0;

  function spineCurve(head, tail, seed) {
    var rnd = C.seededRandom(seed);
    var H = squareCenter(head), T = squareCenter(tail);
    var dx = T.x - H.x, dy = T.y - H.y;
    var dist = Math.hypot(dx, dy) || 1;
    var px = -dy / dist, py = dx / dist;
    var bends = clamp(Math.round(dist / 215), 1, 4);
    var amp = clamp(dist * 0.21, 42, 112) * (rnd() > 0.5 ? 1 : -1);
    var wobble = 0.82 + rnd() * 0.36;
    var pts = [];
    for (var i = 0; i <= 72; i++) {
      var t = i / 72;
      /* The sin(pi t) envelope means the body leaves the head heading
         straight for the tail and settles into the tail the same way,
         so neither end kinks. */
      var off = amp * Math.sin(Math.PI * t) * Math.sin(bends * Math.PI * t * wobble + (wobble - 1));
      pts.push({
        x: clamp(lerp(H.x, T.x, t) + px * off, 34, 966),
        y: clamp(lerp(H.y, T.y, t) + py * off, 34, 966)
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

  function buildSnake(head, tail, base, index, parent) {
    var id = "snake" + (++artCounter);
    var curve = spineCurve(head, tail, head * 131 + tail * 17 + 7);
    var maxW = clamp(30 + curve.dist / 22, 36, 58);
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
    var headScale = clamp(0.76 + maxW / 165, 0.94, 1.16);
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
      }
    };
    art.setMouth(0);
    return art;
  }

  function buildLadder(foot, top, colors, parent) {
    var A = squareCenter(foot), B = squareCenter(top);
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

  /* ======================================================================
     Rendering the board, the tokens, the die and the confetti.
     ====================================================================== */

  var tokenEls = [], tokenState = [], effectsLayer = null, tokenLayer = null;

  function currentBoard() { return (game && game.board) || C.boardById(game ? game.boardId : prefs.boardId); }
  function themeFor(board) { return THEMES[board.themeId || board.id] || THEMES.sinharaja; }
  function currentTheme() { return themeFor(currentBoard()); }

  function renderBoard() {
    var board = currentBoard(), th = themeFor(board);
    var frame = $("board-frame");
    frame.style.setProperty("--frame-a", th.frame[0]);
    frame.style.setProperty("--frame-b", th.frame[1]);
    frame.style.setProperty("--frame-c", th.frame[2]);
    frame.style.setProperty("--sky-a", th.sky[0]);
    frame.style.setProperty("--sky-b", th.sky[1]);
    frame.style.setProperty("--tile-a", th.tile[0]);
    frame.style.setProperty("--tile-b", th.tile[1]);
    frame.style.setProperty("--board-ink", th.ink);
    $("board").classList.toggle("specials-off", game ? !game.specials : !prefs.specials);
    $("board-name").textContent = boardName(board);
    $("board-mood").textContent = prefs.lang === "si" ? (board.moodSi || th.moodSi) : (board.mood || th.mood);
    $("scenery").innerHTML = scenerySVG(th);

    var squares = $("squares");
    squares.innerHTML = "";
    var cols = board.columns || 10, size = C.boardSize(board);
    squares.style.gridTemplateColumns = "repeat(" + cols + ",1fr)";
    squares.style.gridTemplateRows = "repeat(" + cols + ",1fr)";
    squares.className = "squares cols-" + cols;
    /* Fog hints: a static mist mark (not motion alone) within the hint
       radius behind an unrevealed head. */
    var hintSquares = {};
    if (board.fog && game) Object.keys(board.snakes).map(Number).forEach(function(head){
      if ((game.revealed||[]).indexOf("snake:"+head)>=0) return;
      if (game.players.some(function(p){return head-p.pos>0 && head-p.pos<=board.fog.hintRadius;})) hintSquares[head]=true;
    });
    for (var row = cols-1; row >= 0; row--) {
      for (var col = 0; col < cols; col++) {
        var n = row % 2 === 0 ? row * cols + col + 1 : row * cols + (cols - col);
        var sq = document.createElement("div");
        sq.className = "square" + ((row + col) % 2 ? " alt" : "") +
          (n === size ? " goal" : "") + (n === 1 ? " start" : "") +
          ((board.checkpoints||[]).indexOf(n)>=0 ? " camp" : "") +
          (hintSquares[n] ? " mist-hint" : "") +
          (board.routers && board.routers[n] ? " router-square" : "");
        if (board.specials[n]) sq.dataset.special = board.specials[n];
        sq.innerHTML = '<div class="tile"></div><span class="num">' + n + "</span>" +
          (n === size ? '<span class="goal-star">' + ICONS.star + "</span>" : "") +
          ((board.checkpoints||[]).indexOf(n)>=0 ? '<span class="camp-mark" aria-hidden="true">⌂</span>' : "") +
          (hintSquares[n] ? '<span class="mist-mark" aria-hidden="true">≈</span>' : "") +
          (board.specials[n]
            ? '<span class="special-badge" title="' + t("special" + board.specials[n][0].toUpperCase() + board.specials[n].slice(1) + "Name") + '">' + ICONS[board.specials[n]] + "</span>"
            : "");
        squares.appendChild(sq);
      }
    }

    var overlay = $("overlay");
    overlay.innerHTML = "";
    snakeArt = {}; ladderArt = {};
    var ladderLayer = el("g", { "class": "ladders" }, overlay);
    var snakeLayer = el("g", { "class": "snakes" }, overlay);
    tokenLayer = el("g", { "class": "tokens" }, overlay);
    effectsLayer = el("g", { "class": "effects" }, overlay);

    var revealed = game ? (game.revealed||[]) : [];
    function fogHidden(kind,n){return board.fog && revealed.indexOf(kind+":"+n)<0;}
    Object.keys(board.ladders).forEach(function (foot) {
      if (fogHidden("ladder",foot)) return;
      ladderArt[foot] = buildLadder(Number(foot), board.ladders[foot], th.ladder, ladderLayer);
    });
    if (board.routers) Object.keys(board.routers).map(Number).forEach(function(r){
      var c=squareCenter(r);
      ["odd","even"].forEach(function(k,i){
        var d=squareCenter(board.routers[r][k]);
        el("path",{d:"M"+c.x+" "+c.y+" Q"+((c.x+d.x)/2+(i?40:-40))+" "+((c.y+d.y)/2)+" "+d.x+" "+d.y,
          fill:"none",stroke:i?"#14665c":"#c98a1b","stroke-width":5,"stroke-dasharray":"2 12","stroke-linecap":"round",opacity:.8},ladderLayer);
        el("circle",{cx:d.x,cy:d.y,r:9,fill:i?"#14665c":"#c98a1b"},ladderLayer);
      });
      var g=el("g",{"class":"router-node"},snakeLayer);
      el("circle",{cx:c.x,cy:c.y,r:34,fill:"#173a3a",stroke:"#4fc3b2","stroke-width":5},g);
      el("circle",{cx:c.x,cy:c.y,r:10,fill:"#4fc3b2"},g);
      [0,90,180,270].forEach(function(a){var rad=a*Math.PI/180;
        el("path",{d:"M"+(c.x+Math.cos(rad)*14)+" "+(c.y+Math.sin(rad)*14)+" L"+(c.x+Math.cos(rad)*30)+" "+(c.y+Math.sin(rad)*30),stroke:"#4fc3b2","stroke-width":5,"stroke-linecap":"round"},g);});
      var rt=el("title",{},g); rt.textContent=(board.routerLabels&&board.routerLabels[r])||("Router "+r);
    });
    /* Longest snakes first, so a big head never buries a small neighbour. */
    Object.keys(board.snakes).map(Number)
      .sort(function (a, b) { return (b - board.snakes[b]) - (a - board.snakes[a]); })
      .filter(function(head){return !fogHidden("snake",head);})
      .forEach(function (head, i) {
        snakeArt[head] = buildSnake(head, board.snakes[head], th.snakes[i % th.snakes.length], i, snakeLayer);
        var meta = C.snakeMeta(board, head);
        snakeArt[head].meta = meta;
        var title = el("title", {}, snakeArt[head].group);
        title.textContent = (prefs.lang === "si" ? meta.nameSi : meta.name) + " · " +
          C.TEMPERAMENTS[meta.temperament][prefs.lang === "si" ? "labelSi" : "label"] + " · " + head + " → " + board.snakes[head];
      });

    buildTokens();
    describeBoard();
    updateSnakeMoods();
  }

  function describeBoard() {
    var board = currentBoard();
    function pairs(map) {
      return Object.keys(map).map(Number).sort(function (a, b) { return a - b; })
        .map(function (k) { return k + " → " + map[k]; }).join(", ");
    }
    var specials = (game ? game.specials : prefs.specials)
      ? t("boardDescSpecials", {
          list: Object.keys(board.specials).map(Number).sort(function (a, b) { return a - b; }).map(function (k) {
            var kind = board.specials[k];
            return k + " (" + t("special" + kind[0].toUpperCase() + kind.slice(1) + "Name") + ")";
          }).join(", ")
        })
      : t("boardDescClassic");
    var names = playerNames();
    var positions = game ? names.map(function (name, i) {
      return name + ": " + (game.players[i].pos ? t("onSquare", { n: game.players[i].pos }) : t("offBoard")) + ".";
    }).join(" ") : "";
    if (board.fog) {
      var rev=(game&&game.revealed)||[];
      var hint = game && Object.keys(board.snakes).map(Number).some(function(head){
        return rev.indexOf("snake:"+head)<0 && game.players.some(function(p){return head-p.pos>0&&head-p.pos<=board.fog.hintRadius;});});
      $("board-desc").textContent = boardName(board)+". "+t("fogHidden",{list:rev.length?rev.join(", "):t("fogNone")})+" "+(hint?t("fogHint")+" ":"")+positions;
      return;
    }
    $("board-desc").textContent = t("boardDesc", {
      cols: board.columns||10, board: boardName(board), snakes: Object.keys(board.snakes).map(Number).sort(function(a,b){return a-b;}).map(function(h){var m=C.snakeMeta(board,h);return (prefs.lang==="si"?m.nameSi:m.name)+" "+h+" → "+board.snakes[h];}).join(", "),
      ladders: pairs(board.ladders), specials: specials, positions: positions
    });
  }

  function buildTokens() {
    tokenEls = []; tokenState = [];
    (game ? game.players.map(function(_,i){return i;}) : [0,1]).forEach(function (player) {
      var g = el("g", { "class": "token", "data-player": player }, tokenLayer);
      var shadow = el("ellipse", { cx: 0, cy: 40, rx: 34, ry: 9, fill: "rgba(46,28,10,.32)" }, g);
      var body = el("g", { "class": "token-body" }, g);
      body.innerHTML = '<svg x="-47" y="-54" width="94" height="94" viewBox="0 0 100 100">' +
        tokenMarkup(currentTokens()[player]||"elephant", player) + "</svg>";
      tokenEls.push({ group: g, body: body, shadow: shadow });
      tokenState.push({ x: 50, y: 950, scale: 1, lift: 0, rot: 0, opacity: 1, sx: 1, sy: 1 });
    });
    if (game) snapTokens();
  }

  function applyToken(player) {
    var s = tokenState[player], e = tokenEls[player];
    if (!e) return;
    e.group.setAttribute("transform", "translate(" + s.x + " " + s.y + ") scale(" + s.scale + ")");
    e.group.setAttribute("opacity", s.opacity);
    e.body.setAttribute("transform",
      "translate(0 " + (-s.lift) + ") rotate(" + s.rot + " 0 -6) translate(0 40) scale(" + s.sx + " " + s.sy + ") translate(0 -40)");
    var air = clamp(s.lift / 90, 0, 1);
    e.shadow.setAttribute("rx", 34 * (1 - air * 0.45));
    e.shadow.setAttribute("opacity", 1 - air * 0.55);
  }

  function setToken(player, values) {
    Object.assign(tokenState[player], values);
    applyToken(player);
  }

  function snapTokens() {
    var positions = game.players.map(function (p) { return p.pos; });
    game.players.forEach(function (_, player) {
      var home = tokenHome(player, positions);
      setToken(player, { x: home.x, y: home.y, scale: home.scale, lift: 0, rot: 0, opacity: 1, sx: 1, sy: 1 });
    });
    raiseToken(game.current);
  }
  function raiseToken(player) {
    if (tokenLayer && tokenEls[player]) tokenLayer.appendChild(tokenEls[player].group);
  }

  /* Snakes notice you coming. Within six squares of a head — either
     player, counting the squares they'd actually walk — it opens its
     eyes and starts flicking its tongue. */
  function updateSnakeMoods() {
    if (!game) return;
    Object.keys(snakeArt).forEach(function (head) {
      var art = snakeArt[head];
      if (art.group.classList.contains("eating")) return;
      var awake = game.players.some(function (p) {
        var wake = art.meta ? C.TEMPERAMENTS[art.meta.temperament].wake : 6; return p.pos > 0 && head - p.pos > 0 && head - p.pos <= wake;
      });
      art.group.classList.toggle("awake", awake);
    });
  }

  /* ------------------------------- the die ------------------------------ */

  var PIPS = {
    1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8]
  };
  var FACE_ROTATION = { 1: [0, 0], 6: [0, 180], 3: [0, -90], 4: [0, 90], 2: [-90, 0], 5: [90, 0] };
  var diceRotation = { x: -18, y: 24 };

  function buildDice() {
    var cube = $("dice");
    cube.innerHTML = "";
    [1, 2, 3, 4, 5, 6].forEach(function (face) {
      var f = document.createElement("div");
      f.className = "face face-" + face;
      for (var i = 0; i < 9; i++) {
        var pip = document.createElement("span");
        pip.className = "pip" + (PIPS[face].indexOf(i) === -1 ? " off" : "") + (face === 1 ? " red" : "");
        f.appendChild(pip);
      }
      cube.appendChild(f);
    });
    setDice(-18, 24, 0);
  }
  function setDice(rx, ry, lift) {
    $("dice").style.transform =
      "translateY(" + (-lift) + "px) rotateX(" + rx + "deg) rotateY(" + ry + "deg)";
    var shadow = $("dice-shadow");
    var air = clamp(lift / 60, 0, 1);
    shadow.style.transform = "scale(" + (1 - air * 0.45) + ")";
    shadow.style.opacity = 1 - air * 0.6;
  }

  /* The tumble lands on the face the engine actually rolled. The cube
     keeps spinning forwards from wherever it stopped last time, which
     is why there's no visible reset between throws. */
  function throwDice(die) {
    var base = FACE_ROTATION[die];
    function target(current, want, minSpin) {
      var v = want;
      while (v < current + minSpin) v += 360;
      return v;
    }
    var fromX = diceRotation.x, fromY = diceRotation.y;
    var toX = target(fromX, base[0], 540 + Math.random() * 180);
    var toY = target(fromY, base[1], 360 + Math.random() * 240);
    diceRotation = { x: toX, y: toY };
    Sound.dice();
    if (reducedMotion()) { setDice(toX, toY, 0); return Promise.resolve(); }
    return tween(820, function (eased, x) {
      var bounce = Math.abs(Math.sin(Math.PI * 3.2 * x)) * 54 * Math.pow(1 - x, 1.25);
      setDice(lerp(fromX, toX, eased), lerp(fromY, toY, eased), x >= 1 ? 0 : bounce + 8 * (1 - x));
    }, function (x) { return 1 - Math.pow(1 - x, 2.6); }).then(function () {
      /* A little settle, because real dice don't stop dead. */
      return tween(190, function (e, x) {
        setDice(toX + Math.sin(x * Math.PI * 2) * 3.4 * (1 - x), toY + Math.cos(x * Math.PI * 2) * 2.6 * (1 - x), 0);
      }, Ease.linear);
    }).then(function () { setDice(toX, toY, 0); });
  }

  /* ------------------------------ confetti ------------------------------ */

  function confetti() {
    if (reducedMotion()) return;
    var canvas = $("confetti"), board = $("board");
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = board.clientWidth * dpr;
    canvas.height = board.clientHeight * dpr;
    var ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);
    var W = board.clientWidth, H = board.clientHeight;
    var th = currentTheme();
    var colors = th.snakes.concat(["#e3ac3e", "#fdf3dc", "#c23b2e", "#14665c"]);
    var pieces = [];
    for (var i = 0; i < 170; i++) {
      var fromLeft = i % 2 === 0;
      pieces.push({
        x: fromLeft ? W * 0.12 : W * 0.88, y: H * 0.96,
        vx: (fromLeft ? 1 : -1) * (1 + Math.random() * 5.5) * W / 620,
        vy: -(9 + Math.random() * 8) * H / 620,
        w: 5 + Math.random() * 7, h: 3 + Math.random() * 6,
        rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.34,
        color: colors[i % colors.length], round: Math.random() < 0.28,
        delay: Math.random() * 26
      });
    }
    var frame = 0;
    (function draw() {
      ctx.clearRect(0, 0, W, H);
      var alive = false;
      pieces.forEach(function (p) {
        if (frame < p.delay) { alive = true; return; }
        p.vy += 0.24 * H / 620; p.vx *= 0.992; p.vy *= 0.994;
        p.x += p.vx + Math.sin((frame + p.delay) * 0.14) * 1.1;
        p.y += p.vy; p.rot += p.vr;
        if (p.y < H + 30) alive = true;
        ctx.save();
        ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.globalAlpha = clamp(1.6 - frame / 190, 0, 1);
        ctx.fillStyle = p.color;
        if (p.round) { ctx.beginPath(); ctx.arc(0, 0, p.w / 2, 0, 7); ctx.fill(); }
        else ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(frame * 0.1 + p.delay)) + 1.4);
        ctx.restore();
      });
      frame++;
      if (alive && frame < 300) requestAnimationFrame(draw);
      else ctx.clearRect(0, 0, W, H);
    })();
  }

  /* -------------------------- speech and log ---------------------------- */

  var lastAgentLine = null;
  function say(text) {
    /* Quiet means quiet: no bubble at all. It doesn't touch prefs.sound —
       the die's own toggle still decides whether anything makes a noise. */
    if (prefs.agentQuiet || !text) return;
    var bubble = $("speech");
    /* The bubble lives in the play dock now, not over the starting
       squares, so it doesn't need to vanish on a timer. Staying until
       the next line is kinder in every way: nobody races a 3.4-second
       clock to read it, and the die below it doesn't jump up and down
       the screen each time the Site Agent has an opinion. A new game,
       a language change or the Quiet toggle still clears it. */
    bubble.hidden = false; /* unhide before writing, so the live region announces it */
    $("speech-avatar").innerHTML = tokenSVG(currentTokens()[1]||prefs.tokens[1], 1);
    $("speech-text").innerHTML = '<span class="who">Site Agent</span> ' +
      text.replace(/[&<>]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]; });
    bubble.classList.remove("show");
    void bubble.offsetWidth; /* let a fresh line arrive, not just swap */
    bubble.classList.add("show");
  }
  function agentSays(kind, chance) {
    if (!agentPresent()) return;
    if (chance !== undefined && Math.random() > chance) return;
    var pool = LINES[kind][prefs.lang] || LINES[kind].en;
    /* Never the same line twice in a row when there's a choice. */
    var options = pool.length > 1 ? pool.filter(function (x) { return x !== lastAgentLine; }) : pool;
    lastAgentLine = options[Math.floor(Math.random() * options.length)];
    say(lastAgentLine);
  }

  function announce(text) {
    var a = $("announcer");
    a.textContent = "";
    setTimeout(function () { a.textContent = text; }, 40);
  }
  function addLog(player, text) {
    logEntries.unshift({ player: player, text: text });
    logEntries = logEntries.slice(0, 40);
    renderLog();
  }
  function renderLog() {
    var log = $("log");
    log.innerHTML = logEntries.map(function (e) {
      return '<li><span class="log-token">' + tokenSVG(currentTokens()[e.player]||"elephant", e.player) +
        "</span><span>" + e.text.replace(/[&<>]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]; }) + "</span></li>";
    }).join("");
    $("log-empty").hidden = logEntries.length > 0;
  }

  /* ======================================================================
     Moving tokens, and the swallow.

     Every animation runs through tween(), so reduced motion collapses
     the lot into an instant move with the same announcement. Sounds are
     triggered by the choreography rather than the clock, which keeps a
     hurried animation from turning into a drum solo.
     ====================================================================== */

  function moveToken(player, to, ms, opts) {
    opts = opts || {};
    var s = tokenState[player];
    var from = { x: s.x, y: s.y, scale: s.scale, rot: s.rot, opacity: s.opacity };
    var height = opts.height === undefined ? 46 : opts.height;
    return tween(ms, function (e, x) {
      setToken(player, {
        x: lerp(from.x, to.x, e),
        y: lerp(from.y, to.y, e),
        scale: to.scale === undefined ? from.scale : lerp(from.scale, to.scale, e),
        rot: to.rot === undefined ? from.rot : lerp(from.rot, to.rot, e),
        opacity: to.opacity === undefined ? from.opacity : lerp(from.opacity, to.opacity, e),
        lift: Math.sin(Math.PI * x) * height,
        sx: 1 - Math.sin(Math.PI * x) * 0.06,
        sy: 1 + Math.sin(Math.PI * x) * 0.08
      });
    }, opts.ease || Ease.inOut).then(function () {
      setToken(player, { lift: 0, sx: 1, sy: 1 });
    });
  }

  function squash(player, amount) {
    if (reducedMotion()) return Promise.resolve();
    return tween(300, function (e, x) {
      var k = Math.sin(Math.PI * x) * (amount || 0.22) * Math.cos(x * Math.PI * 1.6);
      setToken(player, { sx: 1 + k, sy: 1 - k });
    }, Ease.linear).then(function () { setToken(player, { sx: 1, sy: 1 }); });
  }

  function ringEffect(x, y, color) {
    if (reducedMotion()) return Promise.resolve();
    var ring = el("circle", { cx: x, cy: y, r: 18, fill: "none", stroke: color, "stroke-width": 7, opacity: .95 }, effectsLayer);
    var ring2 = el("circle", { cx: x, cy: y, r: 10, fill: "none", stroke: color, "stroke-width": 4, opacity: .8 }, effectsLayer);
    return tween(620, function (e, x2) {
      ring.setAttribute("r", 18 + e * 72); ring.setAttribute("opacity", .95 * (1 - x2));
      ring2.setAttribute("r", 10 + e * 46); ring2.setAttribute("opacity", .8 * (1 - x2));
    }, Ease.out).then(function () { ring.remove(); ring2.remove(); });
  }

  function sparkles(x, y, color) {
    if (reducedMotion()) return;
    var bits = [];
    for (var i = 0; i < 12; i++) {
      var a = i / 12 * Math.PI * 2;
      bits.push({ e: el("circle", { cx: x, cy: y, r: 5 + (i % 3) * 2, fill: color }, effectsLayer), a: a, d: 58 + (i % 4) * 16 });
    }
    tween(640, function (e, x2) {
      bits.forEach(function (b) {
        b.e.setAttribute("cx", x + Math.cos(b.a) * b.d * e);
        b.e.setAttribute("cy", y + Math.sin(b.a) * b.d * e - 26 * e + 40 * x2 * x2);
        b.e.setAttribute("opacity", 1 - x2);
      });
    }, Ease.out).then(function () { bits.forEach(function (b) { b.e.remove(); }); });
  }

  /* Dizzy stars, for somebody who has just been through a snake. */
  function dizzy(player) {
    if (reducedMotion()) return Promise.resolve();
    var s = tokenState[player];
    var stars = [];
    for (var i = 0; i < 3; i++) {
      var g = el("g", { fill: "#e3ac3e", stroke: "#a8741a", "stroke-width": 1.6 }, effectsLayer);
      g.innerHTML = '<path d="M0 -15 L4.4 -5 L15 -4 L7 3 L9.6 14 L0 8 L-9.6 14 L-7 3 L-15 -4 L-4.4 -5Z"/>';
      stars.push(g);
    }
    return tween(950, function (e, x) {
      stars.forEach(function (g, i) {
        var a = x * Math.PI * 4 + i * 2.09;
        g.setAttribute("transform", "translate(" + (s.x + Math.cos(a) * 46) + " " + (s.y - 74 + Math.sin(a) * 13) + ") rotate(" + (x * 360 + i * 60) + ") scale(" + (0.75 + Math.sin(a) * 0.25) + ")");
        g.setAttribute("opacity", x < 0.12 ? x / 0.12 : clamp((1 - x) * 3, 0, 1));
      });
      setToken(player, { rot: Math.sin(x * Math.PI * 5) * 9 * (1 - x) });
    }, Ease.linear).then(function () {
      stars.forEach(function (g) { g.remove(); });
      setToken(player, { rot: 0 });
    });
  }

  function zzzEffect(player) {
    if (reducedMotion()) return Promise.resolve();
    var s = tokenState[player];
    var bits = [0, 1, 2].map(function (i) {
      var txt = el("text", {
        x: s.x + 26 + i * 20, y: s.y - 60, "font-size": 26 + i * 10,
        fill: "#4a4d8a", "font-family": "Georgia,serif", "font-weight": "700"
      }, effectsLayer);
      txt.textContent = "z";
      return txt;
    });
    return tween(900, function (e, x) {
      bits.forEach(function (b, i) {
        var local = clamp((x - i * 0.16) / 0.68, 0, 1);
        b.setAttribute("y", s.y - 60 - local * 58);
        b.setAttribute("opacity", Math.sin(local * Math.PI));
      });
    }, Ease.linear).then(function () { bits.forEach(function (b) { b.remove(); }); });
  }

  /* Walking the squares, one hop each. */
  function animatePath(player, path, positions, bounced) {
    var chain = Promise.resolve();
    path.forEach(function (square, i) {
      chain = chain.then(function () {
        var last = i === path.length - 1;
        var dest = last ? tokenHome(player, positions) : squareCenter(square);
        if (!reducedMotion()) Sound.step(i);
        if (bounced && square === C.boardSize(currentBoard()) && !reducedMotion()) {
          Sound.bounce();
          var c = squareCenter(C.boardSize(currentBoard()));
          ringEffect(c.x, c.y, "#e3ac3e");
        }
        return moveToken(player, { x: dest.x, y: dest.y, scale: dest.scale || 1 }, last ? 230 : 195,
          { height: last ? 58 : 46, ease: Ease.inOut });
      });
    });
    return chain.then(function () { return squash(player, 0.16); });
  }

  function animateLadder(player, foot, positions) {
    var art = ladderArt[foot];
    if (!art || reducedMotion()) { snapToHome(player, positions); return Promise.resolve(); }
    var chain = pause(140);
    art.rungs.forEach(function (rung, i) {
      chain = chain.then(function () {
        Sound.rung(i, art.rungs.length);
        return moveToken(player, { x: rung.x, y: rung.y - 8, scale: 0.96 }, i === 0 ? 170 : 150,
          { height: 26, ease: Ease.out });
      }).then(function () { return pause(38); });
    });
    return chain.then(function () {
      var home = tokenHome(player, positions);
      Sound.chime();
      sparkles(home.x, home.y - 30, "#e3ac3e");
      return moveToken(player, home, 280, { height: 74, ease: Ease.out });
    }).then(function () { return squash(player, 0.2); });
  }

  function snapToHome(player, positions) {
    var home = tokenHome(player, positions);
    setToken(player, { x: home.x, y: home.y, scale: home.scale, lift: 0, rot: 0, opacity: 1, sx: 1, sy: 1 });
  }

  /*
   * The centrepiece. The snake wakes, the token startles back in front
   * of it, the jaw drops and the cranium rears, the token gets drawn in
   * shrinking, the mouth snaps shut — and then you watch the bulge work
   * its way down the whole body, token faintly visible inside it, until
   * the tail spits out a very dizzy player.
   */
  function animateSwallow(player, head, positions) {
    var art = snakeArt[head];
    if (!art || reducedMotion()) {
      snapToHome(player, positions);
      return Promise.resolve();
    }
    art.group.parentNode.appendChild(art.group);   /* this snake, front and centre */
    art.group.classList.add("awake", "eating");
    raiseToken(player);
    var temper = art.meta ? C.TEMPERAMENTS[art.meta.temperament] : {pace:1,hiss:1};
    Sound.hiss(temper.hiss);

    var facing = art.facing();
    var startle = {
      x: clamp(art.H.x + facing.x * 104, 62, 938),
      y: clamp(art.H.y + facing.y * 104, 66, 934),
      scale: 1
    };

    return pause(240)
      .then(function () {
        /* Oh no. Oh no no no. */
        return moveToken(player, Object.assign({ rot: facing.x > 0 ? -12 : 12 }, startle), 300,
          { height: 66, ease: Ease.out });
      })
      .then(function () {
        /* The jaw drops, the head rears, and the token trembles. */
        Sound.hiss();
        var baseX = tokenState[player].x;
        return tween(460, function (e, x) {
          art.setMouth(e);
          setToken(player, { x: baseX + Math.sin(x * 46) * 3.4 * x, rot: Math.sin(x * 40) * 5 * x });
        }, Ease.back);
      })
      .then(function () { return pause(150); })
      .then(function () {
        /* In it goes. */
        var mouth = art.mouthPoint();
        return tween(470, function (e, x) {
          var s = tokenState[player];
          setToken(player, {
            x: lerp(startle.x, mouth.x, e),
            y: lerp(startle.y, mouth.y + 6, e) - Math.sin(x * Math.PI) * 16,
            scale: lerp(1, 0.3, Math.pow(e, 1.4)),
            rot: lerp(0, facing.x > 0 ? 34 : -34, e),
            lift: 0, sx: 1 - e * 0.16, sy: 1 + e * 0.2
          });
          art.setMouth(1 - Math.max(0, x - 0.82) * 2.2);
        }, Ease.in);
      })
      .then(function () {
        Sound.gulp();
        setToken(player, { opacity: 0, scale: 0.2, sx: 1, sy: 1 });
        return tween(170, function (e) { art.setMouth(0.6 * (1 - e)); }, Ease.out);
      })
      .then(function () {
        /* One satisfied gulp of the head before the journey starts. */
        return tween(300, function (e, x) {
          art.setMouth(Math.sin(x * Math.PI) * 0.14);
          art.setBulge(0.015, Math.sin(clamp(x, 0, 1) * Math.PI / 2));
        }, Ease.linear);
      })
      .then(function () {
        /* Down the body, peristalsis and all. */
        var boardNow=currentBoard(), dest=positions[player];
        var endT = dest>boardNow.snakes[head] ? Math.max(.25,Math.min(.92,(head-dest)/Math.max(1,head-boardNow.snakes[head]))) : 0.975;
        art._endT=endT;
        var duration = clamp((620 + art.length * 0.95 * endT) * temper.pace, 650, 2100);
        var lastPulse = -1;
        return tween(duration, function (e, x) {
          var tt = lerp(0.015, art._endT||0.975, e);
          var pulse = 1 + Math.sin(x * Math.PI * 7) * 0.09;
          art.setBulge(tt, pulse * (tt > 0.93 ? 1 - (tt - 0.93) * 5 : 1));
          var p = art.pointAt(tt);
          setToken(player, {
            x: p.x, y: p.y + 4, scale: 0.6, opacity: 0.52,
            rot: Math.sin(x * Math.PI * 7) * 13, lift: 0,
            sx: 1 + Math.sin(x * Math.PI * 7) * 0.1, sy: 1 - Math.sin(x * Math.PI * 7) * 0.1
          });
          var beat = Math.floor(x * 7);
          if (beat !== lastPulse) { lastPulse = beat; Sound.travel(); }
        }, Ease.inOut);
      })
      .then(function () {
        /* And out the tail. */
        art.setBulge(null);
        Sound.pop();
        var home = tokenHome(player, positions);
        var tip = art.pointAt(art._endT||1);
        setToken(player, { x: tip.x, y: tip.y, scale: 0.42, opacity: 1, rot: 0 });
        sparkles(tip.x, tip.y, shade(art.base, 0.2));
        return moveToken(player, home, 460, { height: 96, ease: Ease.out });
      })
      .then(function () { return squash(player, 0.3); })
      .then(function () {
        art.group.classList.remove("eating", "awake");
        art.setMouth(0);
        return dizzy(player);
      });
  }

  function animateSwap(a, b, positions) {
    if (reducedMotion()) { snapToHome(a, positions); snapToHome(b, positions); return Promise.resolve(); }
    Sound.whoosh();
    return Promise.all([
      moveToken(a, tokenHome(a, positions), 760, { height: 150, ease: Ease.inOut }),
      moveToken(b, tokenHome(b, positions), 760, { height: 60, ease: Ease.inOut })
    ]).then(function () {
      return Promise.all([squash(a, 0.18), squash(b, 0.18)]);
    });
  }

  function animateReturn(player, positions) {
    if (reducedMotion()) { snapToHome(player, positions); return Promise.resolve(); }
    return moveToken(player, tokenHome(player, positions), 720, { height: 110, ease: Ease.inOut })
      .then(function () { return squash(player, 0.24); });
  }

  /* ======================================================================
     Game flow. Roll the die, hand it to the engine, animate what the
     engine decided, then let the Site Agent have its turn if it's owed one.
     ====================================================================== */

  function describeEvents(events, names) {
    var parts = [];
    events.forEach(function (ev) {
      var name = names[ev.player];
      if (ev.type === "roll") parts.push(t("aRolled", { name: name, die: ev.die }));
      else if (ev.type === "move") {
        if (ev.bounced) parts.push(t("aBounced", { name: name, to: ev.to, size: C.boardSize(currentBoard()) }));
        else if (ev.from === 0) parts.push(t("aEntered", { name: name, to: ev.to }));
        else parts.push(t("aMoved", { name: name, from: ev.from, to: ev.to }));
      }
      else if (ev.type === "snake") { var sm=C.snakeMeta(currentBoard(),ev.from); parts.push(t("aSnake", { snake: prefs.lang==="si"?sm.nameSi:sm.name, name: name, from: ev.from, to: ev.to }));
        if(sm.teaching)parts.push(prefs.lang==="si"?sm.teachingSi:sm.teaching);
        if(ev.caught)parts.push(t("aCamp",{to:ev.to})); }
      else if (ev.type === "ladder") { parts.push(t("aLadder", { name: name, from: ev.from, to: ev.to }));
        var ll=currentBoard().ladderLabels&&currentBoard().ladderLabels[ev.from];
        if(ll&&typeof ll==="object")parts.push((prefs.lang==="si"?ll.labelSi:ll.label)+". "+(prefs.lang==="si"?ll.teachingSi:ll.teaching)); }
      else if (ev.type === "router") parts.push(t("aRouter",{name:name,from:ev.from,to:ev.to,die:ev.die,
        parity:prefs.lang==="si"?(ev.parity==="odd"?"ඔත්තේ":"ඉරට්ටේ"):ev.parity,
        teaching:(currentBoard().routerLabels&&currentBoard().routerLabels[ev.from])||""}));
      else if (ev.type === "current") parts.push(t("aCurrent",{name:name,from:ev.from,to:ev.to,season:ev.season}));
      else if (ev.type === "special") {
        if (ev.kind === "again") parts.push(t("aAgain", { at: ev.at }));
        else if (ev.kind === "miss") parts.push(t("aMissSquare", { name: name, at: ev.at }));
        else if (ev.noop) parts.push(t("aSwapNoop", { at: ev.at }));
        else parts.push(t("aSwap", { name: name, at: ev.at, to: ev.to, other: names[ev.other], otherTo: ev.otherTo }));
      }
      else if (ev.type === "extra" && ev.reason === "six") parts.push(t("aSix", { name: name }));
      else if (ev.type === "forfeit") {
        var mine = ev.restored.filter(function (r) { return r.player === ev.player; })[0];
        parts.push(t("aForfeit", { name: name, to: mine ? mine.to : 0 }));
      }
      else if (ev.type === "missTurn") parts.push(t("aMissTurn", { name: name }));
      else if (ev.type === "win") parts.push(t("aWin", { name: name, size: C.boardSize(currentBoard()) }));
    });
    return parts;
  }

  /* Animate one roll's worth of events, keeping a local picture of where
     everybody stands so shared squares shuffle aside at the right moment. */
  function animateEvents(events, positions) {
    var chain = Promise.resolve();
    events.forEach(function (ev) {
      if (ev.type === "move") {
        chain = chain.then(function () {
          positions[ev.player] = ev.to;
          raiseToken(ev.player);
          updatePlayers(positions);
          return animatePath(ev.player, ev.path, positions, ev.bounced);
        });
      } else if (ev.type === "snake" || ev.type === "ladder") {
        chain = chain.then(function () {
          if (currentBoard().fog && ((ev.type==="snake"&&!snakeArt[ev.from])||(ev.type==="ladder"&&!ladderArt[ev.from]))) {
            var keep=positions.slice(); renderBoard();
            game.players.forEach(function(_,i){var h=tokenHome(i,keep);setToken(i,{x:h.x,y:h.y,scale:h.scale,opacity:1});});
          }
          positions[ev.player] = ev.to;
          return ev.type==="snake" ? animateSwallow(ev.player, ev.from, positions) : animateLadder(ev.player, ev.from, positions);
        }).then(function () { updatePlayers(positions); });
      } else if (ev.type === "router" || ev.type === "current") {
        chain = chain.then(function () {
          positions[ev.player]=ev.to;
          var c=squareCenter(ev.from); Sound.chime(); ringEffect(c.x,c.y,"#14665c");
          if (reducedMotion()) { snapToHome(ev.player,positions); return Promise.resolve(); }
          return pause(280).then(function(){return moveToken(ev.player,tokenHome(ev.player,positions),620,{height:90,ease:Ease.inOut});});
        }).then(function () { updatePlayers(positions); });
      } else if (ev.type === "special") {
        chain = chain.then(function () {
          var c = squareCenter(ev.at);
          if (ev.kind === "again") {
            Sound.chime();
            return ringEffect(c.x, c.y, "#2e6b45");
          }
          if (ev.kind === "miss") {
            Sound.sleepy();
            return zzzEffect(ev.player);
          }
          if (ev.kind === "swap" && !ev.noop) {
            positions[ev.player] = ev.to;
            positions[ev.other] = ev.otherTo;
            ringEffect(c.x, c.y, "#a44d1c");
            return animateSwap(ev.player, ev.other, positions);
          }
          return pause(160);
        }).then(function () { updatePlayers(positions); });
      } else if (ev.type === "forfeit") {
        chain = chain.then(function () {
          Sound.sad();
          ev.restored.forEach(function (r) { positions[r.player] = r.to; });
          return pause(420).then(function () {
            return Promise.all(ev.restored.map(function (r) { return animateReturn(r.player, positions); }));
          });
        }).then(function () { updatePlayers(positions); });
      } else if (ev.type === "missTurn") {
        chain = chain.then(function () {
          Sound.sleepy();
          return zzzEffect(ev.player);
        });
      } else if (ev.type === "extra" && ev.reason === "six") {
        chain = chain.then(function () {
          Sound.chime();
          var s = tokenState[ev.player];
          sparkles(s.x, s.y - 40, "#e3ac3e");
          return pause(240);
        });
      }
    });
    return chain;
  }

  /* The Site Agent comments on what just happened — sometimes. */
  function commentOn(events, beforePositions) {
    if (!agentPresent()) return;
    if (agentMemory && window.SnakesPersonality && beforePositions) {
      var choice = window.SnakesPersonality.choose(agentMemory, events, beforePositions,
        game.players.map(function(p){return p.pos;}),
        function(head){return C.snakeMeta(currentBoard(),head);});
      if (choice) {
        say(window.SnakesPersonality.render(choice, prefs.lang, function(temp,lang){
          var x=C.TEMPERAMENTS[temp]||C.TEMPERAMENTS.patient; return lang==="si"?x.labelSi:x.label;
        }));
        return;
      }
      if (session && session.kind === "daily") return; /* daily commentary is memory-led only */
    }
    var has = function (type, player) {
      return events.some(function (e) { return e.type === type && (player === undefined || e.player === player); });
    };
    var move = events.filter(function (e) { return e.type === "move"; })[0];
    if (has("win", 1)) return agentSays("win");
    if (has("win", 0)) return agentSays("lose");
    if (has("forfeit")) return agentSays("threeSixes");
    if (has("snake", 1)) return agentSays("snakeSelf", 0.92);
    if (has("snake", 0)) return agentSays("snakeHuman", 0.85);
    if (move && move.bounced) return agentSays(move.player === 1 ? "bounceSelf" : "bounceHuman", 0.9);
    if (events.some(function (e) { return e.type === "special" && e.kind === "swap" && !e.noop; })) return agentSays("swap", 0.85);
    if (has("ladder", 1)) return agentSays("ladderSelf", 0.55);
    if (has("ladder", 0)) return agentSays("ladderHuman", 0.55);
    if (game && game.winner === null) {
      if (game.players[1] && game.players[1].pos >= C.boardSize(currentBoard())-9 && move && move.player === 1) return agentSays("nearWinSelf", 0.7);
      if (game.players[0].pos >= C.boardSize(currentBoard())-9 && move && move.player === 0) return agentSays("nearWinHuman", 0.7);
    }
    agentSays("idle", 0.045);
  }

  function persistGame() {
    if (session) { store.prefs = prefs; saveStore(); return; }
    store.saved = (game && game.winner === null && game.totalRolls > 0)
      ? { state: game, mode: prefs.mode, tokens: prefs.tokens.slice(), log: logEntries.slice(0, 24), at: Date.now() }
      : null;
    store.prefs = prefs;
    saveStore();
  }

  function doRoll(forcedDie) {
    if (busy || !game || game.winner !== null) return Promise.resolve();
    if (!forcedDie && session && session.kind !== "replay" && session.localPlayer != null && game.current !== session.localPlayer) return Promise.resolve();
    if (!forcedDie && session && session.dicePairs) {
      var pair = session.dicePairs[game.totalRolls];
      if (!pair) { updateControls(); return Promise.resolve(); }
      return window.SnakesModes.chooseDie(pair, C.choiceOptions(game, pair)).then(function(die){
        return die ? doRoll(die) : Promise.resolve();
      });
    }
    if (!forcedDie && game.rules === "choice") {
      var dice = [C.rollDie(), C.rollDie()];
      if (isAgentTurn()) return doRoll(C.bestChoice(game, dice));
      if (window.SnakesModes && window.SnakesModes.chooseDie) {
        return window.SnakesModes.chooseDie(dice, C.choiceOptions(game, dice)).then(function(die){
          return die ? doRoll(die) : Promise.resolve();
        });
      }
      return doRoll(dice[0]);
    }
    busy = true; hurry = false;
    clearTimeout(idleTimer);
    updateControls();
    var die = forcedDie || (session && session.dice ? session.dice() : C.rollDie());
    var positions = game.players.map(function (p) { return p.pos; });
    var positionsBefore = positions.slice();
    var roller = game.current;

    return throwDice(die).then(function () {
      var result = C.applyRoll(game, die);
      game = result.state;
      var names = playerNames();
      var sentences = describeEvents(result.events, names);
      return animateEvents(result.events, positions).then(function () {
        if (currentBoard().fog) renderBoard();
        snapTokens();
        updatePlayers();
        updateSnakeMoods();
        updateTension();
        describeBoard();
        var text = sentences.join(" ");
        addLog(roller, text);
        announce(text + " " + statusText());
        commentOn(result.events, positionsBefore);
        persistGame();
        busy = false; hurry = false;
        updateControls();
        if (session && session.onRoll) { session.onRoll(result.events); updateControls(); }
        if (game.winner !== null) { finishGame(); return; }
        if (!(session && session.suppressAgent)) scheduleAgent();
        scheduleIdle();
      });
    });
  }

  function scheduleAgent() {
    if (!isAgentTurn() || game.winner !== null) return;
    busy = true;
    updateControls();
    setTimeout(function () {
      busy = false;
      doRoll();
    }, reducedMotion() ? 350 : 780 / prefs.speed);
  }

  function scheduleIdle() {
    clearTimeout(idleTimer);
    if (!agentPresent()) return;
    idleTimer = setTimeout(function () {
      if (!busy && game && game.winner === null && game.totalRolls > 2) agentSays("idle", 0.75);
    }, 26000);
  }

  function finishGame() {
    var board = currentBoard(), names = playerNames(), winner = game.winner;
    var p = game.players[winner];
    Sound.win();
    Sound.heartbeat(false);
    $("board-frame").classList.remove("tense");
    confetti();
    setTimeout(confetti, 900);

    /* Scoreboard: the Human-vs-Agent rivalry is the headline, two-human
       games get their own count so they don't muddy it. */
    var entry = store.score.boards[board.id] || { games: 0, human: 0, agent: 0 };
    var sessionResult = session && session.onFinish ? session.onFinish() : null;
    if (session && !session.score) {
      /* daily/link/replay/tournament keep their own records */
    } else if (prefs.mode === "duo" && !session) {
      store.score.duo += 1;
    } else {
      store.score.games += 1;
      entry.games += 1;
      if (winner === 0) { store.score.human += 1; entry.human += 1; }
      else { store.score.agent += 1; entry.agent += 1; }
      store.score.boards[board.id] = entry;
    }
    if (!session) store.saved = null;
    saveStore();
    renderScoreboard();
    if (session && session.suppressWin) { updatePlayers(); updateControls(); return; }

    $("win-title").textContent = (sessionResult && sessionResult.title) || (session || prefs.mode === "duo"
      ? t("winTitleDuo", { name: names[winner] })
      : t(winner === 0 ? "winTitleHuman" : "winTitleAgent"));
    var counts = {
      name: names[winner], board: boardName(board), size: C.boardSize(board),
      rolls: counted("Rolls", p.rolls),
      snakesMet: counted("SnakesMet", p.snakes),
      laddersMet: counted("LaddersMet", p.ladders),
      snakes: counted("Snakes", p.snakes),
      ladders: counted("Ladders", p.ladders)
    };
    $("win-detail").textContent = (sessionResult && sessionResult.detail) || t("winDetail", counts);
    lastShareText = (sessionResult && sessionResult.share) || t((session || prefs.mode === "duo") ? "shareTextDuo" : winner === 0 ? "shareTextHuman" : "shareTextAgent", counts);
    if (window.SnakesModes) window.SnakesModes.rememberReplay();
    $("win-share-preview").textContent = lastShareText;
    $("win-copied").textContent = "";
    $("win-share").hidden = !navigator.share;
    var allBoards = C.BOARDS.concat(C.NEW_BOARDS, C.SEASONAL_BOARDS);
    var idx = allBoards.findIndex(function (b) { return b.id === board.id; });
    $("win-next").hidden = !!session || idx < 0 || idx >= allBoards.length - 1;
    setTimeout(function () {
      $("win-banner").hidden = false;
      $("win-again").focus({ preventScroll: true });
    }, reducedMotion() ? 60 : 760);
    updatePlayers();
    updateControls();
  }

  function newGame(boardId, options) {
    options = options || {};
    session = null;
    if (window.SnakesModes) window.SnakesModes.sessionChanged();
    prefs.boardId = boardId || prefs.boardId;
    game = C.createGame({ boardId: prefs.boardId, specials: prefs.specials });
    logEntries = [];
    busy = false; hurry = false;
    $("win-banner").hidden = true;
    $("speech").hidden = true;
    renderBoard();
    renderLog();
    renderPicker();
    updatePlayers();
    updateControls();
    updateTension();
    persistGame();
    announce(t("aNewGame", { board: boardName(currentBoard()), name: playerNames()[0] }));
    resetAgentMemory();
    if (!options.quiet) agentSays("start", 0.8);
  }

  /* The small explicit interface modes.js talks through. It can start a
     session or show a state; it cannot reach into animation internals. */
  function startSession(opts) {
    session = opts;
    game = opts.state || C.createGame({ board: opts.board, boardId: opts.boardId,
      playerCount: opts.playerCount || 2, specials: opts.specials !== false, rules: opts.rules });
    if (game.board && C.findBoard(game.boardId) && !opts.board) prefs.boardId = game.boardId;
    logEntries = opts.log || [];
    busy = false; hurry = false;
    $("win-banner").hidden = true; $("speech").hidden = true; $("resume-banner").hidden = true;
    renderBoard(); renderLog(); renderPicker(); updatePlayers(); updateControls(); updateTension();
    resetAgentMemory();
    if (window.SnakesModes) window.SnakesModes.sessionChanged();
    announce((opts.announce || statusText()));
    if (opts.scroll !== false) $("board-frame").scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "center" });
    if (isAgentTurn() && !opts.suppressAgent) scheduleAgent();
  }
  function showState(state) {
    game = state; busy = false;
    $("win-banner").hidden = true;
    renderBoard(); updatePlayers(); updateControls(); updateTension(); describeBoard();
  }
  function playRolls(rolls) {
    var chain = Promise.resolve();
    (rolls || []).forEach(function(die){ chain = chain.then(function(){ return doRoll(die); }); });
    return chain;
  }

  function updateTension() {
    var tense = game && game.winner === null && game.players.some(function (p) { return p.pos >= C.boardSize(currentBoard())-9; });
    $("board-frame").classList.toggle("tense", !!tense);
    Sound.heartbeat(!!tense && prefs.sound);
  }

  /* ======================================================================
     The page around the board: players, controls, picker, scoreboard,
     rules, Colombo light, and all the wiring.
     ====================================================================== */

  function statusText() {
    if (!game) return "";
    var names = playerNames();
    if (game.winner !== null) return t("gameWonStatus", { name: names[game.winner], board: boardName(currentBoard()) });
    if (isAgentTurn()) return t("agentTurn");
    if (game.totalRolls === 0) return t("waitingStart", { name: names[game.current] });
    if (game.sixesInTurn > 0) return t("extraTurn", { name: names[game.current] });
    if (session && session.status) { var custom=session.status(); if(custom) return custom; }
    return (!session && prefs.mode === "agent") || (session && session.localPlayer === game.current)
      ? t("yourTurn", { name: names[game.current] })
      : t("turnOf", { name: names[game.current] });
  }

  function updatePlayers(positions) {
    var names = playerNames();
    $("player-strip").innerHTML = game.players.map(function (_, i) {
      var pos = positions ? positions[i] : game.players[i].pos;
      var flag = game.winner === i ? t("winnerFlag")
        : game.players[i].skip > 0 ? t("sleepingFlag")
        : game.current === i && game.winner === null ? t("turnFlag") : "";
      var where = pos === C.boardSize(currentBoard()) ? t("finished") : pos ? t("onSquare", { n: pos }) : t("offBoard");
      return '<div class="player-card' + (game.current === i && game.winner === null ? " active" : "") +
        (game.winner === i ? " winner" : "") + '">' +
        '<span class="player-token">' + tokenSVG(currentTokens()[i]||"elephant", i) + "</span>" +
        '<span class="player-meta"><p class="player-name">' + escapeHtml(names[i]) + "</p>" +
        '<p class="player-where">' + where + "</p></span>" +
        (flag ? '<span class="player-flag">' + flag + "</span>" : "") + "</div>";
    }).join("");
  }

  function updateControls() {
    $("status").textContent = statusText();
    var roll = $("roll");
    roll.disabled = busy || !canLocalRoll();
    /* A replay or a link game waiting on the other player has no roll
       to offer, and its controls sit above the board. The stylesheet
       uses this to stop the dock sticking over the board's lower rows
       for as long as that's true. */
    $("play-dock").dataset.locked = String(!!(session && session.locked));
    roll.querySelector("span").textContent =
      game && game.sixesInTurn > 0 && !isAgentTurn() ? t("rollAgainBtn") : t("roll");
    var sound = $("sound-toggle");
    sound.innerHTML = prefs.sound ? ICONS.soundOn : ICONS.soundOff;
    sound.setAttribute("aria-pressed", String(prefs.sound));
    sound.setAttribute("aria-label", prefs.sound ? t("soundOn") : t("soundOff"));
    sound.title = prefs.sound ? t("soundOn") : t("soundOff");
    $("new-game").innerHTML = ICONS.restart;
    $("new-game").title = t("newGame");
    $("specials-toggle").setAttribute("aria-checked", String(prefs.specials));
    if ($("quiet-toggle")) $("quiet-toggle").setAttribute("aria-checked", String(!!prefs.agentQuiet));
    document.querySelectorAll("#mode-group .seg").forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.dataset.mode === prefs.mode));
    });
    document.querySelectorAll("#speed-group .seg").forEach(function (b) {
      b.setAttribute("aria-pressed", String(Number(b.dataset.speed) === prefs.speed));
    });
  }

  function renderScoreboard() {
    var s = store.score;
    var rows = C.BOARDS.concat(C.NEW_BOARDS, C.SEASONAL_BOARDS).filter(function (b) { return s.boards[b.id] && s.boards[b.id].games; })
      .map(function (b) {
        var e = s.boards[b.id];
        return "<p><span>" + boardName(b) + '</span><span class="n">Human ' + e.human + " — " + e.agent + " Site Agent</span></p>";
      }).join("");
    $("scoreboard").innerHTML =
      '<div class="score-head">' +
        '<div class="score-side"><span class="score-num">' + s.human + '</span><span class="score-who">Human</span></div>' +
        '<span class="score-vs">—</span>' +
        '<div class="score-side"><span class="score-num">' + s.agent + '</span><span class="score-who">Site Agent</span></div>' +
      "</div>" +
      '<p class="score-games">' + (s.games === 0 ? t("noGamesYet") : s.games === 1 ? t("gamePlayed") : t("gamesPlayed", { n: s.games })) +
      (s.duo ? "<br>" + t("duoGames", { n: s.duo }) : "") + "</p>" +
      (rows ? '<div class="score-boards">' + rows + "</div>" : "") +
      ((s.games || s.duo) ? '<button type="button" class="score-reset" id="score-reset">' + t("resetScore") + "</button>" : "");
    var reset = $("score-reset");
    if (reset) reset.addEventListener("click", function () {
      if (!confirm(t("resetConfirm"))) return;
      store.score = { human: 0, agent: 0, games: 0, duo: 0, boards: {} };
      saveStore(); renderScoreboard();
    });
  }

  var DIFFICULTY = [1, 1, 2, 2, 3, 3, 4, 4, 5, 5];
  function renderPicker() {
    $("board-picker").innerHTML = C.BOARDS.map(function (board, i) {
      var th = THEMES[board.id];
      var dots = "";
      for (var d = 1; d <= 5; d++) dots += d <= DIFFICULTY[i] ? "●" : '<span class="off">●</span>';
      /* A postcard of the board: its own scenery, a couple of its snakes. */
      var mini = '<svg viewBox="0 150 1000 580" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
        '<defs><linearGradient id="mini' + board.id + '" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0" stop-color="' + th.sky[0] + '"/><stop offset="1" stop-color="' + th.sky[1] + '"/></linearGradient></defs>' +
        '<rect x="0" y="120" width="1000" height="880" fill="url(#mini' + board.id + ')"/>' +
        SCENERY[th.scenery](th) +
        '<path d="M170 700 Q300 560 220 470 Q150 390 260 320" fill="none" stroke="' + th.snakes[0] + '" stroke-width="34" stroke-linecap="round"/>' +
        '<circle cx="266" cy="312" r="34" fill="' + th.snakes[0] + '"/><circle cx="278" cy="300" r="7" fill="#fdf8ee"/>' +
        '<path d="M830 720 Q720 600 800 500 Q870 420 770 350" fill="none" stroke="' + th.snakes[1] + '" stroke-width="30" stroke-linecap="round"/>' +
        '<circle cx="764" cy="342" r="30" fill="' + th.snakes[1] + '"/><circle cx="752" cy="332" r="6.4" fill="#fdf8ee"/>' +
        '<g stroke="' + th.ladder[0] + '" stroke-width="13" stroke-linecap="round"><path d="M470 720 L530 330 M540 720 L600 330" fill="none"/>' +
        '<path d="M482 640 h72 M494 560 h72 M506 480 h72 M518 400 h72" stroke="' + th.ladder[1] + '"/></g></svg>';
      return '<button type="button" class="board-card" data-board="' + board.id + '" aria-pressed="' +
        String(game && game.boardId === board.id) + '">' +
        '<span class="mini">' + mini + '<span class="mini-num">' + String(i + 1).padStart(2, "0") + "</span></span>" +
        '<span class="board-card-body">' +
          '<span class="board-card-name">' + boardName(board) + "</span>" +
          '<span class="board-card-mood">' + (prefs.lang === "si" ? th.moodSi : th.mood) + "</span>" +
          '<span class="board-card-meta"><span class="difficulty" title="' + t("difficultyOf", { n: DIFFICULTY[i] }) + '">' + dots + "</span>" +
          '<span title="' + t("avgNote") + '">' + t("boardMeta", { avg: th.avg }) + "</span></span>" +
          '<span class="board-card-meta"><span>' + t("boardSnakes", { s: Object.keys(board.snakes).length, l: Object.keys(board.ladders).length }) + "</span></span>" +
        "</span></button>";
    }).join("");
    var shelf=$("different-picker");
    if (shelf) {
      shelf.innerHTML = C.NEW_BOARDS.map(function(board){
        var th=themeFor(board);
        return '<button type="button" class="board-card different-card" data-board="'+board.id+'" aria-pressed="'+String(game&&game.boardId===board.id)+'">'
          +'<span class="mini different-mini" style="background:linear-gradient(160deg,'+th.sky[0]+','+th.sky[1]+')">'
          +'<span class="different-badge">'+t("squaresN",{n:C.boardSize(board)})+'</span>'
          +'<span class="different-art" aria-hidden="true">'+(board.routers?"◉—◉—◉":board.checkpoints?"⌂ · ⌂ · ⌂":board.fog?"≈ ≈ ≈":board.id==="first-race"?"1 → 36":Object.keys(board.snakes).length>10?"🐍 ×16":"🪜 ×16")+'</span></span>'
          +'<span class="board-card-body"><span class="board-card-name">'+escapeHtml(boardName(board))+'</span>'
          +'<span class="board-card-mood">'+escapeHtml(prefs.lang==="si"?board.moodSi:board.mood)+'</span>'
          +'<span class="board-card-meta"><span>'+t("boardMeta",{avg:board.avg})+'</span><span>'+t("boardSnakes",{s:Object.keys(board.snakes).length,l:Object.keys(board.ladders).length})+'</span></span>'
          +'</span></button>';
      }).join("");
    }
    document.querySelectorAll(".board-card").forEach(function (card) {
      card.addEventListener("click", function () {
        var id = card.dataset.board;
        if (busy || (game && game.boardId === id && game.winner === null)) {
          if (game && game.boardId === id) { $("board-frame").scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "center" }); }
          return;
        }
        if (game && game.totalRolls > 0 && game.winner === null &&
            !confirm(t("switchBoardConfirm", { board: boardName(C.boardById(id)) }))) return;
        newGame(id);
        $("board-frame").scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "center" });
      });
    });
  }

  function renderTokenPickers() {
    var names = playerNames();
    $("token-pickers").innerHTML = [0, 1].map(function (player) {
      return '<div class="token-picker"><p class="field-label">' + t("tokenFor", { name: escapeHtml(names[player]) }) + "</p>" +
        '<div class="token-row" role="group" aria-label="' + t("tokenFor", { name: escapeHtml(names[player]) }) + '">' +
        ANIMAL_IDS.map(function (animal) {
          return '<button type="button" class="token-choice" data-player="' + player + '" data-animal="' + animal +
            '" aria-pressed="' + String(prefs.tokens[player] === animal) + '" title="' + ANIMALS[animal][prefs.lang] +
            '" aria-label="' + ANIMALS[animal][prefs.lang] + '">' + tokenSVG(animal, player) + "</button>";
        }).join("") + "</div></div>";
    }).join("");
    document.querySelectorAll(".token-choice").forEach(function (btn) {
      btn.addEventListener("click", function () {
        prefs.tokens[Number(btn.dataset.player)] = btn.dataset.animal;
        store.prefs = prefs; saveStore();
        renderTokenPickers();
        if (!busy) { buildTokens(); }
        if (!$("speech").hidden) $("speech-avatar").innerHTML = tokenSVG(currentTokens()[1]||prefs.tokens[1], 1);
        updatePlayers(); renderLog();
      });
    });
  }

  function renderRules() {
    $("rules-grid").innerHTML = RULES.map(function (rule) {
      var text = rule[prefs.lang] || rule.en;
      return '<article class="rule-card"><div class="rule-icon">' + ICONS[rule.icon] + "</div>" +
        "<h3>" + text[0] + "</h3><p>" + text[1] + "</p></article>";
    }).join("");
  }

  /* --------------------------- Colombo light ---------------------------- */

  function updateTimeOfDay() {
    var forced = new URLSearchParams(location.search).get("tod");
    var hour, label;
    try {
      var parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Colombo", hour: "2-digit", minute: "2-digit", hourCycle: "h23"
      }).formatToParts(new Date());
      var get = function (k) { return parts.find(function (p) { return p.type === k; }).value; };
      hour = Number(get("hour"));
      label = get("hour") + ":" + get("minute");
    } catch (e) {
      hour = new Date().getHours(); label = "";
    }
    var phase = forced || (hour >= 5 && hour < 10 ? "morning" : hour >= 10 && hour < 16 ? "day" : hour >= 16 && hour < 19 ? "evening" : "night");
    $("tod-overlay").className = "tod-overlay " + phase;
    $("tod-label").textContent = t(phase) + (label ? " · " + label : "");
  }

  /* ------------------------------ language ------------------------------ */

  function applyLanguage() {
    document.documentElement.lang = prefs.lang === "si" ? "si" : "en";
    /* A standing comment would be in the language just left behind. */
    $("speech").hidden = true; $("speech").classList.remove("show");
    document.querySelectorAll("[data-i18n]").forEach(function (n) { n.textContent = t(n.dataset.i18n); });
    document.querySelectorAll("[data-i18n-aria]").forEach(function (n) {
      n.setAttribute("aria-label", t(n.dataset.i18nAria));
    });
    /* The chrome is the host site's to replace, buttons included, so
       neither toggle is assumed to exist. */
    if ($("lang-toggle")) $("lang-toggle").textContent = t("langButton");
    document.title = t("title") + " — Human vs Site Agent";
    if (!busy && game) renderBoard();
    renderPicker(); renderTokenPickers(); renderRules(); renderScoreboard(); renderLog();
    if (game) { updatePlayers(); describeBoard(); }
    updateControls(); updateTimeOfDay();
    document.dispatchEvent(new CustomEvent("snakes:language", {detail:{lang:prefs.lang}}));
  }

  /* -------------------------------- wiring ------------------------------ */

  function wire() {
    $("roll").addEventListener("click", function () { Sound.unlock(); doRoll(); });
    $("board").addEventListener("pointerdown", function () {
      Sound.unlock();
      if (busy) hurry = true;
    });
    document.addEventListener("pointerdown", function () { Sound.unlock(); }, { once: true });
    document.addEventListener("keydown", function (e) {
      Sound.unlock();
      if (e.key !== " " && e.key !== "Enter") return;
      var target = e.target;
      if (target && /^(BUTTON|A|INPUT|SELECT|TEXTAREA)$/.test(target.tagName)) return;
      if (!$("win-banner").hidden) return;
      e.preventDefault();
      if (busy) { hurry = true; return; }
      doRoll();
    });

    $("new-game").addEventListener("click", function () {
      if (busy) return;
      if (game.totalRolls > 0 && game.winner === null && !confirm(t("newGameConfirm"))) return;
      if (session && window.SnakesModes && window.SnakesModes.restartSession()) return;
      newGame(C.findBoard(game.boardId) ? game.boardId : prefs.boardId);
    });
    $("sound-toggle").addEventListener("click", function () {
      prefs.sound = !prefs.sound;
      store.prefs = prefs; saveStore();
      if (prefs.sound) { Sound.unlock(); Sound.chime(); }
      updateControls(); updateTension();
    });
    $("specials-toggle").addEventListener("click", function () {
      if (busy) return;
      prefs.specials = !prefs.specials;
      if (game) game.specials = prefs.specials;
      $("board").classList.toggle("specials-off", !prefs.specials);
      store.prefs = prefs; saveStore();
      updateControls(); describeBoard(); persistGame();
    });
    if ($("quiet-toggle")) $("quiet-toggle").addEventListener("click", function () {
      prefs.agentQuiet = !prefs.agentQuiet;
      store.prefs = prefs; saveStore();
      if (prefs.agentQuiet) { clearTimeout(idleTimer); $("speech").hidden = true; $("speech").classList.remove("show"); }
      updateControls();
    });
    document.querySelectorAll("#mode-group .seg").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (busy || btn.dataset.mode === prefs.mode) return;
        if (game.totalRolls > 0 && game.winner === null && !confirm(t("newGameConfirm"))) return;
        prefs.mode = btn.dataset.mode;
        store.prefs = prefs; saveStore();
        renderTokenPickers();
        newGame(C.findBoard(game.boardId)?game.boardId:prefs.boardId);
      });
    });
    document.querySelectorAll("#speed-group .seg").forEach(function (btn) {
      btn.addEventListener("click", function () {
        prefs.speed = Number(btn.dataset.speed);
        store.prefs = prefs; saveStore();
        updateControls();
      });
    });
    if ($("lang-toggle")) $("lang-toggle").addEventListener("click", function () {
      prefs.lang = prefs.lang === "si" ? "en" : "si";
      store.prefs = prefs; saveStore();
      applyLanguage();
    });
    if ($("theme-toggle")) $("theme-toggle").addEventListener("click", function () {
      var html = document.documentElement;
      var now = html.dataset.theme ||
        (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
      prefs.theme = now === "dark" ? "light" : "dark";
      html.dataset.theme = prefs.theme;
      store.prefs = prefs; saveStore();
    });

    $("win-again").addEventListener("click", function () {
      if (session && window.SnakesModes && window.SnakesModes.restartSession()) return;
      newGame(C.findBoard(game.boardId) ? game.boardId : prefs.boardId);
    });
    $("win-next").addEventListener("click", function () {
      var allBoards = C.BOARDS.concat(C.NEW_BOARDS, C.SEASONAL_BOARDS);
      var idx = allBoards.findIndex(function (b) { return b.id === game.boardId; });
      newGame(allBoards[Math.min(Math.max(idx, 0) + 1, allBoards.length - 1)].id);
    });
    $("win-share").addEventListener("click", function () {
      if (navigator.share) navigator.share({ title: t("title"), text: lastShareText }).catch(function () {});
    });
    $("win-copy").addEventListener("click", function () {
      function done(ok) { $("win-copied").textContent = ok ? t("copied") : t("copyFailed"); }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(lastShareText).then(function () { done(true); }, function () { done(false); });
      } else {
        var ta = document.createElement("textarea");
        ta.value = lastShareText; document.body.appendChild(ta);
        ta.select();
        var ok = false;
        try { ok = document.execCommand("copy"); } catch (e) {}
        ta.remove(); done(ok);
      }
    });

    $("resume-yes").addEventListener("click", function () {
      var saved = store.saved;
      $("resume-banner").hidden = true;
      if (!saved) return;
      prefs.mode = saved.mode || prefs.mode;
      prefs.tokens = saved.tokens || prefs.tokens;
      game = C.migrateState(saved.state); if(!game) return; session=null;
      prefs.boardId = game.boardId;
      prefs.specials = game.specials;
      logEntries = saved.log || [];
      renderBoard(); renderLog(); renderPicker(); renderTokenPickers();
      updatePlayers(); updateControls(); updateTension(); updateSnakeMoods();
      announce(statusText());
      scheduleAgent();
    });
    $("resume-no").addEventListener("click", function () {
      $("resume-banner").hidden = true;
      store.saved = null; saveStore();
      agentSays("start", 0.8);
    });

    setInterval(updateTimeOfDay, 5 * 60 * 1000);
  }

  function offerResume() {
    var saved = store.saved;
    if (!saved || !saved.state || saved.state.winner !== null || !saved.state.totalRolls) return false;
    var migrated=C.migrateState(saved.state); if(!migrated) return false; saved.state=migrated;
    var board = migrated.board;
    var names = saved.mode === "duo" ? ["Human 1", "Human 2"] : ["Human", "Site Agent"];
    $("resume-text").textContent = t("resumeText", {
      board: boardName(board), a: names[0], pa: saved.state.players[0].pos || 0,
      b: names[1], pb: saved.state.players[1].pos || 0
    });
    $("resume-banner").hidden = false;
    return true;
  }

  /* --------------------------------- init ------------------------------- */

  (function init() {
    var params = new URLSearchParams(location.search);
    if (params.get("lang")) prefs.lang = params.get("lang") === "si" ? "si" : "en";
    if (params.get("board") && C.findBoard(params.get("board"))) prefs.boardId = params.get("board");
    /* The site owns the theme when it has already set one. */
    if (!document.documentElement.dataset.theme && prefs.theme) {
      document.documentElement.dataset.theme = prefs.theme;
    }
    buildDice();
    game = C.createGame({ boardId: prefs.boardId, specials: prefs.specials });
    wire();
    applyLanguage();
    updatePlayers(); updateControls(); updateTension();
    resetAgentMemory();
    var explicitBoard = !!params.get("board");
    if (params.get("resume") === "1" && offerResume()) $("resume-yes").click();
    else if (explicitBoard) agentSays("start", 0.75);
    else if (!offerResume()) agentSays("start", 0.75);
    scheduleIdle();
  })();

  /* A small handle for tests and for anybody poking at the console.
     It can't change the die the game rolls for you — it can only ask
     the engine to play a number you name, which is how the screenshots
     in the README were staged. */
  window.__snakes = {
    core: C,
    state: function () { return game; },
    roll: function (die) { return doRoll(die); },
    newGame: function (id) { newGame(id, { quiet: true }); },
    setPositions: function (a, b, current) {
      game.players[0].pos = a; game.players[1].pos = b;
      if (current !== undefined) game.current = current;
      game.turnStart = game.players.map(function (p) { return { pos: p.pos, skip: p.skip }; });
      game.sixesInTurn = 0;
      if (!game.totalRolls) game.totalRolls = 1;
      snapTokens(); updatePlayers(); updateControls(); updateSnakeMoods(); updateTension();
    },
    swallow: function (player, head) {
      var positions = game.players.map(function (p) { return p.pos; });
      positions[player] = C.boardById(game.boardId).snakes[head];
      game.players[player].pos = head;
      snapTokens();
      return animateSwallow(player, head, positions).then(function () {
        game.players[player].pos = positions[player];
        snapTokens(); updatePlayers();
      });
    },
    mouth: function (head, open) { if (snakeArt[head]) { snakeArt[head].group.classList.add("awake", "eating"); snakeArt[head].setMouth(open); } },
    bulge: function (head, tt) { if (snakeArt[head]) snakeArt[head].setBulge(tt, 1); },
    art: function () { return snakeArt; },
    busy: function () { return busy; }
  };
  window.SnakesGame = {
    core:C, state:function(){return game;}, session:function(){return session;},
    prefs:function(){return prefs;}, store:function(){return store;}, saveStore:saveStore,
    t:t, boardName:boardName, playerNames:playerNames, currentBoard:currentBoard,
    startSession:startSession, showState:showState, playRolls:playRolls, roll:doRoll,
    newGame:newGame, announce:announce, say:say, updateControls:updateControls,
    renderPicker:renderPicker, themeFor:themeFor, themes:THEMES, reducedMotion:reducedMotion,
    tokenSVG:tokenSVG, escapeHtml:escapeHtml, busy:function(){return busy;},
    setShareText:function(v){lastShareText=v;}
  };
})();
