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
      si: ["අන්තිම දහය. Par එක බලන් ඉන්නවා, හැබැයි මම ඔයාට අංක කියන්නේ නෑ — මට ඇත්තටම ඒවා පේන්නේ නෑ."] }
  };
  function createMemory(history) {
    return {
      snakesByPlayer: [{}, {}], snakeCounts: [0, 0], leader: null, leadChanges: 0,
      maxDeficit: [0, 0], biggestDrop: 0, rolls: 0, said: {}, lastSpokeAt: -10,
      record: history && history.record, daily: !!(history && history.daily)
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
    if (m.daily && after[0] >= 91) return pick("dailyNear");
    if (m.rolls === 3 && m.record) return pick("record", { record: m.record });
    if (m.rolls >= 90) return pick("longGame");
    return null;
  }
  function render(choice, lang, temperamentLabel) {
    if (!choice) return null;
    var pool = LINES[choice.kind][lang] || LINES[choice.kind].en;
    var text = pool[Math.floor(Math.random() * pool.length)];
    var v = choice.vars;
    text = text.split("{snake}").join(lang === "si" ? (v.snakeSi || "සර්පයා") : (v.snakeEn || "that snake"));
    text = text.split("{trait}").join(temperamentLabel ? temperamentLabel(v.temperament, lang) : v.temperament || "");
    text = text.split("{n}").join(v.n == null ? "" : v.n);
    text = text.split("{record}").join(v.record || "");
    return text;
  }
  return { LINES: LINES, createMemory: createMemory, choose: choose, render: render };
});
