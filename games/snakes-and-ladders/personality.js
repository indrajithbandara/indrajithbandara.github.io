/*
 * personality.js — the Site Agent notices what kind of game this is.
 *
 * BOUNDARY, ABSOLUTE: this module runs after the engine has applied a
 * roll. It receives events and positions, and it has no access to any
 * dice source, seed or future roll — including in seeded modes, where
 * peeking would be easy and is deliberately not done. The agent may
 * sound as though it knows the snakes. It doesn't get better rolls.
 * A test reads this file and fails if that stops being true.
 */
(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.SnakesPersonality = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  /* {snake} and {n} are filled in. Sinhala lines are written as Sinhala,
   * not word-for-word shadows; Indrajith should still give them a read. */
  var LINES = {
    sameSnakeHuman: {
      en: ["{snake} again. At this point you two should exchange numbers.", "That's {n} times {snake} has had you. I am keeping count, obviously."],
      si: ["ආයෙත් {snake}. මේ වෙද්දී ඔයාලා දෙන්නා දුරකථන අංකත් මාරු කරගන්න ඕනි.", "{snake} ඔයාව අල්ලගත්ත {n} වෙනි පාර මේක. මම ගණන් තියාගෙන ඉන්නේ, obviously."] },
    sameSnakeSelf: {
      en: ["{snake}. Again. I live here and I still walk into it.", "{n} times. {snake} and I need to talk."],
      si: ["{snake}. ආයෙත්. මම මෙහෙ ජීවත් වෙලත් තාම ඕකටම ඇවිදිනවා.", "{n} පාරක්. {snake} එක්ක මට කතා කරන්න දෙයක් තියෙනවා."] },
    namedSnakeHuman: {
      en: ["That was {snake}. {trait}, that one.", "{snake} says hello. Well, {snake} says nothing, but the bulge spoke volumes."],
      si: ["ඒ {snake}. හරිම {trait} කෙනෙක්.", "{snake} ආයුබෝවන් කියනවා. ඇත්තටම {snake} මොකුත් කියන්නේ නෑ, හැබැයි අර ගැටය ගොඩක් දේවල් කිව්වා."] },
    namedSnakeSelf: {
      en: ["{snake}. We have history, {snake} and I.", "I knew {snake} was there. Knowing is not the same as avoiding."],
      si: ["{snake}. අපිට ඉතිහාසයක් තියෙනවා, {snake} ටයි මටයි.", "{snake} එතන ඉන්නවා කියලා මම දැනගෙන හිටියා. දැනගැනීමයි මගඇරීමයි දෙකක්."] },
    comebackHuman: {
      en: ["You were more than forty squares behind. I checked. Twice.", "That comeback should not have been possible, and yet here we are."],
      si: ["ඔයා කොටු හතළිහකට වඩා පිටිපස්සෙන් හිටියා. මම බැලුවා. දෙපාරක්ම.", "අර නැවත පැමිණීම වෙන්න බැරි එකක්, ඒත් ඉතින් අපි මෙන්න මෙතන."] },
    comebackSelf: {
      en: ["Forty squares behind, and look at me now. The die is fair. I am merely smug.", "I never doubted. (I doubted constantly.)"],
      si: ["කොටු හතළිහක් පිටිපස්සෙන්, දැන් මාව බලන්න. කැටය සාධාරණයි. මම නිකම්ම ආඩම්බරයි.", "මට කවදාවත් සැක හිතුණේ නෑ. (මට හැමවෙලේම සැක හිතුණා.)"] },
    leadChange: {
      en: ["And the lead changes hands again. This board has no respect for anybody.", "Nobody is winning this game. The game is winning."],
      si: ["ඉදිරිය ආයෙත් අත මාරු වෙනවා. මේ පුවරුවට කා ගැනවත් ගෞරවයක් නෑ.", "කවුරුත් මේ සෙල්ලම දිනන්නේ නෑ. සෙල්ලම තමයි දිනන්නේ."] },
    bounceSnake: {
      en: ["You touched 100, bounced, and landed in a mouth. I have no joke for that. It is already complete.", "100, then a snake. The cruellest sentence in this game."],
      si: ["ඔයා 100 ඇල්ලුවා, ආපස්සට පැන්නා, කටක් ඇතුළටම වැටුණා. ඒකට මට විහිළුවක් නෑ. ඒක ඒ විදිහටම සම්පූර්ණයි.", "100, ඊට පස්සේ සර්පයෙක්. මේ සෙල්ලමේ කෲරම වාක්‍යය."] },
    longGame: {
      en: ["We have been here a while. The snakes are on first-name terms with us both.", "This game has chapters now."],
      si: ["අපි ටික වෙලාවක් මෙහෙ. සර්පයෝ දැන් අපි දෙන්නවම නමින් අඳුනනවා.", "මේ සෙල්ලමට දැන් පරිච්ඡේද තියෙනවා."] },
    manySnakesHuman: {
      en: ["{n} snakes. You are not unlucky, you are a guided tour.", "At {n} snakes I should probably stop smiling. Probably."],
      si: ["සර්පයෝ {n} දෙනෙක්. ඔයා අවාසනාවන්ත නෑ, ඔයා මාර්ගෝපදේශ චාරිකාවක්.", "සර්පයෝ {n}ක් වෙද්දී මම හිනා වෙන එක නවත්වන්න ඕනි ඇති. ඇති."] },
    manySnakesSelf: {
      en: ["{n} snakes. On my own website. There is a lesson here and I refuse it.", "I have met {n} snakes today and none of them apologised."],
      si: ["සර්පයෝ {n} දෙනෙක්. මගේම අඩවියේ. මෙතන පාඩමක් තියෙනවා, මම ඒක ප්‍රතික්ෂේප කරනවා.", "මට අද සර්පයෝ {n} දෙනෙක් හම්බවුණා, එකෙක්වත් සමාව ඉල්ලුවේ නෑ."] },
    record: {
      en: ["For the record, our history on this board is {record}. No pressure.", "I remember our games here: {record}. The die remembers nothing, which is the point."],
      si: ["සටහනට කියනවා නම්, මේ පුවරුවේ අපේ ඉතිහාසය {record}. පීඩනයක් නෑ.", "මට මෙහෙ අපේ සෙල්ලම් මතකයි: {record}. කැටයට මොකුත් මතක නෑ, කාරණයත් ඒකමයි."] },
    dailySnake: {
      en: ["Everyone got the same dice today, so {snake} has had a busy day.", "Same board, same dice, same {snake}. You are in good company."],
      si: ["අද හැමෝටම ලැබුණේ එකම දාදු අංක, ඒ නිසා {snake} ට අද හොඳටම වැඩ.", "එකම පුවරුව, එකම අංක, එකම {snake}. ඔයා හොඳ සමාගමක ඉන්නේ."] },
    dailyNear: {
      en: ["Final ten. Par is watching, but I am not telling you the dice — I genuinely cannot see them."],
      si: ["අන්තිම දහය. Par එක බලන් ඉන්නවා, හැබැයි මම ඔයාට අංක කියන්නේ නෑ — මට ඇත්තටම ඒවා පේන්නේ නෑ."] },
    sixHuman: {
      en: ["A six, and another roll. The die is fair; today it is also generous.", "Six! I will pretend I planned for this."],
      si: ["හයක්, තව වටයකුත්. කැටය සාධාරණයි; අද ඒක ත්‍යාගශීලීත් වගේ.", "හයක්! මම මේකට ලෑස්ති වෙලා හිටියා වගේ ඉන්නම්."] },
    sixSelf: {
      en: ["A six for me. Same fair die, same odds — I'll take the extra roll anyway.", "Six. The cat accepts this gift from pure chance."],
      si: ["මට හයක්. එකම සාධාරණ කැටය, එකම ඉඩකඩ — කොහොමත් අමතර වටය මම ගන්නවා.", "හයක්. පූසා මේ තෑග්ග පිළිගන්නේ නිකම්ම අහම්බයෙන් ලැබුණු එකක් විදිහට."] },
    bigLadderHuman: {
      en: ["That wasn't a ladder, that was a lift. {n} squares!", "{n} squares in one climb. I checked the ladder; it's real."],
      si: ["ඒක ඉණිමඟක් නෙවේ, සෝපානයක්. කොටු {n}ක්!", "එක නැග්මකින් කොටු {n}ක්. මම ඉණිමඟ බැලුවා; ඒක ඇත්ත එකක්."] },
    bigLadderSelf: {
      en: ["{n} squares, rung by rung. My legs have opinions, but we're up.", "A proper climb. I'll be up here, catching my breath with dignity."],
      si: ["කොටු {n}ක්, පඩියෙන් පඩිය. මගේ කකුල්වලට අදහස් තියෙනවා, හැබැයි අපි උඩ.", "හරි නැග්මක්. මම මෙහෙ උඩ ඉන්නම්, ගෞරවයෙන් හුස්ම ගන්න ගමන්."] },
    smallLadderHuman: {
      en: ["A small ladder is still a ladder. {n} squares is {n} squares.", "Modest, but upwards. The snakes respect that. Probably."],
      si: ["පොඩි ඉණිමඟත් ඉණිමඟක්ම තමයි. කොටු {n}ක් කියන්නේ කොටු {n}ක්මයි.", "නිහතමානීයි, හැබැයි උඩට. සර්පයෝ ඒකට ගරු කරනවා. ඇති."] },
    smallLadderSelf: {
      en: ["{n} squares. I'll take it — small climbs count on this board.", "A short ladder. The cat remains grateful and slightly theatrical."],
      si: ["කොටු {n}ක්. මම ඒක ගන්නවා — මේ පුවරුවේ පොඩි නැග්මවලුත් වටිනවා.", "කෙටි ඉණිමඟක්. පූසා කෘතඥයි, ටිකක් නාටකීයත් එක්ක."] },
    scoreLosing: {
      en: ["The scoreboard says {record}. I'm not sulking; I'm studying.", "You're ahead overall, {record}. The die owes neither of us anything, worse luck."],
      si: ["ලකුණු පුවරුව කියන්නේ {record} කියලා. මම තරහින් නෙවේ ඉන්නේ; මම අධ්‍යයනය කරනවා.", "ඔයා සමස්තයක් විදිහට ඉස්සරහින්, {record}. කැටය අපි දෙන්නගෙන් කාටවත් ණය නෑ, ඒක තමයි කරදරේ."] },
    scoreWinning: {
      en: ["I'm ahead overall, {record}. I mention it only because the scoreboard is right there.", "{record} so far. No gloating — well, a professionally restrained amount."],
      si: ["මම සමස්තයක් විදිහට ඉස්සරහින්, {record}. මම ඒක කියන්නේ ලකුණු පුවරුව ඔතනම තියෙන නිසා විතරයි.", "මෙතෙක් {record}. උදම් වීමක් නෑ — හරි, වෘත්තීය විදිහට පාලනය කරපු ටිකක් තියෙනවා."] },
    scoreLevel: {
      en: ["Level overall at {record}. This game is doing a lot of work for one scoreboard.", "{record}. Perfectly balanced, which neither of us asked for."],
      si: ["සමස්තය {record} ගාණට සමානයි. එක ලකුණු පුවරුවකට මේ සෙල්ලම ගොඩක් වැඩ කරනවා.", "{record}. හොඳටම සමතුලිතයි, අපි දෙන්නගෙන් කවුරුත් ඉල්ලපු දෙයක් නෙවේ."] }
  };
  /* One true thing about each of the eighteen boards, said early and
   * once. Custom and daily boards aren't in here, so they get no
   * invented local knowledge. */
  var BOARD_LINES = {
    "sinharaja": { en: ["Sinharaja first. The forest is gentle, by this game's standards."], si: ["මුලින්ම සිංහරාජය. මේ සෙල්ලමේ හැටියට නම් කැලෑව හරිම මෘදුයි."] },
    "colombo": { en: ["Colombo. The snakes here have seen traffic; they are not easily impressed."], si: ["කොළඹ. මෙහෙ සර්පයෝ වාහන තදබදය දැකලා තියෙනවා; එයාලව පුදුම කරන්න ලේසි නෑ."] },
    "galle": { en: ["Galle Fort. Mind the ramparts, and mind who is sleeping on them."], si: ["ගාලු කොටුව. පවුරු ගැන පරිස්සමෙන්, ඒවා උඩ නිදාගෙන ඉන්නේ කවුද කියන එක ගැන ඊටත් පරිස්සමෙන්."] },
    "hillcountry": { en: ["Tea country. Everything is green, including several of the problems."], si: ["තේ වතු. කරදර කීපයකුත් ඇතුළුව හැමදේම කොළ පාටයි."] },
    "sea": { en: ["Under the sea. I am a cat, so I am already outside my comfort zone."], si: ["මුහුද යට. මම පූසෙක්, ඒ නිසා මම දැනටමත් මගේ සුවපහසු කලාපයෙන් එළියේ."] },
    "yala": { en: ["Yala. Lovely place. The last row has a landlord, though."], si: ["යාළ. ලස්සන තැනක්. හැබැයි අන්තිම පේළියට අයිතිකාරයෙක් ඉන්නවා."] },
    "sigiriya": { en: ["Sigiriya. People built stairs here for a reason; the snakes disagreed."], si: ["සීගිරිය. මිනිස්සු මෙහෙ පඩිපෙළ හැදුවේ හේතුවක් ඇතුව; සර්පයෝ ඒකට එකඟ වුණේ නෑ."] },
    "monsoon": { en: ["Monsoon. Something very long lives near the top, and it likes the rain."], si: ["මෝසම. උඩ හරියේ හරිම දිග දෙයක් ජීවත් වෙනවා, එයා වැස්සට කැමතියි."] },
    "adamspeak": { en: ["Sri Pada, before dawn. We climb respectfully, and we may climb twice."], si: ["ශ්‍රී පාදය, පාන්දරට කලින්. අපි ගෞරවයෙන් නගිනවා, සමහරවිට දෙපාරක්ම නගින්න වෙයි."] },
    "lastclimb": { en: ["The Last Climb. I simulated this one and then sat down for a while."], si: ["අවසන් නැග්ම. මම මේක අනුකරණය කරලා ටික වෙලාවක් වාඩි වෙලා හිටියා."] },
    "first-race": { en: ["First Race. Short, kind, and nobody loses a whole turn — as it should be."], si: ["පළමු තරගය. කෙටියි, කරුණාවන්තයි, කාටවත් මුළු වටයක් නැති වෙන්නේ නෑ — වෙන්න ඕනි එහෙමයි."] },
    "ladder-festival": { en: ["Sixteen ladders. Even the snakes look a little embarrassed here."], si: ["ඉණිමං දහසයක්. මෙහෙ සර්පයන්ටත් ටිකක් ලැජ්ජා හිතිලා වගේ."] },
    "snake-garden": { en: ["Sixteen neighbours, all named. You'll meet several. So will I."], si: ["නම් තියෙන අසල්වැසියෝ දහසයක්. ඔයාට කීප දෙනෙක්ම හම්බවෙයි. මටත් එහෙමයි."] },
    "packet-trace": { en: ["Packet Trace. I live on a website, so this board is basically my commute."], si: ["පැකට් ගමන් මඟ. මම ජීවත් වෙන්නේ අඩවියක, ඒ නිසා මේ පුවරුව මගේ දෛනික ගමන වගේ තමයි."] },
    "upcountry-line": { en: ["121 squares and station camps. Progress you bank here stays banked."], si: ["කොටු 121කුයි දුම්රිය ස්ථාන කඳවුරුයි. මෙහෙ රැඳෙන ප්‍රගතිය රැඳිලාම තියෙනවා."] },
    "horton-mist": { en: ["Mist over Horton Plains. I know no more than you do here — the fog is fair."], si: ["හෝර්ටන් තැන්නේ මීදුම. මෙහෙ මම ඔයාට වඩා දන්නේ නෑ — මීදුම සාධාරණයි."] },
    "avurudu": { en: ["Avurudu, in season or out. There's always one more house to visit."], si: ["අලුත් අවුරුද්ද, ඍතුවේ වුණත් නැතත්. හැමවෙලේම යන්න තව එක ගෙදරක් තියෙනවා."] },
    "poya-moon": { en: ["The Full Moon. A quieter board, and I'll try to match it."], si: ["පුර හඳ. නිහඬ පුවරුවක්, මමත් ඒකට ගැළපෙන්න උත්සාහ කරන්නම්."] }
  };
  function createMemory(history) {
    return {
      snakesByPlayer: [{}, {}], snakeCounts: [0, 0], leader: null, leadChanges: 0,
      maxDeficit: [0, 0], biggestDrop: 0, rolls: 0, said: {}, lastSpokeAt: -10,
      record: history && history.record, daily: !!(history && history.daily),
      boardId: history && history.boardId, score: history && history.score
    };
  }
  function observe(m, events, before, after) {
    m.rolls++;
    var found = [];
    events.forEach(function (e) {
      if (e.type === "snake") {
        m.snakesByPlayer[e.player][e.from] = (m.snakesByPlayer[e.player][e.from] || 0) + 1;
        m.snakeCounts[e.player]++;
        m.biggestDrop = Math.max(m.biggestDrop, e.from - e.to);
        found.push({ snake: e, count: m.snakesByPlayer[e.player][e.from] });
      }
    });
    if (after.length > 1) {
      var leader = after[0] === after[1] ? null : (after[0] > after[1] ? 0 : 1);
      if (leader !== null && m.leader !== null && leader !== m.leader) m.leadChanges++;
      if (leader !== null) m.leader = leader;
      [0, 1].forEach(function (i) { m.maxDeficit[i] = Math.max(m.maxDeficit[i], after[1 - i] - after[i]); });
    }
    return { snakes: found, bounced: events.some(function (e) { return e.type === "move" && e.bounced; }) };
  }
  /* Returns {kind, vars} for the most specific true thing, or null.
   * Cooldown and no-repeat keep charm from becoming noise; big moments
   * (a repeat snake, bounce-into-snake) may break the cooldown. */
  function choose(m, events, before, after, metaFor) {
    var seen = observe(m, events, before, after);
    function pick(kind, vars, force) {
      if (m.said[kind] && !force) return null;
      if (!force && m.rolls - m.lastSpokeAt < 4) return null;
      m.said[kind] = (m.said[kind] || 0) + 1; m.lastSpokeAt = m.rolls;
      return { kind: kind, vars: vars || {} };
    }
    /* Wins and forfeits belong to game.js, which knows the names. */
    if (events.some(function (e) { return e.type === "win" || e.type === "forfeit"; })) return null;
    var s = seen.snakes[0];
    if (s && seen.bounced) return pick("bounceSnake", {}, true);
    if (s) {
      var meta = metaFor ? metaFor(s.snake.from) : { name: "that snake", nameSi: "අර සර්පයා", temperament: "patient" };
      var vars = { snakeEn: meta.name, snakeSi: meta.nameSi, temperament: meta.temperament, n: s.count };
      if (m.daily) return pick("dailySnake", vars, s.count > 1);
      if (s.count >= 2) return pick(s.snake.player ? "sameSnakeSelf" : "sameSnakeHuman", vars, true);
      if (m.snakeCounts[s.snake.player] >= 4) { vars.n = m.snakeCounts[s.snake.player]; return pick(s.snake.player ? "manySnakesSelf" : "manySnakesHuman", vars); }
      return pick(s.snake.player ? "namedSnakeSelf" : "namedSnakeHuman", vars);
    }
    if (after.length > 1) {
      for (var i = 0; i < 2; i++) {
        if (m.maxDeficit[i] > 40 && after[i] > after[1 - i] && before[i] <= before[1 - i]) {
          return pick(i ? "comebackSelf" : "comebackHuman", {}, true);
        }
      }
      if (m.leadChanges >= 4) { var c = pick("leadChange"); if (c) return c; }
    }
    /* A ladder worth naming by its size. Middling ladders fall through
       to game.js, which already has lines for those. */
    var ladder = events.filter(function (e) { return e.type === "ladder"; })[0];
    if (ladder) {
      var climb = ladder.to - ladder.from;
      if (climb >= 26) { var big = pick(ladder.player ? "bigLadderSelf" : "bigLadderHuman", { n: climb }); if (big) return big; }
      if (climb <= 14) { var small = pick(ladder.player ? "smallLadderSelf" : "smallLadderHuman", { n: climb }); if (small) return small; }
    }
    /* A six earns a line as well as another roll — except in the daily,
       where the pair is the roll and no extra roll exists to joke about. */
    var rolled = events.filter(function (e) { return e.type === "roll"; })[0];
    if (!m.daily && rolled && rolled.die === 6 &&
        events.some(function (e) { return e.type === "extra" && e.reason === "six"; })) {
      var six = pick(rolled.player ? "sixSelf" : "sixHuman"); if (six) return six;
    }
    if (m.daily && after[0] >= 91) return pick("dailyNear");
    if (m.rolls <= 12 && m.boardId && BOARD_LINES[m.boardId]) {
      var boardLine = pick("board"); if (boardLine) { boardLine.boardId = m.boardId; return boardLine; }
    }
    if (m.rolls >= 3 && m.record) { var rec = pick("record", { record: m.record }); if (rec) return rec; }
    /* The overall rivalry, once a game, whichever way it actually sits.
       The numbers come from the saved scoreboard; nothing is invented,
       and a brand-new scoreboard (0-0, no games) says nothing. */
    if (!m.daily && m.rolls >= 7 && m.score && m.score.games) {
      var kind = m.score.human > m.score.agent ? "scoreLosing"
        : m.score.agent > m.score.human ? "scoreWinning" : "scoreLevel";
      var sc = pick(kind, { record: "Human " + m.score.human + " — " + m.score.agent + " Site Agent" });
      if (sc) return sc;
    }
    if (m.rolls >= 90) return pick("longGame");
    return null;
  }
  var lastTemplate = null;
  function render(choice, lang, temperamentLabel) {
    if (!choice) return null;
    var source = choice.kind === "board" ? BOARD_LINES[choice.boardId] : LINES[choice.kind];
    if (!source) return null;
    var pool = source[lang] || source.en;
    /* Never the same line twice in a row when the pool offers a choice. */
    var options = pool.length > 1 ? pool.filter(function (x) { return x !== lastTemplate; }) : pool;
    var text = options[Math.floor(Math.random() * options.length)];
    lastTemplate = text;
    var v = choice.vars;
    text = text.split("{snake}").join(lang === "si" ? (v.snakeSi || "සර්පයා") : (v.snakeEn || "that snake"));
    text = text.split("{trait}").join(temperamentLabel ? temperamentLabel(v.temperament, lang) : v.temperament || "");
    text = text.split("{n}").join(v.n == null ? "" : v.n);
    text = text.split("{record}").join(v.record || "");
    return text;
  }
  return { LINES: LINES, BOARD_LINES: BOARD_LINES, createMemory: createMemory, choose: choose, render: render };
});
