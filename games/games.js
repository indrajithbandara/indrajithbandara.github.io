/*
 * games.js — the /games/ page.
 *
 * The page doesn't keep its own copy of anything that matters. Board
 * layouts come from snakes-and-ladders/core.js, the paint from art.js
 * (the game's own drawing code), and the score, the unfinished game,
 * the chosen tokens and the language all come from the one
 * localStorage key the game already writes, "snakes-and-ladders:v1":
 *
 *   prefs  { lang, tokens, boardId, mode, ... }
 *   score  { human, agent, games, duo, boards: { id: {games, human, agent} } }
 *   saved  { state, mode, tokens, log, at }   — an unfinished game, or null
 *
 * This page only ever writes one thing back: prefs.lang, when you use
 * the සිංහල toggle, and it re-reads the store first so it can't
 * clobber a game finished in another tab. Nothing leaves the browser.
 */
(function () {
  "use strict";

  var C = window.SnakesCore, A = window.SnakesArt;
  var $ = function (id) { return document.getElementById(id); };
  var clamp = A.clamp, lerp = A.lerp;
  var STORE_KEY = "snakes-and-ladders:v1";

  function readStore() {
    var store = { prefs: {}, score: null, saved: null };
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (raw) store = Object.assign(store, JSON.parse(raw));
    } catch (e) { /* private mode — the page still works, it just forgets */ }
    if (!store.score) store.score = { human: 0, agent: 0, games: 0, duo: 0, boards: {} };
    if (!store.score.boards) store.score.boards = {};
    store.prefs = store.prefs || {};
    return store;
  }
  var store = readStore();
  var prefs = Object.assign({ lang: "en", tokens: ["elephant", "cat"], mode: "agent" }, store.prefs);
  if (!A.ANIMALS[prefs.tokens[0]]) prefs.tokens[0] = "elephant";
  if (!A.ANIMALS[prefs.tokens[1]]) prefs.tokens[1] = "cat";

  var params = new URLSearchParams(location.search);
  if (params.get("lang")) prefs.lang = params.get("lang") === "si" ? "si" : "en";

  function reducedMotion() {
    return (window.PortfolioPreferences && window.PortfolioPreferences.reduced) ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  /* ======================================================================
     Words. Players keep their exact labels — "Human" and "Site Agent" —
     in both languages, because that's who they are. (The game made
     that call first; this page isn't going to argue.)
     ====================================================================== */

  var STRINGS = {
    en: {
      h1a: "Games,", h1b: "just for playing.",
      lede: "The Lab is where I teach, so this corner had to be somewhere else entirely. There's no lesson hidden inside anything here — just games I wanted to exist, built to run offline on a phone, with no sign-up and no tracking. First up: Snakes and Ladders against the Site Agent, who rolls for itself and has opinions about the snakes.",
      caption: "Yes, that's the game's actual snake — the same spine, bands and hinged jaw it draws on the board, undulating along its own spine. The token it's eating is yours, by the way. Sorry.",
      playNow: "Play Snakes and Ladders",
      chipBoards: "18 Sri Lankan boards", windowBoards: "18 boards", skip: "Skip to the games", navLab: "lab", navHome: "← home", textSize: "Text size",
      themeAria: "Switch light or dark theme", gamesNavAria: "Games", scoreAria: "Scoreboard: Human versus Site Agent",
      heroAria: "A painted fragment of the Snakes and Ladders board. A big green banded snake keeps swallowing the player's token whole, and you can watch the bulge travel down its body before the token pops out of the tail, dizzy. The Site Agent's cat watches from the corner.", chipVersus: "Human vs Site Agent",
      chipDuo: "2 players, 1 phone", chipOffline: "offline", chipFair: "fair dice",
      rivalryTitle: "The rivalry",
      rivalryIntro: "The Site Agent keeps score in your browser and nowhere else, and its mood on this page comes straight from that scoreboard. It asked me to say the dice are fair. They are — the die below is the engine's own, crypto-random with the biased bytes thrown away.",
      moodWho: "Site Agent",
      moods: { inviting: "current mood: hopeful", sulky: "current mood: sulky", smug: "current mood: insufferable", tense: "current mood: very tense" },
      catHint: "tap the cat", catAria: "Site Agent. Tap for another remark.",
      noGames: "No finished games yet. The scoreboard is a blank page, and the cat is quietly confident.",
      gamesPlayed: function (n) { return n === 1 ? "1 finished game between you." : n + " finished games between you."; },
      duoNote: function (n) { return " Plus " + n + (n === 1 ? " two-human game" : " two-human games") + " the Agent only watched."; },
      scoreLocal: "Kept in this browser only — no account, no server, no witnesses.",
      diceTitle: "Warm-up die", diceBtn: "Throw it",
      diceIdle: "No stakes, no snake attached. Throw it as often as you like.",
      diceRolled: function (n) { return "A " + n + "."; },
      diceQuips: {
        1: "A one. The snake on the last row just woke up a little.",
        2: "Two. A modest, dignified crawl.",
        3: "Three. The Agent calls that “strategic positioning”.",
        4: "Four. Solid. Nobody writes songs about four, but it gets you there.",
        5: "Five. One short of another turn, which is the most annoying distance there is.",
        6: "Six! In a real game you'd roll again. The cat is pretending not to care."
      },
      resumeEyebrow: "$ ./snakes-and-ladders --resume",
      resumeTitle: function (b) { return "An unfinished game is waiting on " + b; },
      resumeBtn: "Resume the game",
      onSquare: function (n) { return "on " + n; }, offBoard: "at the gate",
      boardsTitle: "Eighteen boards, eighteen climbs",
      classicTitle: "The classic ten", classicNote: "A hundred squares each, genuinely harder as you go — the dots are simulated difficulty, not a feeling.",
      differentTitle: "Different ways to play", differentNote: "Not harder — different. Sizes change too, so the squares are stated on every card.",
      seasonalTitle: "Seasonal, playable all year", seasonalNote: "The dates come from Sri Lanka's gazetted holiday lists. The boards themselves don't lock when the season passes.",
      seasonalTag: "Seasonal · playable all year",
      moreTitle: "More ways to climb", moreBody: "There's also a board of the day, an editor for boards of your own, local tournaments, replays, named snakes, and turn-by-turn play by link — that last one isn't live, and it isn't cheat-proof, and the game says so itself. Sound starts off, and the game itself works offline.",
      boardsIntro: "The classic ten haven't moved an inch. Six more play differently — a first board of 36 squares, sixteen ladders, sixteen snakes, routers, station camps on 121 squares, and mist — and Avurudu and the Full Moon are seasonal, but you can open them all year. Every preview is the real board, drawn by the game's own code from its rules engine; the mist keeps its secrets on purpose. The ≈ number is the simulated average rolls for a lone player to finish. Tap a board and you'll start on it.",
      play: "play →",
      avg: function (n) { return "≈" + n + " rolls"; },
      avgTitle: function (size) { return "Simulated average rolls for a lone player to reach " + size; }, squares: function (n) { return n + " squares"; },
      difficultyOf: function (n) { return "Difficulty " + n + " of 5"; },
      snakesLadders: function (s, l) { return s + " snakes · " + l + " ladders"; },
      boardScore: function (h, a) { return "Human " + h + " — " + a + " Site Agent"; },
      unplayed: "not played yet",
      boardAria: function (name, avg, d, size) { return "Play " + name + " — " + size + " squares" + (d ? ", difficulty " + d + " of 5" : "") + ", about " + avg + " rolls for a lone player"; },
      shelfTitle: "The shelf so far",
      shelfIntro: "One game, honestly labelled. I'd rather show you a shelf with one good game on it than a grid of coming-soon cards.",
      emptyTitle: "Room for the next one",
      emptyBody: "This space stays empty until a second game actually exists — no fake entries, no release dates I can't keep. When something turns up here, it'll be because it's playable, offline, and worth your bus ride.",
      footProse: "Built by Indrajith Bandara in Diyathalawa, Sri Lanka. Everything here runs in your browser: the score, the saved game and the cat's mood never leave your device, and nothing is tracked.",
      footHome: "← home", footLab: "the Lab", footNote: "no cookies · no tracking · score lives in your browser",
      tod: { morning: "Morning in Colombo", day: "Daytime in Colombo", evening: "Evening in Colombo", night: "Night in Colombo" },
      langButton: "සිංහල",
      title: "Games — Indrajith Bandara"
    },
    si: {
      h1a: "Games,", h1b: "සෙල්ලම් කරන්නම විතරයි.",
      lede: "Lab එක තමයි මම උගන්වන තැන, ඉතින් මේ කොන වෙනම තැනක් වෙන්නම ඕනි වුණා. මෙතන තියෙන කිසිම දෙයක් ඇතුළේ පාඩමක් හංගලා නැහැ — මට තියෙන්න ඕනි කියලා හිතුණු games විතරයි, phone එකේ offline වුණත් දුවන විදිහට හදලා, sign-up නැතුව, tracking නැතුව. මුලින්ම: Site Agent එක්ක සර්පයෝ සහ ඉණිමං. එයා තමන්ටම දාදු දානවා, සර්පයෝ ගැන අදහසුත් තියෙනවා.",
      caption: "ඔව්, ඒ සෙල්ලමේ ඉන්න ඇත්ත සර්පයාම තමයි — පුවරුවේ අඳින ඒ කොන්දම, ඒ ඉරිම, ඒ හක්කම, තමන්ගේම කොන්ද දිගේ රැළි ගහනවා. එයා කන කෑල්ල ඔයාගේ එක, ඒකත් කියන්න ඕනි. සමාවෙන්න.",
      playNow: "සර්පයෝ සහ ඉණිමං සෙල්ලම් කරන්න",
      chipBoards: "ශ්‍රී ලාංකික පුවරු 18ක්", windowBoards: "පුවරු 18ක්", skip: "සෙල්ලම්වලට යන්න", navLab: "Lab එක", navHome: "← මුලට", textSize: "අකුරු ප්‍රමාණය",
      themeAria: "ආලෝක හෝ අඳුරු තේමාව මාරු කරන්න", gamesNavAria: "සෙල්ලම්", scoreAria: "ලකුණු පුවරුව: Human සහ Site Agent",
      heroAria: "සර්පයෝ සහ ඉණිමං පුවරුවේ පාට කරපු කොටසක්. ලොකු කොළ පාට ඉරි සර්පයෙක් ක්‍රීඩකයාගේ ඉත්තා සම්පූර්ණයෙන්ම ගිලිනවා, ඉත්තා කරකැවිල්ලත් එක්ක වලිගයෙන් එළියට එන්න කලින් ගැටය ඇඟ දිගේ යන හැටි බලාගන්න පුළුවන්. Site Agent ගේ පූසා කොනක ඉඳන් බලන් ඉන්නවා.", chipVersus: "Human vs Site Agent",
      chipDuo: "දෙන්නෙක්, එක phone එකක්", chipOffline: "offline", chipFair: "සාධාරණ දාදු",
      rivalryTitle: "තරඟය",
      rivalryIntro: "Site Agent ලකුණු තියාගන්නේ ඔයාගේ browser එකේ විතරයි, වෙන කොහෙවත් නෙවෙයි. මේ පිටුවේ එයාගේ මනෝභාවය එන්නේ කෙළින්ම ඒ ලකුණු පුවරුවෙන්. දාදු සාධාරණයි කියලා කියන්න එයා මගෙන් ඉල්ලුවා. ඒක ඇත්ත — පහළ තියෙන්නේ engine එකේම දාදුව, පක්ෂපාතී අගයන් විසි කරලා දාන crypto-random එකක්.",
      moodWho: "Site Agent",
      moods: { inviting: "දැනට මනෝභාවය: බලාපොරොත්තු සහගතයි", sulky: "දැනට මනෝභාවය: තරහින්", smug: "දැනට මනෝභාවය: ඉවසන්න බෑ", tense: "දැනට මනෝභාවය: හොඳටම ආතතියි" },
      catHint: "පූසව ඔබන්න", catAria: "Site Agent. තව කතාවකට ඔබන්න.",
      noGames: "තාම ඉවර කරපු සෙල්ලමක් නෑ. ලකුණු පුවරුව හිස් පිටුවක්, පූසා නිහඬවම විශ්වාසයෙන් ඉන්නවා.",
      gamesPlayed: function (n) { return n === 1 ? "ඔයාලා දෙන්නා අතර ඉවර කරපු එක සෙල්ලමයි." : "ඔයාලා දෙන්නා අතර ඉවර කරපු සෙල්ලම් " + n + "ක්."; },
      duoNote: function (n) { return " ඊට අමතරව Agent බලන් විතරක් හිටපු දෙන්නෙක් සෙල්ලම් කරපු සෙල්ලම් " + n + "ක්."; },
      scoreLocal: "මේ browser එකේ විතරක් තියෙන්නේ — ගිණුමක් නෑ, server එකක් නෑ, සාක්ෂිකාරයෝ නෑ.",
      diceTitle: "පුහුණු දාදුව", diceBtn: "දාන්න",
      diceIdle: "අවදානමක් නෑ, සර්පයෙකුත් සම්බන්ධ නෑ. ඕනි තරම් වාරයක් දාන්න.",
      diceRolled: function (n) { return n + "ක්."; },
      diceQuips: {
        1: "එකයි. අන්තිම පේළියේ සර්පයා ටිකක් ඇහැරුණා.",
        2: "දෙකයි. නිහතමානී, ගෞරවනීය ගමනක්.",
        3: "තුනයි. Agent ඒකට කියන්නේ “උපායමාර්ගික ස්ථානගත වීම” කියලා.",
        4: "හතරයි. ස්ථිරයි. හතර ගැන කවුරුත් සිංදු ලියන්නේ නෑ, ඒත් ඒක ඔයාව එතනට ගෙනියනවා.",
        5: "පහයි. තව වටයකට එකක් අඩුයි — ඒක තමයි තියෙන කරදරකාරීම දුර.",
        6: "හයයි! ඇත්ත සෙල්ලමක නම් ඔයාට ආයෙත් දාන්න ලැබෙනවා. පූසා ගාණක් නෑ වගේ ඉන්නවා."
      },
      resumeEyebrow: "$ ./snakes-and-ladders --resume",
      resumeTitle: function (b) { return b + " පුවරුවේ ඉවර නොවුණු සෙල්ලමක් බලන් ඉන්නවා"; },
      resumeBtn: "සෙල්ලම ඉදිරියට යන්න",
      onSquare: function (n) { return n + " කොටුවේ"; }, offBoard: "දොරටුව ළඟ",
      boardsTitle: "පුවරු දහඅටක්, නැග්මවල් දහඅටක්",
      classicTitle: "සාම්ප්‍රදායික දහය", classicNote: "එකකට කොටු සීයක්, ඉස්සරහට යන්න යන්න ඇත්තටම අමාරුයි — තිත් ටික හැඟීමක් නෙවේ, අනුකරණය කරලා මැනපු අමාරුකම.",
      differentTitle: "සෙල්ලම් කරන්න වෙනස් ක්‍රම", differentNote: "අමාරු නෙවේ — වෙනස්. ප්‍රමාණයනුත් වෙනස් වෙනවා, ඒ නිසා හැම කාඩ් එකකම කොටු ගාණ කියලා තියෙනවා.",
      seasonalTitle: "ඍතු පුවරු, අවුරුද්ද පුරාම", seasonalNote: "දිනයන් එන්නේ ශ්‍රී ලංකාවේ ගැසට් කරපු නිවාඩු ලැයිස්තුවලින්. ඍතුව ගියාම පුවරු අගුළු වැටෙන්නේ නෑ.",
      seasonalTag: "ඍතු පුවරුවක් · අවුරුද්ද පුරාම සෙල්ලම් කළ හැකියි",
      moreTitle: "නගින්න තවත් ක්‍රම", moreBody: "ඊට අමතරව අද පුවරුවක්, ඔයාගේම පුවරු හදන්න සංස්කාරකයක්, මේ දුරකථනයේම තරගාවලි, නැවත බැලීම්, නම් තියෙන සර්පයෝ, සබැඳියෙන් වටෙන් වට සෙල්ලම් කිරීමත් තියෙනවා — අන්තිම එක සජීවී නෑ, වංචාවට ඔරොත්තු දෙනවා කියලත් කියන්නේ නෑ; සෙල්ලමම ඒක එහෙමම කියනවා. ශබ්දය මුලින් අක්‍රියයි, සෙල්ලමම offline වැඩ කරනවා.",
      boardsIntro: "සාම්ප්‍රදායික දහය අඟලක්වත් හෙලවුණේ නෑ. තවත් හයක් වෙනස් විදිහට සෙල්ලම් වෙනවා — කොටු 36ක පළමු පුවරුවක්, ඉණිමං දහසයක්, සර්පයෝ දහසයක්, රවුටර, කොටු 121ක් උඩ දුම්රිය ස්ථාන කඳවුරු, මීදුම. අලුත් අවුරුද්දයි පුර හඳයි ඍතු පුවරු, හැබැයි අවුරුද්ද පුරාම ඒවා අරින්න පුළුවන්. හැම පෙරදසුනක්ම ඇත්ත පුවරුවම තමයි, සෙල්ලමේම නීති එන්ජිමෙන් කියවලා සෙල්ලමේම කේතයෙන් ඇඳලා; මීදුම එයාගේ රහස් හිතාමතාම තියාගන්නවා. ≈ අංකය තමයි තනියම සෙල්ලම් කරන කෙනෙකුට ඉවර කරන්න අනුකරණය කරපු සාමාන්‍ය වට ගාණ. පුවරුවක් ඔබන්න, ඔයා පටන් ගන්නේ ඒකෙන්මයි.",
      play: "සෙල්ලම් කරන්න →",
      avg: function (n) { return "වට ≈" + n + "ක්"; },
      avgTitle: function (size) { return "තනියම සෙල්ලම් කරන කෙනෙකුට " + size + "ට යන්න අනුකරණය කරපු සාමාන්‍ය වට ගාණ"; }, squares: function (n) { return "කොටු " + n + "ක්"; },
      difficultyOf: function (n) { return "අමාරුකම 5න් " + n; },
      snakesLadders: function (s, l) { return "සර්පයෝ " + s + " · ඉණිමං " + l; },
      boardScore: function (h, a) { return "Human " + h + " — " + a + " Site Agent"; },
      unplayed: "තාම සෙල්ලම් කරලා නෑ",
      boardAria: function (name, avg, d, size) { return name + " සෙල්ලම් කරන්න — කොටු " + size + "ක්" + (d ? ", අමාරුකම 5න් " + d : "") + ", තනියම යන කෙනෙකුට වට " + avg + "ක් විතර"; },
      shelfTitle: "මෙතෙක් රාක්කය",
      shelfIntro: "එක සෙල්ලමයි, අවංකවම ලේබල් කරලා. එන්න තියෙනවා කියන කාඩ් ගොඩකට වඩා, හොඳ එක සෙල්ලමක් තියෙන රාක්කයක් පෙන්වන එක මම කැමතියි.",
      emptyTitle: "ඊළඟ එකට ඉඩ",
      emptyBody: "දෙවෙනි සෙල්ලමක් ඇත්තටම තියෙනකම් මේ ඉඩ හිස්වම තියෙනවා — බොරු ඇතුළත් කිරීම් නෑ, මට තියාගන්න බැරි නිකුත් කරන දිනත් නෑ. මෙතන මොනවා හරි මතුවුණොත්, ඒක සෙල්ලම් කරන්න පුළුවන්, offline දුවන, ඔයාගේ බස් ගමනට වටින දෙයක් නිසායි.",
      footProse: "ශ්‍රී ලංකාවේ දියතලාවේ ඉන්න ඉන්ද්‍රජිත් බණ්ඩාර හැදුවේ. මෙතන ඔක්කොම දුවන්නේ ඔයාගේ browser එක ඇතුළේ: ලකුණු, save කරපු game එකයි පූසාගේ mood එකයි ඔයාගේ device එකෙන් පිටට යන්නේ නැහැ, කිසිම දෙයක් track වෙන්නෙත් නැහැ.",
      footHome: "← මුලට", footLab: "Lab එක", footNote: "cookies නෑ · tracking නෑ · ලකුණු තියෙන්නේ ඔයාගේ browser එකේ",
      tod: { morning: "කොළඹට උදේ", day: "කොළඹට දවාල", evening: "කොළඹට හැන්දෑව", night: "කොළඹට රෑ" },
      langButton: "English",
      title: "Games — ඉන්ද්‍රජිත් බණ්ඩාර"
    }
  };

  /* The Agent's remarks. Four per mood, because a cat with one line is
     a signpost, and tapping it should be worth doing twice. */
  var LINES = {
    inviting: {
      en: [
        "No games yet. I've been practising my innocent face.",
        "The board's set and the snakes are fed. Mostly.",
        "One game. That's all I need to become insufferable.",
        "You pick the board. I'll bring the opinions."
      ],
      si: [
        "තාම එක සෙල්ලමක්වත් නෑ. මම මගේ අහිංසක මූණ පුහුණු වෙවී හිටියේ.",
        "පුවරුව ලෑස්තියි, සර්පයන්ට කවලත් ඉවරයි. බොහෝ දුරට.",
        "එක සෙල්ලමයි ඕනි. ඊට පස්සේ මම ඉවසන්න බැරි කෙනෙක් වෙනවා.",
        "පුවරුව ඔයා තෝරන්න. අදහස් මම ගේන්නම්."
      ]
    },
    sulky: {
      en: [
        "You're ahead. I've checked the dice twice. They're fair. Annoyingly.",
        "This scoreboard is a draft. It will be revised.",
        "I simulated you losing 10,000 times. Reality is being uncooperative.",
        "Enjoy it. The snake on 99 knows your name now."
      ],
      si: [
        "ඔයා ඉස්සරහින්. මම දාදු දෙපාරක්ම පරීක්ෂා කළා. ඒවා සාධාරණයි. ඒක තමයි කරදරේ.",
        "මේ ලකුණු පුවරුව තාම කෙටුම්පතක්. ඒක සංශෝධනය වෙනවා.",
        "මම ඔයා පරදිනවා 10,000 වතාවක් අනුකරණය කළා. ඇත්ත ලෝකේ සහයෝගය දෙන්නේ නෑ.",
        "සතුටු වෙන්න. 99 කොටුවේ සර්පයා දැන් ඔයාගේ නම දන්නවා."
      ]
    },
    smug: {
      en: [
        "I don't gloat. I simply keep the scoreboard where everyone can see it.",
        "Ahead, yes. I'd offer a rematch, but mercy isn't in my instructions.",
        "The cat remains undefeated in spirit, and mostly in fact.",
        "You can pick an easier board. I won't tell anyone. I'll tell the snakes."
      ],
      si: [
        "මම උදම් වෙන්නේ නෑ. මම නිකම්ම ලකුණු පුවරුව හැමෝටම පේන තැනක තියනවා විතරයි.",
        "ඔව්, මම ඉස්සරහින්. ආයෙත් සෙල්ලම් කරමු කියන්න තිබුණා, ඒත් දයාව මගේ උපදෙස්වල නෑ.",
        "පූසා ආත්මයෙන් පරාජය වෙලාම නෑ. ඇත්තටමත් බොහෝ දුරට නෑ.",
        "ලේසි පුවරුවක් තෝරගන්න පුළුවන්. මම කාටවත් කියන්නේ නෑ. සර්පයන්ට නම් කියනවා."
      ]
    },
    tense: {
      en: [
        "Level. Nobody blink. Especially not the snake on 99.",
        "A tie is just a win that hasn't chosen me yet.",
        "We're even, and I've stopped pretending to be relaxed about it.",
        "Next game decides everything. No pressure. Enormous pressure."
      ],
      si: [
        "සමානයි. කවුරුත් ඇස් පිල්ලම් ගහන්න එපා. විශේෂයෙන් 99 කොටුවේ සර්පයා.",
        "සම තත්ත්වය කියන්නේ තාම මාව තෝරගත්තේ නැති ජයග්‍රහණයක්.",
        "අපි සමානයි, මම ඒ ගැන සන්සුන් වගේ රඟපාන එක නැවැත්තුවා.",
        "ඊළඟ සෙල්ලම හැමදේම තීරණය කරනවා. පීඩනයක් නෑ. ලොකුම ලොකු පීඩනයක් තියෙනවා."
      ]
    }
  };

  function t() { return STRINGS[prefs.lang] || STRINGS.en; }
  function boardName(b) { return prefs.lang === "si" ? b.nameSi : b.name; }

  /* ======================================================================
     The mood. One scoreboard in, one cat out.
     ====================================================================== */

  function moodOf(score) {
    if (!score.games) return "inviting";
    if (score.human > score.agent) return "sulky";
    if (score.agent > score.human) return "smug";
    return "tense";
  }

  /* The game's own cat, with an expression drawn over it in the same
     0 0 100 100 box: brows, lids, a mouth over the muzzle, and one
     prop per mood — because a tilted crown says "smug" faster than
     any eyebrow can. */
  var EXPRESSIONS = {
    inviting:
      '<path d="M28 42 q8 -6 16 -2 M56 40 q8 -4 16 2" stroke="#6b3d10" stroke-width="3.6" fill="none" stroke-linecap="round"/>' +
      '<ellipse cx="50" cy="75" rx="13" ry="8" fill="#fdeeda"/>' +
      '<path d="M41 73 q9 9 18 0 q-3 8 -9 8 q-6 0 -9 -8Z" fill="#7a3524"/>' +
      '<g transform="rotate(14 86 84)"><rect x="74" y="72" width="24" height="24" rx="6" fill="#fdf3dc" stroke="#c9b088" stroke-width="2.2"/>' +
      '<g fill="#33200f"><circle cx="80" cy="78" r="2.8"/><circle cx="92" cy="78" r="2.8"/><circle cx="86" cy="84" r="2.8"/><circle cx="80" cy="90" r="2.8"/><circle cx="92" cy="90" r="2.8"/></g></g>' +
      '<g stroke="#c98a1b" stroke-width="2.6" stroke-linecap="round"><path d="M8 22 v10 M3 27 h10"/><path d="M94 12 v8 M90 16 h8"/></g>',
    sulky:
      '<path d="M27 39 L45 47 M73 39 L55 47" stroke="#6b3d10" stroke-width="4.4" fill="none" stroke-linecap="round"/>' +
      '<path d="M28 51 a8 8 0 0 1 16 0 Z" fill="#f09a3e"/><path d="M56 51 a8 8 0 0 1 16 0 Z" fill="#f09a3e"/>' +
      '<ellipse cx="50" cy="75" rx="13" ry="8" fill="#fdeeda"/>' +
      '<path d="M42 78 q8 -5 16 0" stroke="#8a4a2a" stroke-width="3" fill="none" stroke-linecap="round"/>' +
      '<g><ellipse cx="82" cy="10" rx="17" ry="9" fill="#7a8a96"/><ellipse cx="70" cy="14" rx="12" ry="7.5" fill="#8a9aa6"/>' +
      '<g stroke="#4a7a9a" stroke-width="2.6" stroke-linecap="round"><path d="M72 24 l-3 7"/><path d="M84 24 l-3 7"/><path d="M95 22 l-3 7"/></g></g>',
    smug:
      '<path d="M28 44 q8 -4 16 -1 M56 43 q8 -3 16 1" stroke="#6b3d10" stroke-width="3.4" fill="none" stroke-linecap="round"/>' +
      '<path d="M27.5 53 a8.5 8.5 0 0 1 17 0 Z" fill="#f09a3e"/><path d="M55.5 53 a8.5 8.5 0 0 1 17 0 Z" fill="#f09a3e"/>' +
      '<path d="M28 53 q8 3 16 0 M56 53 q8 3 16 0" stroke="#c46a17" stroke-width="2.4" fill="none" stroke-linecap="round"/>' +
      '<ellipse cx="50" cy="75" rx="13" ry="8" fill="#fdeeda"/>' +
      '<path d="M42 74 q11 7 19 -2" stroke="#8a4a2a" stroke-width="3.2" fill="none" stroke-linecap="round"/>' +
      '<g transform="rotate(-13 34 12)"><path d="M14 22 L11 4 L24 12 L33 0 L42 12 L55 4 L52 22Z" fill="#e9b93f" stroke="#a87a10" stroke-width="2.2" stroke-linejoin="round"/>' +
      '<circle cx="24" cy="17" r="2.6" fill="#c23b4a"/><circle cx="34" cy="15" r="3" fill="#1a6b7a"/><circle cx="44" cy="17" r="2.6" fill="#7a4a8a"/></g>' +
      '<g stroke="#c98a1b" stroke-width="2.6" stroke-linecap="round"><path d="M92 30 v10 M87 35 h10"/></g>',
    tense:
      '<path d="M27 46 L45 38 M73 46 L55 38" stroke="#6b3d10" stroke-width="4" fill="none" stroke-linecap="round"/>' +
      '<circle cx="36" cy="54" r="9.5" fill="none" stroke="#fdf3dc" stroke-width="3"/><circle cx="64" cy="54" r="9.5" fill="none" stroke="#fdf3dc" stroke-width="3"/>' +
      '<ellipse cx="50" cy="75" rx="13" ry="8" fill="#fdeeda"/>' +
      '<ellipse cx="50" cy="76" rx="4.6" ry="5.6" fill="#7a3524"/>' +
      '<g fill="#5a9ac4"><path d="M90 34 q6 10 0 15 q-6 -5 0 -15Z"/><path d="M8 44 q5 8 0 12 q-5 -4 0 -12Z"/><path d="M96 58 q4.4 7.4 0 11 q-4.4 -3.6 0 -11Z"/></g>'
  };

  var mood = moodOf(store.score);
  var lineIndex = Math.floor(Math.random() * LINES[mood].en.length);

  function renderMood() {
    var s = store.score, L = t();
    $("mood-card").dataset.mood = mood;
    $("agent-cat-art").innerHTML =
      '<svg viewBox="0 0 100 100" aria-hidden="true">' + A.ANIMALS.cat.art + EXPRESSIONS[mood] + "</svg>";
    $("agent-cat").setAttribute("aria-label", L.catAria);
    $("cat-hint").textContent = L.catHint;
    $("mood-who").textContent = L.moodWho + " · " + L.moods[mood];
    $("mood-line").textContent = "“" + LINES[mood][prefs.lang][lineIndex] + "”";
    $("score-human").textContent = s.human;
    $("score-agent").textContent = s.agent;
    $("token-human").innerHTML = A.tokenSVG(prefs.tokens[0], 0);
    $("token-agent").innerHTML = A.tokenSVG(prefs.tokens[1], 1);
    $("score-note").textContent =
      (s.games ? L.gamesPlayed(s.games) : L.noGames) +
      (s.duo ? L.duoNote(s.duo) : "") + " " + L.scoreLocal;
  }
  $("agent-cat").addEventListener("click", function () {
    lineIndex = (lineIndex + 1) % LINES[mood].en.length;
    $("mood-line").textContent = "“" + LINES[mood][prefs.lang][lineIndex] + "”";
  });

  /* ======================================================================
     Resume. Only when the game itself left an unfinished game behind —
     same test offerResume() uses in there.
     ====================================================================== */

  function renderResume() {
    var saved = store.saved, L = t();
    var card = $("resume-card");
    if (!saved || !saved.state || saved.state.winner !== null || !saved.state.totalRolls) {
      card.hidden = true; return;
    }
    /* Prefer the board the game actually saved. Custom, daily, seasonal
       and the different-sized boards have no entry boardById can find,
       and its silent fallback used to draw Sinharaja with somebody
       else's positions on it. Old saves (no embedded board) migrate
       through core.js, which resolves them by id. */
    var migrated = C.migrateState ? C.migrateState(saved.state) : null;
    var board = (migrated && migrated.board) || saved.state.board || C.boardById(saved.state.boardId);
    var th = A.THEMES[board.themeId || board.id] || A.THEMES.sinharaja;
    var names = saved.mode === "duo" ? ["Human 1", "Human 2"] : ["Human", "Site Agent"];
    names = names.slice(0, (saved.state.players || []).length || 2);
    var tokens = saved.tokens || prefs.tokens;
    card.hidden = false;
    var thumb = $("resume-thumb");
    thumb.style.setProperty("--frame-a", th.frame[0]);
    thumb.style.setProperty("--frame-b", th.frame[1]);
    thumb.style.setProperty("--frame-c", th.frame[2]);
    thumb.className = "resume-thumb board-preview";
    var inner = $("resume-thumb-inner");
    var boardKey = board.id + ":" + JSON.stringify([board.snakes, board.ladders, board.size || 100]);
    if (inner.dataset.board !== boardKey) {
      inner.innerHTML = "";
      inner.appendChild(A.boardPreview(board));
      inner.dataset.board = boardKey;
    }
    $("resume-title").textContent = L.resumeTitle(boardName(board));
    $("resume-where").innerHTML = names.map(function (name, i) {
      var pos = saved.state.players[i].pos || 0;
      var animal = A.ANIMALS[tokens[i]] ? tokens[i] : (i ? "cat" : "elephant");
      return '<span><span class="token-mini">' + A.tokenSVG(animal, i) + "</span>" +
        name + " · " + (pos ? L.onSquare(pos) : L.offBoard) + "</span>";
    }).join("");
  }

  /* ======================================================================
     All eighteen boards. The cards exist in the HTML already (links and all,
     for anyone without JavaScript); this paints the true preview into
     each one and keeps the words in the chosen language.
     ====================================================================== */

  /* Difficulty dots belong to the classic ten only, and the engine
     carries them on those boards. The different and seasonal boards
     state their squares instead of borrowing a difficulty nobody
     simulated for them. */
  var cards = Array.prototype.slice.call(document.querySelectorAll(".board-card"));


  function renderCards() {
    var L = t();
    cards.forEach(function (card) {
      var board = C.findBoard(card.dataset.board) || C.boardById(card.dataset.board);
      var th = A.THEMES[board.themeId || board.id] || A.THEMES.sinharaja;
      var size = C.boardSize(board), avgRolls = board.avg || th.avg;
      card.querySelector(".board-name").textContent = boardName(board);
      var alt = card.querySelector(".board-name-alt");
      alt.textContent = prefs.lang === "si" ? board.name : board.nameSi;
      alt.lang = prefs.lang === "si" ? "en" : "si";
      /* New and seasonal boards carry their own mood in core.js; the
         classic ten keep theirs with the paint, in art.js. */
      card.querySelector(".board-mood").textContent =
        prefs.lang === "si" ? (board.moodSi || th.moodSi) : (board.mood || th.mood);
      var dots = card.querySelector(".difficulty");
      if (dots && board.difficulty) {
        dots.setAttribute("aria-label", L.difficultyOf(board.difficulty));
        dots.title = L.difficultyOf(board.difficulty);
      }
      var squares = card.querySelector(".board-squares");
      if (squares) squares.textContent = L.squares(size);
      var tag = card.querySelector('[data-tag="seasonal"]');
      if (tag) tag.textContent = L.seasonalTag;
      var avg = card.querySelector(".board-avg");
      avg.textContent = L.avg(avgRolls); avg.title = L.avgTitle(size);
      card.querySelector(".board-counts").textContent =
        L.snakesLadders(Object.keys(board.snakes).length, Object.keys(board.ladders).length);
      var e = store.score.boards[board.id];
      var chip = card.querySelector(".board-score");
      if (e && e.games) {
        chip.textContent = L.boardScore(e.human, e.agent);
        chip.classList.remove("unplayed");
      } else {
        chip.textContent = L.unplayed;
        chip.classList.add("unplayed");
      }
      card.setAttribute("aria-label", L.boardAria(boardName(board), avgRolls, board.difficulty, size));
    });
  }

  /* ======================================================================
     Colombo light, the game's way: real Asia/Colombo time, four phases.
     ====================================================================== */

  function updateTimeOfDay() {
    var hour, label = "";
    try {
      var parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Colombo", hour: "2-digit", minute: "2-digit", hourCycle: "h23"
      }).formatToParts(new Date());
      var get = function (k) { return parts.find(function (p) { return p.type === k; }).value; };
      hour = Number(get("hour")); label = get("hour") + ":" + get("minute");
    } catch (e) { hour = new Date().getHours(); }
    var phase = params.get("tod") ||
      (hour >= 5 && hour < 10 ? "morning" : hour >= 10 && hour < 16 ? "day" : hour >= 16 && hour < 19 ? "evening" : "night");
    $("tod-overlay").className = "tod-overlay " + phase;
    $("tod-chip").textContent = t().tod[phase] + (label ? " · " + label : "");
  }

  /* ======================================================================
     The hero: a zoomed fragment of a board (Sinharaja's forest behind
     the tiles, 100 in gold at the top left), one big banded snake
     drawn by the game's buildSnake, a sleeping neighbour, the Agent's
     cat watching from a corner, and your own token learning the same
     lesson every ten seconds. The swallow follows animateSwallow() in
     the game beat for beat — startle, tremble, jaw, gulp, the bulge
     travelling the spine with you ghosted inside it, pop, dizzy stars.
     Reduced motion gets the composed still: snake awake, token in
     front of it, nobody eaten.
     ====================================================================== */

  var hero = (function () {
    var th = A.THEMES.sinharaja;
    var svg = A.el("svg", { viewBox: "0 0 1000 600", preserveAspectRatio: "xMidYMid slice", "aria-hidden": "true", focusable: "false" });
    var defs = A.el("defs", null, svg);
    var grad = A.el("linearGradient", { id: "heroSky", x1: "0", y1: "0", x2: "0", y2: "1" }, defs);
    A.el("stop", { offset: "0", "stop-color": th.sky[0] }, grad);
    A.el("stop", { offset: "1", "stop-color": th.sky[1] }, grad);
    A.el("rect", { width: 1000, height: 600, fill: "url(#heroSky)" }, svg);
    var sc = A.el("g", { transform: "scale(1 0.6)" }, svg);
    sc.innerHTML = A.SCENERY.forest(th);

    /* Rows 9 down to 4, numbers and checker phase exactly as the game
       numbers them, tiles rounded and gapped like its CSS grid. */
    for (var r = 0; r < 6; r++) {
      var row = 9 - r;
      for (var col = 0; col < 10; col++) {
        var n = row % 2 === 0 ? row * 10 + col + 1 : row * 10 + (10 - col);
        A.el("rect", { x: col * 100 + 3, y: r * 100 + 3, width: 94, height: 94, rx: 15,
                       fill: n === 100 ? "#e9b93f" : ["rgba(248,242,220,.70)", "rgba(214,226,188,.55)"][(row + col) % 2 ? 1 : 0],
                       stroke: n === 100 ? "rgba(122,79,8,.55)" : "none", "stroke-width": 3 }, svg);
        var txt = A.el("text", { x: col * 100 + 12, y: r * 100 + 30, "font-size": 21, "font-weight": "700",
                                 "font-family": "ui-monospace,Menlo,monospace",
                                 fill: n === 100 ? "#6d4703" : th.ink, opacity: n === 100 ? 1 : .8 }, svg);
        txt.textContent = n;
        if (n === 100) {
          var star = A.el("g", { transform: "translate(24 30) scale(1.1)", color: "#8a5d06", opacity: .92 }, svg);
          star.innerHTML = A.ICONS.star.replace(/^<svg[^>]*>|<\/svg>$/g, "");
        }
      }
    }

    /* A ladder to lean the composition on, and a small sleeping snake
       who has seen all of this before. */
    A.buildLadder(0, 0, th.ladder, A.el("g", null, svg),
      { A: { x: 150, y: 570 }, B: { x: 330, y: 150 } });
    var sleeper = A.buildSnake(0, 0, "#c9702c", 2, A.el("g", null, svg), {
      H: { x: 205, y: 95 }, T: { x: 90, y: 300 }, seed: 41, bends: 2, amp: 46,
      bounds: [30, 30, 970, 570], maxW: 34, headScale: 0.92
    });

    var snakeLayer = A.el("g", null, svg);
    var snake = A.buildSnake(0, 0, "#2e7d4f", 0, snakeLayer, {
      H: { x: 655, y: 205 }, T: { x: 140, y: 505 }, seed: 7, bends: 2, amp: 88,
      bounds: [40, 40, 960, 565], maxW: 63, headScale: 1.62
    });

    function makeToken(animal, player, size) {
      var g = A.el("g", null, svg);
      var inner = A.el("g", null, g);
      inner.innerHTML = A.tokenMarkup(animal, player);
      return {
        g: g,
        set: function (x, y, s, rot, opacity) {
          g.setAttribute("transform", "translate(" + x + " " + y + ") rotate(" + (rot || 0) +
            ") scale(" + (size * (s === undefined ? 1 : s)) + ") translate(-50 -50)");
          g.setAttribute("opacity", opacity === undefined ? 1 : opacity);
        }
      };
    }
    var cat = makeToken("cat", 1, 1.02);
    var token = makeToken(prefs.tokens[0], 0, 1.22);

    /* Dizzy stars and the pop sparkles, drawn once and posed per frame. */
    var dizzy = A.el("g", { opacity: 0, color: "#c98a1b" }, svg);
    var dizzyStars = [0, 1, 2].map(function () {
      var g = A.el("g", null, dizzy);
      g.innerHTML = A.ICONS.star.replace(/^<svg[^>]*>|<\/svg>$/g, "");
      return g;
    });
    var sparks = A.el("g", { opacity: 0 }, svg);
    var sparkDots = [];
    for (var i = 0; i < 9; i++) {
      sparkDots.push(A.el("circle", { r: 5 + (i % 3) * 2.4, fill: ["#e9b93f", "#7ac74f", "#fdf3dc"][i % 3] }, sparks));
    }

    $("hero-scene").insertBefore(svg, $("hero-scene").firstChild);

    var facing = snake.facing();
    var startle = { x: clamp(snake.H.x + facing.x * 196, 90, 925), y: clamp(snake.H.y + facing.y * 196, 80, 520) };
    var entry = { x: 1060, y: clamp(startle.y - 30, 70, 500) };
    var tailHome = { x: 238, y: 538 };
    var CAT = { x: 862, y: 498 };

    function easeInOut(x) { return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
    function easeOut(x) { return 1 - Math.pow(1 - x, 3); }
    function seg(t, a, b) { return clamp((t - a) / (b - a), 0, 1); }
    /* A hop between two points, with the game's squash left to the caller. */
    function hop(p, q, x, height) {
      return { x: lerp(p.x, q.x, x), y: lerp(p.y, q.y, x) - Math.sin(x * Math.PI) * height };
    }
    function hops(p, q, x, count, height) {
      var i = Math.min(count - 1, Math.floor(x * count)), local = x * count - i;
      var a = { x: lerp(p.x, q.x, i / count), y: lerp(p.y, q.y, i / count) };
      var b = { x: lerp(p.x, q.x, (i + 1) / count), y: lerp(p.y, q.y, (i + 1) / count) };
      return hop(a, b, local, height);
    }

    var LOOP = 9.8;
    function pose(t) {
      t = ((t % LOOP) + LOOP) % LOOP;
      /* The body never stops undulating; the head sway fades out while
         the jaw is busy, because the mouth maths ignores it. */
      snake.setPhase(1.25 * Math.sin(t * 1.35));
      var swayGate = 1 - seg(t, 2.3, 2.6) + seg(t, 4.2, 4.8);
      snake.setHeadSway(3.4 * Math.sin(t * 1.35 + 0.7) * clamp(swayGate, 0, 1));
      sleeper.setPhase(0.5 * Math.sin(t * 0.7 + 2));

      var awake = t > 2.0 && t < 8.5;
      snake.group.classList.toggle("awake", awake);
      snake.group.classList.toggle("eating", t > 2.5 && t < 6.6);
      dizzy.setAttribute("opacity", 0);
      sparks.setAttribute("opacity", 0);
      snake.setBulge(null);

      /* The cat startles at the gulp and again at the pop. */
      var catHop = 0;
      [3.95, 6.5].forEach(function (at) {
        var x = seg(t, at, at + 0.5);
        if (t >= at && t < at + 0.5) catHop = Math.sin(x * Math.PI) * 34;
      });
      cat.set(CAT.x, CAT.y - catHop, 1, catHop ? -7 : Math.sin(t * 1.1) * 2.4);

      if (t < 0.9) {                                   /* asleep; nobody here yet */
        snake.setMouth(0); token.set(entry.x, entry.y, 1, 0, 0);
      } else if (t < 2.5) {                            /* you hop in, oblivious */
        snake.setMouth(0);
        var x1 = seg(t, 0.9, 2.5);
        var p1 = hops(entry, startle, easeInOut(x1) * 0.999, 3, 58);
        token.set(p1.x, p1.y, 1, Math.sin(x1 * Math.PI * 3) * 7, seg(t, 0.9, 1.15));
      } else if (t < 3.45) {                           /* oh no. oh no no no */
        var x2 = seg(t, 2.5, 3.3);
        var back = Math.sin(clamp(seg(t, 2.5, 2.85), 0, 1) * Math.PI);
        snake.setMouth(easeOut(x2));
        token.set(startle.x + facing.x * back * 26 + Math.sin(t * 52) * 3.6 * x2,
                  startle.y + facing.y * back * 26 - back * 22, 1,
                  (facing.x > 0 ? -13 : 13) + Math.sin(t * 46) * 5 * x2);
      } else if (t < 3.95) {                           /* in it goes */
        var x3 = seg(t, 3.45, 3.95), e3 = x3 * x3 * x3, mouth = snake.mouthPoint();
        snake.setMouth(1 - Math.max(0, x3 - 0.82) * 2.2);
        token.set(lerp(startle.x, mouth.x, e3),
                  lerp(startle.y, mouth.y + 8, e3) - Math.sin(x3 * Math.PI) * 18,
                  lerp(1, 0.28, Math.pow(e3, 1.3)), lerp(-13, 36, e3), 1 - seg(x3, 0.92, 1));
      } else if (t < 4.25) {                           /* one satisfied gulp */
        var x4 = seg(t, 3.95, 4.25);
        snake.setMouth(Math.sin(x4 * Math.PI) * 0.16);
        snake.setBulge(0.02, Math.sin(x4 * Math.PI / 2));
        token.set(snake.H.x, snake.H.y, 0.2, 0, 0);
      } else if (t < 6.5) {                            /* the long way down */
        var x5 = seg(t, 4.25, 6.5), e5 = easeInOut(x5);
        var tt = lerp(0.02, 0.975, e5);
        var pulse = 1 + Math.sin(x5 * Math.PI * 7) * 0.09;
        snake.setMouth(0);
        snake.setBulge(tt, pulse * (tt > 0.93 ? 1 - (tt - 0.93) * 5 : 1));
        var p5 = snake.pointAt(tt);
        token.set(p5.x, p5.y + 4, 0.62, Math.sin(x5 * Math.PI * 7) * 14, 0.5);
      } else if (t < 6.95) {                           /* and out the tail */
        var x6 = seg(t, 6.5, 6.95), tip = snake.pointAt(1);
        snake.setMouth(0);
        var p6 = hop(tip, tailHome, easeOut(x6), 92);
        token.set(p6.x, p6.y, lerp(0.45, 1, easeOut(x6)), Math.sin(x6 * Math.PI) * -18);
        sparks.setAttribute("opacity", 1 - x6);
        sparkDots.forEach(function (d, i) {
          var a = i / sparkDots.length * Math.PI * 2 + 0.4, r = 16 + easeOut(x6) * 74;
          d.setAttribute("cx", tip.x + Math.cos(a) * r);
          d.setAttribute("cy", tip.y + Math.sin(a) * r * 0.8);
        });
      } else if (t < 8.1) {                            /* dizzy, reconsidering */
        snake.setMouth(0);
        token.set(tailHome.x, tailHome.y + Math.sin(t * 3.2) * 3, 1, Math.sin(t * 2.4) * 9);
        dizzy.setAttribute("opacity", seg(t, 6.95, 7.2) * (1 - seg(t, 7.8, 8.1)));
        dizzyStars.forEach(function (g, i) {
          var a = t * 3.4 + i * (Math.PI * 2 / 3);
          g.setAttribute("transform", "translate(" + (tailHome.x + Math.cos(a) * 52 - 14) + " " +
            (tailHome.y - 66 + Math.sin(a) * 15 - 14) + ") scale(0.58) rotate(" + (t * 160 + i * 40) + " 24 24)");
        });
      } else if (t < 9.0) {                            /* walk it off */
        snake.setMouth(0);
        var x7 = seg(t, 8.1, 9.0);
        var p7 = hops(tailHome, { x: 560, y: 660 }, x7 * 0.999, 2, 42);
        token.set(p7.x, p7.y, 1, Math.sin(x7 * Math.PI * 2) * 6, 1 - seg(x7, 0.72, 1));
      } else {
        snake.setMouth(0); token.set(entry.x, entry.y, 1, 0, 0);
      }
    }

    function still() {
      /* The composed frame: snake awake and pleased, you in front of
         it, cat supervising. Nothing moves, nothing gets eaten. */
      snake.setPhase(0.9); snake.setHeadSway(0); sleeper.setPhase(0.3);
      snake.group.classList.add("awake");
      snake.setMouth(0.14); snake.setBulge(null);
      token.set(startle.x, startle.y, 1, -8);
      cat.set(CAT.x, CAT.y, 1, 0);
      dizzy.setAttribute("opacity", 0); sparks.setAttribute("opacity", 0);
    }

    return { pose: pose, still: still, snake: snake, LOOP: LOOP };
  })();

  /* The loop only runs while somebody can see it: off screen or in a
     background tab, the snake rests and the phone keeps its battery. */
  var heroClock = { t: 0.4, last: null, raf: null, visible: true };
  function heroFrame(now) {
    heroClock.raf = null;
    if (!heroClock.visible || document.hidden || reducedMotion()) return;
    if (heroClock.last !== null) heroClock.t += Math.min(0.1, (now - heroClock.last) / 1000);
    heroClock.last = now;
    hero.pose(heroClock.t);
    heroClock.raf = requestAnimationFrame(heroFrame);
  }
  function heroSync() {
    if (reducedMotion()) {
      if (heroClock.raf) cancelAnimationFrame(heroClock.raf);
      heroClock.raf = null; heroClock.last = null;
      hero.still();
      return;
    }
    if (heroClock.visible && !document.hidden && !heroClock.raf) {
      heroClock.last = null;
      heroClock.raf = requestAnimationFrame(heroFrame);
    }
  }
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      heroClock.visible = entries[0].isIntersecting; heroSync();
    }, { rootMargin: "80px" }).observe($("hero-scene"));
  }
  document.addEventListener("visibilitychange", heroSync);
  window.addEventListener("portfolio:preferences", heroSync);

  /* ======================================================================
     The warm-up die: the game's CSS cube and tumble, rolling the
     engine's fair die. The cube lands on the face core.js actually
     rolled — there's no friendlier number hiding underneath.
     ====================================================================== */

  var PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  var FACE_ROTATION = { 1: [0, 0], 6: [0, 180], 3: [0, -90], 4: [0, 90], 2: [-90, 0], 5: [90, 0] };
  var diceRotation = { x: -18, y: 24 }, diceBusy = false;

  (function buildDice() {
    var cube = $("dice");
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
  })();
  function setDice(rx, ry, lift) {
    $("dice").style.transform = "translateY(" + (-lift) + "px) rotateX(" + rx + "deg) rotateY(" + ry + "deg)";
    var air = clamp(lift / 60, 0, 1), shadow = $("dice-shadow");
    shadow.style.transform = "scale(" + (1 - air * 0.45) + ")";
    shadow.style.opacity = 1 - air * 0.6;
  }
  function tween(ms, fn, done) {
    if (reducedMotion() || ms <= 0) { fn(1, 1); if (done) done(); return; }
    var start = performance.now();
    (function frame(now) {
      var x = clamp((now - start) / ms, 0, 1);
      fn(1 - Math.pow(1 - x, 2.6), x);
      if (x < 1) requestAnimationFrame(frame); else if (done) done();
    })(start);
  }
  $("dice-btn").addEventListener("click", function () {
    if (diceBusy) return;
    diceBusy = true; $("dice-btn").disabled = true;
    var die = C.rollDie(), base = FACE_ROTATION[die];
    function target(current, want, minSpin) {
      var v = want;
      while (v < current + minSpin) v += 360;
      return v;
    }
    var fromX = diceRotation.x, fromY = diceRotation.y;
    var toX = target(fromX, base[0], 540 + Math.random() * 180);
    var toY = target(fromY, base[1], 360 + Math.random() * 240);
    diceRotation = { x: toX, y: toY };
    tween(820, function (eased, x) {
      var bounce = Math.abs(Math.sin(Math.PI * 3.2 * x)) * 54 * Math.pow(1 - x, 1.25);
      setDice(lerp(fromX, toX, eased), lerp(fromY, toY, eased), x >= 1 ? 0 : bounce + 8 * (1 - x));
    }, function () {
      setDice(toX, toY, 0);
      diceBusy = false; $("dice-btn").disabled = false;
      var L = t();
      $("dice-result").innerHTML = "<strong>" + L.diceRolled(die) + "</strong> " + L.diceQuips[die];
      $("dice-result").dataset.die = die;
    });
  });

  /* ======================================================================
     Language and theme. The language is the game's own preference, so
     choosing සිංහල here means the game opens in Sinhala too.
     ====================================================================== */

  function applyLanguage() {
    var L = t();
    document.documentElement.lang = prefs.lang;
    document.title = L.title;
    document.querySelectorAll("[data-i18n]").forEach(function (n) {
      var v = L[n.dataset.i18n];
      if (typeof v === "string") n.textContent = v;
    });
    document.querySelectorAll("[data-i18n-aria]").forEach(function (n) {
      var v = L[n.dataset.i18nAria];
      if (typeof v === "string") n.setAttribute("aria-label", v);
    });
    document.querySelectorAll("[data-games-lang]").forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.dataset.gamesLang === prefs.lang));
    });
    var rolled = $("dice-result").dataset.die;
    if (rolled) $("dice-result").innerHTML = "<strong>" + L.diceRolled(rolled) + "</strong> " + L.diceQuips[rolled];
    else $("dice-result").textContent = L.diceIdle;
    renderMood(); renderResume(); renderCards(); updateTimeOfDay();
  }
  document.querySelectorAll("[data-games-lang]").forEach(function (b) {
   b.addEventListener("click", function () {
    if (b.dataset.gamesLang === prefs.lang) return;
    prefs.lang = b.dataset.gamesLang;
    var fresh = readStore();              /* never clobber a newer game */
    fresh.prefs.lang = prefs.lang;
    store = fresh; mood = moodOf(store.score);
    try { localStorage.setItem(STORE_KEY, JSON.stringify(fresh)); } catch (e) {}
    applyLanguage();
   });
  });
  $("theme-toggle").addEventListener("click", function () {
    var P = window.PortfolioPreferences;
    if (P) P.setTheme(P.effectiveTheme === "dark" ? "light" : "dark");
  });

  /* Previews after the words, in idle slices if the browser offers
     them, so eighteen painted boards never hold up the first paint. */
  applyLanguage();
  heroSync();
  setInterval(updateTimeOfDay, 5 * 60 * 1000);
  var queue = cards.slice();
  (function paintNext() {
    var card = queue.shift();
    if (!card) return;
    var inner = card.querySelector(".preview-inner");
    if (!inner.querySelector("svg")) inner.appendChild(A.boardPreview(C.findBoard(card.dataset.board) || C.boardById(card.dataset.board)));
    if (queue.length) {
      if (window.requestIdleCallback) requestIdleCallback(paintNext, { timeout: 400 });
      else setTimeout(paintNext, 16);
    }
  })();

  /* The homepage's quiet reveal, same curve and distance: cards rise
     6px and settle, once. The hidden state is added from here, never
     from the stylesheet alone, so a page without JavaScript — or with
     reduced motion — simply shows everything. */
  (function reveal() {
    var reduced = (window.PortfolioPreferences && window.PortfolioPreferences.reduced) ||
      matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || !("IntersectionObserver" in window)) return;
    var els = document.querySelectorAll(".section-head, .window-card, .resume-card, .board-card, .term-card, .empty-slot");
    els.forEach(function (e, i) {
      e.classList.add("games-reveal");
      if (e.classList.contains("board-card")) e.style.transitionDelay = (Array.prototype.indexOf.call(e.parentNode.children, e) % 3) * 70 + "ms";
    });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.classList.add("is-in"); io.unobserve(en.target);
        setTimeout(function () { en.target.style.transitionDelay = ""; }, 700);
      });
    }, { rootMargin: "0px 0px -6% 0px", threshold: 0.08 });
    els.forEach(function (e) { io.observe(e); });
  })();

  /* A small handle for tests, like the game's __snakes. */
  window.__games = {
    mood: function () { return mood; },
    poseHero: function (seconds) { heroClock.visible = false; hero.pose(seconds); },
    stillHero: function () { heroClock.visible = false; hero.still(); },
    previews: function () { return document.querySelectorAll(".preview-inner svg").length; }
  };
})();
