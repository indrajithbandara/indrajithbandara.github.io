/*
 * modes.js — daily, choice, editor, link play, replay, tournament, seasons.
 *
 * This file owns screens and storage for the newer modes, and it talks to
 * the board only through window.SnakesGame. Rules stay in core.js and the
 * link protocol stays in links.js, both tested without a browser. Nothing
 * here makes a network request: sharing means handing the player a link.
 */
(function () {
  "use strict";
  var C = window.SnakesCore, L = window.SnakesLinks, G = window.SnakesGame;
  var $ = function (id) { return document.getElementById(id); };
  var esc = G.escapeHtml;
  function lang() { return G.prefs().lang; }
  function store() { return G.store(); }
  function save() { G.saveStore(); }
  ["daily","myBoards","linkGames","linkPending","replays"].forEach(function(k){
    if (!store()[k]) store()[k] = (k==="myBoards"||k==="replays") ? [] : {};
  });

  var S = {
    en: {
      more:"More ways to climb", moreNote:"Classic stays pure luck. Everything below is clearly separate, and none of it needs an account or a server.",
      daily:"Board of the Day", choice:"Choice", editor:"Board editor", link:"Play by link",
      tournament:"Tournament", replays:"Replays", seasons:"Seasons",
      dailyTitle:"Today, everyone gets the same board and the same dice",
      dailyNote:"You play solo against the board while the Site Agent commentates — it cannot see the dice. The day turns over at midnight in Colombo, everyone gets the same 48 dice pairs and chooses one die from each, and par is solved exactly, and your first finish counts toward the streak. Practice after that is labelled as practice.",
      seeded:"Seeded dice", par:"Par {n} rolls", average:"average {n}", streak:"{n}-day streak",
      playDaily:"Play today's board", practice:"Practice run", continueDaily:"Continue today's run",
      doneToday:"Finished today in {n} rolls {stars}", archive:"Past days", playDate:"Play this date",
      dailyWin:"Home in {n} rolls", dailyDetail:"Par was {par}. {stars} Snakes met: {snakes}. Same board, same dice for everyone — {date} in Colombo.",
      dailyShare:"Snakes and Ladders — {date}\n{n} rolls · par {par} · {stars}\nSnakes {snakes} · ladders {ladders}\nSame board, same dice. How did the snakes treat you?",
      choiceTitle:"Choice mode — two dice, you pick one",
      choiceNote:"This is not the classic game, and it says so. Each turn rolls two dice and you move by one of them, so you can dodge a snake or aim for a ladder. The Site Agent picks greedily — best resting square, no lookahead at future dice — and records stay separate from classic.",
      board:"Board", opponent:"Opponent", vsAgent:"Site Agent", twoHumans:"Two humans, one phone",
      startChoice:"Start Choice mode", pickDie:"Pick a die", lands:"lands on {n}",
      snakeWarn:"a snake!", ladderGood:"a ladder", winsNow:"wins!", bounce:"bounces off 100",
      editorTitle:"Make a board, watch the mathematics argue back",
      editorNote:"Pick a tool, then tap the start and end squares. Every edit re-validates the board and simulates solo games, because a ladder can quietly make a game longer and a snake on 98 or 99 dominates everything. Drafts can be broken; shared boards cannot.",
      boardName:"Board name", scenery:"Scenery", snake:"Snake", ladder:"Ladder",
      again:"Roll again", miss:"Miss a turn", swap:"Swap", erase:"Erase",
      tapStart:"Tap a start square.", tapEnd:"Now tap the end square for {n}.",
      blank:"Blank board", copyOf:"Copy a board…", surprise:"Surprise me",
      valid:"Playable. No chains, and 100 is reachable from everywhere you can rest.",
      simulating:"Simulating…", stats:"Solo games: average {mean} rolls · median {median} · 90% finish by {p90} · {snakes} snakes a game",
      topSnakeWarn:"Careful: a snake on 98 or 99 dominates the whole board, because the exact-roll bounce walks players over it again and again.",
      tooLong:"This one will drag. Consider shortening the top snake first — it moves the average most.",
      save:"Save draft", play:"Play it", shareBoard:"Share by link", myBoards:"Your boards",
      saved:"Saved on this device.", delete:"Delete", edit:"Edit",
      linkTitle:"Two players, no server — take turns by link",
      linkNote:"Send an invite through WhatsApp or anything else. Each turn produces a link, and opening it animates the rolls you haven't seen, swallow and all. Positions aren't in the link: the board, a seed you both committed to, and the number of rolls are, and the engine works out the rest.",
      linkHonest:"Honestly: this isn't live, and it isn't cheat-proof. Anyone who reads the seed can know future dice, but classic Snakes and Ladders has no decisions, so that knowledge can't buy a better move. Editing positions, skipping turns, rewinding old links and grinding for a winning seed are all caught or prevented.",
      yourName:"Your name", token:"Token", createInvite:"Create an invite link",
      inviteReady:"Send this invite. Your secret stays on this phone; the link carries only its hash.",
      gamesInProgress:"Games in progress", yourTurn:"your turn", waiting:"waiting for {name}",
      open:"Open", sendTurn:"Send this turn", turnReady:"Your turn is done. Send this link to {name} — it animates your rolls on their phone.",
      invited:"{name} invited you", joinNote:"Pick a name, then send the accept link back. Neither of you can grind for favourable dice: the host committed to a secret before yours existed.",
      accept:"Accept and make my link", acceptReady:"Send this back to {name}. They take the first turn.",
      whoAreYou:"Which player is this phone?", linkError:"That link didn't work: {message}",
      oldLink:"That is an older link from this game, so the game hasn't been rewound.",
      firstTurn:"You go first. Roll your whole turn, then send the link.",
      linkWaiting:"Waiting for {name}. Send them the latest link if they haven't got it.",
      copyLink:"Copy link", share:"Share", copied:"Copied.",
      tournamentTitle:"A tournament on this phone",
      tournamentNote:"Local, and honest about being local — there's no server, so there's no global bracket. The Climb takes you up all ten classic boards against the Site Agent with three lives. Best of five settles an argument. Knockout passes one phone around a room of four or eight.",
      climb:"The Climb", bestOfFive:"Best of five", knockout:"Room knockout",
      namesHint:"Names, one a line (4 or 8)", start:"Start", abandon:"Abandon tournament",
      nextMatch:"Play next match", champion:"Champion: {name}", lives:"{n} lives left",
      match:"{a} vs {b} · {board}", score:"Score {a} — {b}", round:"Round {n}",
      replaysTitle:"Replays", replaysNote:"Every finished game keeps its dice, so it can be watched again and shared as a link. Step through it, scrub it, or jump straight to the swallow.",
      noReplays:"No finished games yet. The first one will keep itself here.",
      watch:"Watch", replayOf:"Replay", stepBack:"Previous roll", stepForward:"Next roll",
      playPause:"Play / pause", rollOf:"Roll {n} of {total}", highlights:"Moments",
      shareReplay:"Share replay from here",
      seasonsTitle:"Poya and Avurudu",
      seasonsNote:"Dates come from Sri Lanka's gazetted holiday lists, never from lunar arithmetic in code. When the table runs out, the game stays quiet rather than guessing an observance. Seasonal boards stay playable all year.",
      poyaNote:"A calm, moonlit board with lanterns and a gentler climb. Observance itself isn't a mechanic or a score — this is simply a quieter day, acknowledged quietly.",
      avuruduNote:"Erabadu, raban and traditional games: Avurudu already is a festival of games, so this board can be joyful about it. No auspicious times are printed, because those are announced separately each year.",
      todaySeason:"Today in Colombo: {name}.", noSeason:"No seasonal day today — the boards are here anyway.",
      gazette:"2026: Gazette Extraordinary 2438/22. 2027: Gazette Extraordinary 2493/05. Table runs through {through}.",
      incomingBoard:"Someone shared a board", saveCopy:"Save a copy", editCopy:"Edit a copy",
      close:"Close", toolsAria:"Editor tools", snakesLadders:"{s} snakes · {l} ladders",
      invalid_headRange:"A snake head is out of range (square {square}).",
      invalid_snakeDirection:"The snake at {square} doesn't go downwards.",
      invalid_headOnFoot:"Square {square} is both a snake head and a ladder foot.",
      invalid_headOnSpecial:"Square {square} is both a snake head and a special.",
      invalid_tailOnHead:"A snake tail on {square} sits on another snake's head — that would chain.",
      invalid_tailOnFoot:"A snake tail on {square} sits on a ladder foot — that would chain.",
      invalid_tailOnSpecial:"A snake tail on {square} sits on a special square — that would chain.",
      invalid_footRange:"A ladder foot is out of range (square {square}).",
      invalid_ladderDirection:"The ladder at {square} doesn't climb within the board.",
      invalid_footOnSpecial:"Square {square} is both a ladder foot and a special.",
      invalid_topOnHead:"A ladder top on {square} sits on a snake's head — that would chain.",
      invalid_topOnFoot:"A ladder top on {square} sits on another ladder's foot — that would chain.",
      invalid_topOnSpecial:"A ladder top on {square} sits on a special square — that would chain.",
      invalid_specialRange:"A special square is out of range ({square}).",
      invalid_specialKind:"A special square has an unknown kind.",
      invalid_deliversTo100:"Something delivers a player straight to 100.",
      invalid_unreachable:"100 can't be reached from square {square}. The last row may be too full of snakes.",
      invalid_invalid:"This board isn't playable yet.",
      dailyOut:"The 48 pairs are used up. Practice it again — par is still there.",
      pairsLeft:"{n} pairs left", dailyClean:"One chosen die per pair. No extra roll for a six, because the pair is the roll. Par is solved exactly, not invented.",
      choiceClean:"Two dice each turn, move by one. Classic records aren't touched.",
      editor100:"The editor makes 100-square boards in this version, so that board wasn't copied.",
      warnHuge:"The snake on {square} takes {n} squares, nearly half the board. Once is drama; the third time is why people stop playing.",
      warnTail:"The tail is long: half of games end by {median} rolls, but one in ten passes {p90}. Players remember the long ones.",
      warnOver:"{n}% of solo games pass 100 rolls. That is miserable for two players, whatever the average says.",
      warnLate:"{n}% of games include a drop from the last row to below halfway. Deliberate drama is fine; accidental cruelty isn't.",
      warnDecoration:"Almost nobody takes {jump} ({n}% of games). It's decoration unless you move it within reach.",
      warnToll:"{jump} is taken in {n}% of games, so it isn't a surprise — it's a toll.",
      warnShort:"This board can end in {n} rolls. Someone will do it, and the other player will feel the game never started.",
      elephant:"Elephant", cat:"Cat", leopard:"Leopard", peacock:"Peacock", turtle:"Turtle", monkey:"Monkey"
    },
    si: {
      more:"නගින්න තවත් ක්‍රම", moreNote:"සාම්ප්‍රදායික සෙල්ලම සම්පූර්ණයෙන්ම වාසනාව. පල්ලෙහා තියෙන හැම එකක්ම පැහැදිලිවම වෙනමයි, ඒ කිසි එකකට ගිණුමක්වත් සේවාදායකයක්වත් ඕනි නෑ.",
      daily:"අද පුවරුව", choice:"තේරීම", editor:"පුවරු සංස්කාරකය", link:"සබැඳියෙන් සෙල්ලම් කරන්න",
      tournament:"තරගාවලිය", replays:"නැවත බැලීම්", seasons:"ඍතු",
      dailyTitle:"අද හැමෝටම එකම පුවරුවයි, එකම දාදු අංකයි",
      dailyNote:"ඔයා තනියම පුවරුවට විරුද්ධව සෙල්ලම් කරනවා, Site Agent විවරණය කරනවා — එයාට අංක පේන්නේ නෑ. දවස මාරු වෙන්නේ කොළඹ මධ්‍යම රාත්‍රියට, හැමෝටම එකම දාදු ජෝඩු 48 ලැබිලා හැම එකෙන්ම එක කැටයක් තෝරනවා, par එක හරියටම විසඳලා තියෙන්නේ, ඔයාගේ පළමු අවසානය තමයි streak එකට ගණන් ගන්නේ. ඊට පස්සේ පුහුණු වට පුහුණු කියලාම ලේබල් කරනවා.",
      seeded:"Seed එකකින් එන අංක", par:"Par වට {n}ක්", average:"සාමාන්‍යය {n}", streak:"දවස් {n}ක streak එකක්",
      playDaily:"අද පුවරුව සෙල්ලම් කරන්න", practice:"පුහුණු වටයක්", continueDaily:"අද වටය ඉදිරියට යන්න",
      doneToday:"අද වට {n}කින් ඉවර කළා {stars}", archive:"ගිය දවස්", playDate:"මේ දිනය සෙල්ලම් කරන්න",
      dailyWin:"වට {n}කින් ගෙදර", dailyDetail:"Par එක {par}යි. {stars} හම්බවුණු සර්පයෝ: {snakes}. හැමෝටම එකම පුවරුවයි, එකම අංකයි — කොළඹ දිනය {date}.",
      dailyShare:"සර්පයෝ සහ ඉණිමං — {date}\nවට {n}ක් · par {par} · {stars}\nසර්පයෝ {snakes} · ඉණිමං {ladders}\nඑකම පුවරුව, එකම අංක. සර්පයෝ ඔයාට කොහොම සැලකුවද?",
      choiceTitle:"තේරීමේ ආකාරය — කැට දෙකක්, ඔයා එකක් තෝරනවා",
      choiceNote:"මේක සාම්ප්‍රදායික සෙල්ලම නෙවේ, ඒක එහෙමම කියනවා. හැම වටයකම කැට දෙකක් වැටෙනවා, ඔයා එකකින් යනවා, ඒ නිසා සර්පයෙක් මගඅරින්නවත් ඉණිමඟකට ඉලක්ක කරන්නවත් පුළුවන්. Site Agent තෝරන්නේ කෑදර විදිහට — හොඳම විවේක කොටුව, ඉස්සරහට එන අංක දිහා බැලීමක් නෑ — වාර්තාත් සාම්ප්‍රදායික එකෙන් වෙනම තියෙනවා.",
      board:"පුවරුව", opponent:"ප්‍රතිවාදියා", vsAgent:"Site Agent", twoHumans:"දෙන්නෙක්, එක දුරකථනයක්",
      startChoice:"තේරීමේ ආකාරය පටන් ගන්න", pickDie:"කැටයක් තෝරන්න", lands:"{n} කොටුවට වැටෙනවා",
      snakeWarn:"සර්පයෙක්!", ladderGood:"ඉණිමඟක්", winsNow:"දිනනවා!", bounce:"100න් ආපස්සට පනිනවා",
      editorTitle:"පුවරුවක් හදන්න, ගණිතය ආපස්සට තර්ක කරන හැටි බලන්න",
      editorNote:"මෙවලමක් තෝරලා, ආරම්භ සහ අවසන් කොටු තට්ටු කරන්න. හැම වෙනසකම පුවරුව ආයෙත් පරීක්ෂා කරලා තනි සෙල්ලම් අනුකරණය කරනවා, මොකද ඉණිමඟකට හොරෙන් සෙල්ලමක් දික් කරන්න පුළුවන්, 98 හරි 99 හරි උඩ සර්පයෙක් හැමදේම පාලනය කරනවා. කෙටුම්පත් කැඩිලා තියෙන්න පුළුවන්; බෙදාගන්න පුවරු එහෙම බෑ.",
      boardName:"පුවරුවේ නම", scenery:"දර්ශනය", snake:"සර්පයා", ladder:"ඉණිමඟ",
      again:"ආයෙත් දාන්න", miss:"වටයක් මගහැරෙන්න", swap:"මාරු වෙන්න", erase:"මකන්න",
      tapStart:"ආරම්භක කොටුවක් තට්ටු කරන්න.", tapEnd:"දැන් {n}ට අවසන් කොටුව තට්ටු කරන්න.",
      blank:"හිස් පුවරුවක්", copyOf:"පුවරුවක් පිටපත් කරන්න…", surprise:"මාව පුදුම කරන්න",
      valid:"සෙල්ලම් කරන්න පුළුවන්. දාම නෑ, විවේක ගන්න හැම තැනින්ම 100ට යන්න පුළුවන්.",
      simulating:"අනුකරණය කරනවා…", stats:"තනි සෙල්ලම්: සාමාන්‍ය වට {mean}ක් · මධ්‍යස්ථය {median} · 90%ක් {p90} වෙද්දී ඉවරයි · සෙල්ලමකට සර්පයෝ {snakes}",
      topSnakeWarn:"පරිස්සමෙන්: 98 හරි 99 හරි උඩ සර්පයෙක් මුළු පුවරුවම පාලනය කරනවා, මොකද හරියටම අංකය ඕනි නීතියේ ආපසු පැනීම ක්‍රීඩකයන්ව ආයෙ ආයෙත් ඒ උඩින් ඇවිද්දවනවා.",
      tooLong:"මේක ඇදෙයි. මුලින්ම උඩම සර්පයා කොට කරන්න බලන්න — සාමාන්‍යය වැඩියෙන්ම වෙනස් කරන්නේ ඒක.",
      save:"කෙටුම්පත සුරකින්න", play:"සෙල්ලම් කරන්න", shareBoard:"සබැඳියෙන් බෙදාගන්න", myBoards:"ඔයාගේ පුවරු",
      saved:"මේ උපාංගයේ සුරකුවා.", delete:"මකන්න", edit:"සංස්කරණය කරන්න",
      linkTitle:"දෙන්නෙක්, සේවාදායකයක් නෑ — සබැඳියෙන් වට මාරු කරන්න",
      linkNote:"WhatsApp එකෙන් හරි ඕනම එකකින් හරි ආරාධනාවක් යවන්න. හැම වටයකින්ම සබැඳියක් හැදෙනවා, ඒක ඇරියම ඔයා නොදැකපු වට ටික ගිලීමත් එක්කම සජීවී වෙනවා. තැන් සබැඳියේ නෑ: පුවරුවයි, ඔයාලා දෙන්නම කැපවුණු seed එකයි, වට ගාණයි තියෙන්නේ, ඉතිරිය එන්ජිම හදාගන්නවා.",
      linkHonest:"අවංකවම: මේක සජීවී නෑ, වංචාවට ඔරොත්තු දෙනවා කියලත් කියන්නේ නෑ. Seed එක කියවන ඕනම කෙනෙකුට ඉස්සරහට එන අංක දැනගන්න පුළුවන්, හැබැයි සාම්ප්‍රදායික සෙල්ලමේ තීරණ නෑ, ඒ නිසා ඒ දැනුමෙන් හොඳ චලනයක් ගන්න බෑ. තැන් වෙනස් කිරීම, වට මගඇරීම, පරණ සබැඳිවලින් ආපස්සට යාම සහ දිනන seed එකක් හොය හොය උත්සාහ කිරීම අහුවෙනවා හරි වැළකෙනවා හරි.",
      yourName:"ඔයාගේ නම", token:"ඉත්තා", createInvite:"ආරාධනා සබැඳියක් හදන්න",
      inviteReady:"මේ ආරාධනාව යවන්න. ඔයාගේ රහස මේ දුරකථනයේම තියෙනවා; සබැඳියේ තියෙන්නේ ඒකේ hash එක විතරයි.",
      gamesInProgress:"යන ගමන් තියෙන සෙල්ලම්", yourTurn:"ඔයාගේ වටය", waiting:"{name} එනකම් බලන් ඉන්නවා",
      open:"අරින්න", sendTurn:"මේ වටය යවන්න", turnReady:"ඔයාගේ වටය ඉවරයි. මේ සබැඳිය {name}ට යවන්න — ඔයාගේ වට ටික එයාලගේ දුරකථනයේ සජීවී වෙනවා.",
      invited:"{name} ඔයාට ආරාධනා කළා", joinNote:"නමක් තෝරලා, පිළිගැනීමේ සබැඳිය ආපස්සට යවන්න. ඔයාලා දෙන්නගෙන් කාටවත් වාසිදායක අංක හොයන්න බෑ: සත්කාරකයා ඔයාගේ රහස හැදෙන්නත් කලින් එයාගේ එකට කැපවුණා.",
      accept:"පිළිගෙන මගේ සබැඳිය හදන්න", acceptReady:"මේක {name}ට ආපස්සට යවන්න. එයාලා පළමු වටය ගන්නවා.",
      whoAreYou:"මේ දුරකථනය කාගේද?", linkError:"අර සබැඳිය වැඩ කළේ නෑ: {message}",
      oldLink:"ඒක මේ සෙල්ලමේ පරණ සබැඳියක්, ඒ නිසා සෙල්ලම ආපස්සට ගියේ නෑ.",
      firstTurn:"ඔයා මුලින්ම යනවා. ඔයාගේ මුළු වටයම දාලා, සබැඳිය යවන්න.",
      linkWaiting:"{name} එනකම් බලන් ඉන්නවා. එයාලට තාම ලැබුණේ නැත්නම් අලුත්ම සබැඳිය යවන්න.",
      copyLink:"සබැඳිය පිටපත් කරන්න", share:"බෙදාගන්න", copied:"පිටපත් කළා.",
      tournamentTitle:"මේ දුරකථනයේ තරගාවලියක්",
      tournamentNote:"ස්ථානීයයි, ඒ ගැන අවංකයි — සේවාදායකයක් නෑ, ඒ නිසා ගෝලීය bracket එකකුත් නෑ. නැග්ම ඔයාව ජීවිත තුනක් එක්ක Site Agent ට විරුද්ධව සාම්ප්‍රදායික පුවරු දහයම උඩට ගෙනියනවා. පහෙන් හොඳම එක තර්කයක් විසඳනවා. Knockout එක හතර දෙනෙකුගේ හරි අට දෙනෙකුගේ හරි කාමරයක් වටේ එක දුරකථනයක් යවනවා.",
      climb:"නැග්ම", bestOfFive:"පහෙන් හොඳම එක", knockout:"කාමර knockout එක",
      namesHint:"නම්, එක පේළියකට එකක් (4ක් හරි 8ක් හරි)", start:"පටන් ගන්න", abandon:"තරගාවලිය අත්හරින්න",
      nextMatch:"ඊළඟ තරගය සෙල්ලම් කරන්න", champion:"ශූරයා: {name}", lives:"ජීවිත {n}ක් ඉතිරියි",
      match:"{a} සහ {b} · {board}", score:"ලකුණු {a} — {b}", round:"{n} වෙනි වටය",
      replaysTitle:"නැවත බැලීම්", replaysNote:"ඉවර කරපු හැම සෙල්ලමක්ම එයාගේ අංක තියාගන්නවා, ඒ නිසා ඒක ආයෙත් බලන්නත් සබැඳියක් විදිහට බෙදාගන්නත් පුළුවන්. පියවරෙන් පියවර යන්න, scrub කරන්න, හරි කෙලින්ම ගිලීමට පනින්න.",
      noReplays:"තාම ඉවර කරපු සෙල්ලමක් නෑ. පළමු එක මෙතනම රැඳෙයි.",
      watch:"බලන්න", replayOf:"නැවත බැලීම", stepBack:"කලින් වටය", stepForward:"ඊළඟ වටය",
      playPause:"සෙල්ලම් කරන්න / නවත්වන්න", rollOf:"වට {total}න් {n}", highlights:"මොහොතවල්",
      shareReplay:"මෙතන ඉඳන් නැවත බැලීම බෙදාගන්න",
      seasonsTitle:"පෝය සහ අවුරුදු",
      seasonsNote:"දිනයන් එන්නේ ශ්‍රී ලංකාවේ ගැසට් කරපු නිවාඩු ලැයිස්තුවලින්, කේතයේ චන්ද්‍ර ගණිතයෙන් කවදාවත් නෙවේ. වගුව ඉවර වුණාම, ආගමික දිනයක් අනුමාන නොකර සෙල්ලම නිහඬව ඉන්නවා. ඍතු පුවරු අවුරුද්ද පුරාම සෙල්ලම් කරන්න පුළුවන්.",
      poyaNote:"පහන් කූඩුයි මෘදු නැග්මකුයි එක්ක සන්සුන්, හඳ එළියෙන් පිරුණු පුවරුවක්. ආගමික පිළිවෙතම ක්‍රමවේදයක්වත් ලකුණක්වත් නෙවේ — මේක නිකම්ම නිහඬ දවසක්, නිහඬවම පිළිගන්නවා.",
      avuruduNote:"එරබදු, රබන් සහ සාම්ප්‍රදායික ක්‍රීඩා: අවුරුද්ද කොහොමත් ක්‍රීඩාවල උත්සවයක්, ඒ නිසා මේ පුවරුවට ඒ ගැන සතුටු වෙන්න පුළුවන්. නැකැත් වේලාවන් මුද්‍රණය කරන්නේ නෑ, මොකද ඒවා හැම අවුරුද්දකම වෙනම නිවේදනය කරනවා.",
      todaySeason:"අද කොළඹට: {name}.", noSeason:"අද ඍතු දවසක් නෑ — පුවරු කොහොමත් මෙතන තියෙනවා.",
      gazette:"2026: අතිවිශේෂ ගැසට් 2438/22. 2027: අතිවිශේෂ ගැසට් 2493/05. වගුව {through} දක්වා.",
      incomingBoard:"කවුරු හරි පුවරුවක් බෙදාගත්තා", saveCopy:"පිටපතක් සුරකින්න", editCopy:"පිටපතක් සංස්කරණය කරන්න",
      close:"වහන්න", toolsAria:"සංස්කාරක මෙවලම්", snakesLadders:"සර්පයෝ {s} · ඉණිමං {l}",
      invalid_headRange:"සර්ප ඔළුවක් පරාසයෙන් එළියේ ({square} කොටුව).",
      invalid_snakeDirection:"{square} ඉන්න සර්පයා පල්ලෙහාට යන්නේ නෑ.",
      invalid_headOnFoot:"{square} කොටුව සර්ප ඔළුවකුයි ඉණිමං පාමුලකුයි දෙකම.",
      invalid_headOnSpecial:"{square} කොටුව සර්ප ඔළුවකුයි විශේෂ කොටුවකුයි දෙකම.",
      invalid_tailOnHead:"{square} උඩ සර්ප වලිගයක් තවත් සර්පයෙකුගේ ඔළුව උඩ — ඒක දාමයක් වෙයි.",
      invalid_tailOnFoot:"{square} උඩ සර්ප වලිගයක් ඉණිමං පාමුලක් උඩ — ඒක දාමයක් වෙයි.",
      invalid_tailOnSpecial:"{square} උඩ සර්ප වලිගයක් විශේෂ කොටුවක් උඩ — ඒක දාමයක් වෙයි.",
      invalid_footRange:"ඉණිමං පාමුලක් පරාසයෙන් එළියේ ({square} කොටුව).",
      invalid_ladderDirection:"{square} ඉණිමඟ පුවරුව ඇතුළේ නගින්නේ නෑ.",
      invalid_footOnSpecial:"{square} කොටුව ඉණිමං පාමුලකුයි විශේෂ කොටුවකුයි දෙකම.",
      invalid_topOnHead:"{square} උඩ ඉණිමං මුදුනක් සර්පයෙකුගේ ඔළුව උඩ — ඒක දාමයක් වෙයි.",
      invalid_topOnFoot:"{square} උඩ ඉණිමං මුදුනක් තවත් ඉණිමඟක පාමුල උඩ — ඒක දාමයක් වෙයි.",
      invalid_topOnSpecial:"{square} උඩ ඉණිමං මුදුනක් විශේෂ කොටුවක් උඩ — ඒක දාමයක් වෙයි.",
      invalid_specialRange:"විශේෂ කොටුවක් පරාසයෙන් එළියේ ({square}).",
      invalid_specialKind:"විශේෂ කොටුවක නොදන්නා වර්ගයක්.",
      invalid_deliversTo100:"මොකක් හරි ක්‍රීඩකයෙක්ව කෙලින්ම 100ට ගෙනියනවා.",
      invalid_unreachable:"{square} කොටුවෙන් 100ට යන්න බෑ. අන්තිම පේළියේ සර්පයෝ වැඩි ඇති.",
      invalid_invalid:"මේ පුවරුව තාම සෙල්ලම් කරන්න බෑ.",
      dailyOut:"ජෝඩු 48ම ඉවරයි. ආයෙත් පුහුණු වෙන්න — par එක තාම එතන.",
      pairsLeft:"ජෝඩු {n}ක් ඉතිරියි", dailyClean:"හැම ජෝඩුවෙන්ම තෝරගත්ත එක කැටයක්. හයකට අමතර වටයක් නෑ, මොකද ජෝඩුව තමයි වටය. Par එක හරියටම විසඳලා තියෙන්නේ, හදලා නෙවේ.",
      choiceClean:"හැම වටයකම කැට දෙකක්, එකකින් යනවා. සාම්ප්‍රදායික වාර්තාවලට අත තියන්නේ නෑ.",
      editor100:"මේ සංස්කරණයේ සංස්කාරකය හදන්නේ කොටු 100 පුවරු, ඒ නිසා අර පුවරුව පිටපත් කළේ නෑ.",
      warnHuge:"{square} ඉන්න සර්පයා කොටු {n}ක් ගන්නවා, පුවරුවෙන් බාගයක්ම වගේ. එක පාරක් නාටකයක්; තුන්වෙනි පාර තමයි මිනිස්සු සෙල්ලම් කරන එක නවත්වන්නේ.",
      warnTail:"වලිගය දිගයි: සෙල්ලම්වලින් බාගයක් වට {median}ක් වෙද්දී ඉවරයි, හැබැයි දහයෙන් එකක් {p90} පනිනවා. ක්‍රීඩකයන්ට මතක දිග ඒවා.",
      warnOver:"තනි සෙල්ලම්වලින් {n}%ක් වට 100 පනිනවා. සාමාන්‍යය මොකක් කිව්වත්, දෙන්නෙකුට ඒක දුකක්.",
      warnLate:"සෙල්ලම්වලින් {n}%ක අන්තිම පේළියේ ඉඳන් බාගයට පල්ලෙහාට වැටීමක් තියෙනවා. හිතාමතා නාටකය හොඳයි; අහම්බෙන් කෲරකම නෙවේ.",
      warnDecoration:"{jump} ගන්නේ කවුරුත් වගේ නෑ (සෙල්ලම්වලින් {n}%). ළඟට ගෙනාවේ නැත්නම් ඒක සැරසිල්ලක්.",
      warnToll:"{jump} සෙල්ලම්වලින් {n}%ක ගන්නවා, ඒ නිසා ඒක පුදුමයක් නෙවේ — ගාස්තුවක්.",
      warnShort:"මේ පුවරුව වට {n}කින් ඉවර වෙන්න පුළුවන්. කවුරු හරි ඒක කරයි, අනිත් කෙනාට දැනෙයි සෙල්ලම පටන් ගත්තෙම නෑ කියලා.",
      elephant:"අලියා", cat:"පූසා", leopard:"කොටියා", peacock:"මොනරා", turtle:"ඉබ්බා", monkey:"වඳුරා"
    }
  };
  function tt(key, vars) {
    var s = (S[lang()] && S[lang()][key]) || S.en[key] || key;
    if (vars) Object.keys(vars).forEach(function(k){ s = s.split("{"+k+"}").join(vars[k]); });
    return s;
  }
  var TOKENS = ["elephant","cat","leopard","peacock","turtle","monkey"];
  var activeTab = "daily";
  var barRenderer = null;

  function colomboDate() {
    var forced = new URLSearchParams(location.search).get("date");
    if (forced && /^\d{4}-\d{2}-\d{2}$/.test(forced)) return forced;
    try {
      var parts = new Intl.DateTimeFormat("en-CA", {timeZone:"Asia/Colombo", year:"numeric", month:"2-digit", day:"2-digit"}).formatToParts(new Date());
      var get = function(k){ return parts.find(function(p){return p.type===k;}).value; };
      return get("year")+"-"+get("month")+"-"+get("day");
    } catch (e) { return new Date().toISOString().slice(0,10); }
  }
  function addDays(dateStr, n) {
    var d = new Date(Date.parse(dateStr+"T12:00:00Z") + n*86400000);
    return d.toISOString().slice(0,10);
  }
  function starsText(n) { return "★★★".slice(0,n) + "☆☆☆".slice(0,3-n); }
  function boardOptions(selected) {
    var mine = store().myBoards.map(function(b){ return '<option value="mine:'+esc(b.id)+'"'+(selected==="mine:"+b.id?" selected":"")+'>'+esc(G.boardName(b))+"</option>"; }).join("");
    return C.BOARDS.concat(C.NEW_BOARDS).concat(C.SEASONAL_BOARDS).map(function(b){
      return '<option value="'+b.id+'"'+(selected===b.id?" selected":"")+'>'+esc(G.boardName(b))+"</option>";
    }).join("") + mine;
  }
  function boardFromValue(v) {
    if (v && v.indexOf("mine:")===0) {
      var b = store().myBoards.find(function(x){return x.id===v.slice(5);});
      if (b) return C.normalizeBoard(b);
    }
    return C.findBoard(v) || C.BOARDS[0];
  }
  function tokenOptions(selected) {
    return TOKENS.map(function(t){ return '<option value="'+t+'"'+(t===selected?" selected":"")+'>'+tt(t)+"</option>"; }).join("");
  }
  function linkBox(url, label) {
    return '<div class="link-box"><label>'+esc(label)+'<textarea readonly rows="3" class="link-text">'+esc(url)+'</textarea></label>'
      + '<div class="mode-actions"><button type="button" class="btn btn-primary" data-share-link>'+tt("share")+'</button>'
      + '<button type="button" class="btn" data-copy-link>'+tt("copyLink")+'</button><span role="status" class="copy-status"></span></div></div>';
  }
  function wireLinkBoxes(root) {
    (root||document).querySelectorAll(".link-box").forEach(function(box){
      if (box.dataset.wired) return; box.dataset.wired="1";
      var text = box.querySelector(".link-text").value;
      box.querySelector("[data-copy-link]").addEventListener("click", function(){
        var done=function(){ box.querySelector(".copy-status").textContent=tt("copied"); };
        if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, function(){ box.querySelector(".link-text").select(); });
        else { box.querySelector(".link-text").select(); document.execCommand("copy"); done(); }
      });
      var share=box.querySelector("[data-share-link]");
      if (!navigator.share) share.hidden=true;
      else share.addEventListener("click", function(){ navigator.share({title:document.title, url:text}).catch(function(){}); });
    });
  }
  function setBar(renderer) { barRenderer = renderer; renderBar(); }
  function renderBar() {
    var bar = $("session-bar");
    if (!barRenderer) { bar.hidden=true; bar.innerHTML=""; return; }
    bar.hidden=false; barRenderer(bar); wireLinkBoxes(bar);
  }
  function sessionChanged() {
    if (!G.session()) { barRenderer=null; renderBar(); }
  }

  /* ------------------------------ daily ------------------------------ */
  var dailyCache = {};
  function getDaily(date) { return dailyCache[date] || (dailyCache[date] = C.dailyForDate(date)); }
  function streak() {
    var n=0, d=colomboDate();
    if (!store().daily[d]) d=addDays(d,-1);
    while (store().daily[d]) { n++; d=addDays(d,-1); }
    return n;
  }
  function startDaily(date, practice) {
    var daily=getDaily(date);
    var progress = (!practice && store().dailyProgress && store().dailyProgress.date===date) ? store().dailyProgress.rolls : [];
    var state = C.replayStates(daily.board, progress, {playerCount:1,specials:false,rules:"daily"}).final;
    var index = progress.length;
    var sess = {
      kind:"daily", names:["Human"], commentate:true, localPlayer:0, suppressAgent:true,
      date:date, daily:daily,
      status:function(){
        if (index>=48 && !G.state().winner) return tt("dailyOut");
        return null;
      },
      onRoll:function(){
        index=G.state().totalRolls;
        if (!practice) { store().dailyProgress={date:date,rolls:G.state().rolls.slice()}; save(); }
        renderBar();
      },
      onFinish:function(){
        var n=G.state().totalRolls, stars=daily.starsFor(n);
        var first = date===colomboDate() && !store().daily[date] && !practice;
        if (first) store().daily[date]={rolls:n,stars:stars,par:daily.par,finishedAt:Date.now()};
        if (!practice && store().dailyProgress && store().dailyProgress.date===date) store().dailyProgress=null;
        save();
        return { title:tt("dailyWin",{n:n}),
          detail:tt("dailyDetail",{par:daily.par,stars:starsText(stars),snakes:G.state().players[0].snakes,date:date}),
          share:tt("dailyShare",{date:date,n:n,par:daily.par,stars:starsText(stars),snakes:G.state().players[0].snakes,ladders:G.state().players[0].ladders}) };
      }
    };
    /* The roll button asks for a pair, not a die. game.js calls dice()
       only for ordinary seeded sessions, so daily intercepts through a
       choice-style hook set below in chooseDailyDie. */
    sess.dicePairs=daily.pairs; sess.pairIndex=function(){return G.state().totalRolls;};
    G.startSession(Object.assign(sess,{state:state,announce:tt("dailyTitle")}));
    setBar(function(bar){
      var used=G.state()?G.state().totalRolls:0;
      bar.innerHTML='<p><strong>'+tt("daily")+" · "+date+'</strong> · '+tt("par",{n:daily.par})
        +' · '+tt("pairsLeft",{n:Math.max(0,48-used)})+(practice?' · '+tt("practice"):'')
        +'</p><p class="mode-note">'+tt("dailyClean")+"</p>";
    });
  }
  function renderDaily(panel) {
    var date=colomboDate(), daily=getDaily(date), done=store().daily[date];
    var progress=store().dailyProgress&&store().dailyProgress.date===date&&store().dailyProgress.rolls.length;
    panel.innerHTML='<h3>'+tt("dailyTitle")+'</h3><p>'+tt("dailyNote")+'</p>'
      +'<p class="mode-stats"><span>'+date+'</span><span>'+tt("par",{n:daily.par})+'</span><span>'
      +tt("average",{n:daily.stats.mean.toFixed(1)})+'</span><span>'+tt("streak",{n:streak()})+"</span></p>"
      +(done?'<p><strong>'+tt("doneToday",{n:done.rolls,stars:starsText(done.stars)})+"</strong></p>":"")
      +'<div class="mode-actions"><button type="button" class="btn btn-primary" id="daily-play">'
      +(done?tt("practice"):progress?tt("continueDaily"):tt("playDaily"))+"</button></div>"
      +'<h4>'+tt("archive")+'</h4><div class="mode-actions" id="daily-archive">'
      +[1,2,3,4,5,6,7].map(function(n){var d=addDays(date,-n);return '<button type="button" class="btn" data-date="'+d+'">'+d.slice(5)+"</button>";}).join("")
      +'</div><label class="mode-field">'+tt("playDate")+'<input type="date" id="daily-date" max="'+date+'"></label> '
      +'<button type="button" class="btn" id="daily-date-go">'+tt("playDate")+"</button>";
    $("daily-play").addEventListener("click",function(){startDaily(date,!!done);});
    panel.querySelectorAll("[data-date]").forEach(function(b){b.addEventListener("click",function(){startDaily(b.dataset.date,true);});});
    $("daily-date-go").addEventListener("click",function(){if($("daily-date").value)startDaily($("daily-date").value,$("daily-date").value!==date||!!done);});
  }

  /* ------------------------------ choice ------------------------------ */
  function chooseDie(dice, options) {
    return new Promise(function(resolve){
      var bar=$("choice-bar"); bar.hidden=false;
      bar.innerHTML='<p><strong>'+tt("pickDie")+'</strong></p><div class="choice-options">'
        +options.map(function(o,i){
          var note=o.win?tt("winsNow"):o.snake?tt("snakeWarn"):o.ladder?tt("ladderGood"):o.bounced?tt("bounce"):"";
          return '<button type="button" class="choice-die" data-i="'+i+'"><span class="choice-num">'+o.die+'</span><span>'
            +tt("lands",{n:o.to})+(note?' · <strong>'+note+"</strong>":"")+"</span><kbd>"+(i+1)+"</kbd></button>";
        }).join("")+"</div>";
      function done(die){bar.hidden=true;bar.innerHTML="";document.removeEventListener("keydown",key);resolve(die);}
      function key(e){if(e.key==="1"||e.key==="2"){e.preventDefault();done(dice[Number(e.key)-1]);}}
      document.addEventListener("keydown",key);
      bar.querySelectorAll(".choice-die").forEach(function(b){b.addEventListener("click",function(){done(dice[Number(b.dataset.i)]);});});
      bar.querySelector(".choice-die").focus();
      G.announce(tt("pickDie")+": "+options.map(function(o){return o.die+" → "+o.to;}).join(", "));
    });
  }
  function renderChoice(panel) {
    panel.innerHTML='<h3>'+tt("choiceTitle")+'</h3><p>'+tt("choiceNote")+'</p>'
      +'<label class="mode-field">'+tt("board")+'<select id="choice-board">'+boardOptions(G.prefs().boardId)+"</select></label>"
      +'<label class="mode-field">'+tt("opponent")+'<select id="choice-opp"><option value="agent">'+tt("vsAgent")+'</option><option value="duo">'+tt("twoHumans")+"</option></select></label>"
      +'<div class="mode-actions"><button type="button" class="btn btn-primary" id="choice-start">'+tt("startChoice")+"</button></div>";
    $("choice-start").addEventListener("click",function(){
      var duo=$("choice-opp").value==="duo";
      G.startSession({kind:"choice",board:boardFromValue($("choice-board").value),rules:"choice",
        names:duo?["Human 1","Human 2"]:["Human","Site Agent"],agentPlayer:duo?null:1,commentate:!duo});
      setBar(function(bar){bar.innerHTML='<p><strong>'+tt("choice")+'</strong> · '+tt("choiceClean")+"</p>";});
    });
  }

  /* ------------------------------ editor ------------------------------ */
  var draft=null, tool="snake", pending=null, editorTimer=null, editorStats=null;
  function blankBoard(){return {id:"mine-"+Date.now().toString(36),name:"My board",nameSi:"මගේ පුවරුව",themeId:"sinharaja",size:100,columns:10,snakes:{},ladders:{},specials:{}};}
  function warningText(w) {
    var map={topSnake:"topSnakeWarn",hugeDrop:"warnHuge",longTail:"warnTail",over100:"warnOver",lateCruelty:"warnLate",decoration:"warnDecoration",toll:"warnToll",tooShort:"warnShort"};
    return tt(map[w.code]||"warnTail",{square:w.square||"",n:w.n||"",median:w.median||"",p90:w.p90||"",jump:w.jump||""});
  }
  function renderEditor(panel) {
    if (!draft) draft=blankBoard();
    var errors=C.validateBoardCodes(draft);
    function mark(n){
      if(draft.snakes[n])return "S→"+draft.snakes[n];
      if(Object.values(draft.snakes).indexOf(n)>=0)return "·s";
      if(draft.ladders[n])return "L→"+draft.ladders[n];
      if(Object.values(draft.ladders).indexOf(n)>=0)return "·L";
      if(draft.specials[n])return {again:"↻",miss:"☾",swap:"⇄"}[draft.specials[n]];
      return "";
    }
    var cells="";
    for(var row=9;row>=0;row--)for(var col=0;col<10;col++){
      var n=row%2===0?row*10+col+1:row*10+(10-col);
      var cls=draft.snakes[n]?" has-snake":draft.ladders[n]?" has-ladder":draft.specials[n]?" has-special":"";
      cells+='<button type="button" class="editor-cell'+cls+(pending===n?" pending":"")+'" data-n="'+n+'" aria-label="'+n+" "+esc(mark(n))+'"><span>'+n+'</span><small>'+esc(mark(n))+"</small></button>";
    }
    panel.innerHTML='<h3>'+tt("editorTitle")+'</h3><p>'+tt("editorNote")+'</p>'
      +'<div class="mode-grid"><label class="mode-field">'+tt("boardName")+'<input id="ed-name" maxlength="40" value="'+esc(lang()==="si"?draft.nameSi:draft.name)+'"></label>'
      +'<label class="mode-field">'+tt("scenery")+'<select id="ed-theme">'+C.BOARDS.map(function(b){return '<option value="'+b.id+'"'+(b.id===draft.themeId?" selected":"")+'>'+esc(G.boardName(b))+"</option>";}).join("")+"</select></label>"
      +'<label class="mode-field">'+tt("copyOf")+'<select id="ed-copy"><option value="">—</option>'+boardOptions("")+"</select></label></div>"
      +'<div class="mode-actions" role="group" aria-label="'+tt("toolsAria")+'">'
      +["snake","ladder","again","miss","swap","erase"].map(function(k){return '<button type="button" class="btn" data-tool="'+k+'" aria-pressed="'+String(tool===k)+'">'+tt(k)+"</button>";}).join("")
      +'</div><p role="status">'+(pending?tt("tapEnd",{n:pending}):tt("tapStart"))+'</p>'
      +'<div class="editor-scroll"><div class="editor-grid">'+cells+"</div></div>"
      +'<div id="ed-feedback" aria-live="polite">'
      +(errors.length?'<ul class="editor-errors">'+errors.slice(0,8).map(function(e){return "<li>"+esc(tt("invalid_"+e.code,{square:e.square||""}))+"</li>";}).join("")+"</ul>"
        :'<p class="editor-valid">✓ '+tt("valid")+"</p>")
      +'<p id="ed-stats">'+tt("simulating")+'</p><ul id="ed-warnings"></ul></div>'
      +'<div class="mode-actions"><button type="button" class="btn" id="ed-blank">'+tt("blank")+'</button>'
      +'<button type="button" class="btn" id="ed-surprise">'+tt("surprise")+'</button>'
      +'<button type="button" class="btn" id="ed-save">'+tt("save")+'</button>'
      +'<button type="button" class="btn btn-primary" id="ed-play"'+(errors.length?" disabled":"")+'>'+tt("play")+'</button>'
      +'<button type="button" class="btn" id="ed-share"'+(errors.length?" disabled":"")+'>'+tt("shareBoard")+'</button><span id="ed-status" role="status"></span></div>'
      +'<div id="ed-link"></div>'
      +(store().myBoards.length?'<h4>'+tt("myBoards")+'</h4><ul class="mode-list">'+store().myBoards.map(function(b,i){
          return '<li><span>'+esc(G.boardName(b))+'</span><button type="button" class="btn" data-edit="'+i+'">'+tt("edit")+'</button><button type="button" class="btn" data-del="'+i+'">'+tt("delete")+"</button></li>";}).join("")+"</ul>":"");
    panel.querySelectorAll("[data-tool]").forEach(function(b){b.addEventListener("click",function(){tool=b.dataset.tool;pending=null;renderEditor(panel);});});
    panel.querySelectorAll(".editor-cell").forEach(function(b){b.addEventListener("click",function(){
      var n=Number(b.dataset.n);
      if(tool==="erase"){
        delete draft.snakes[n];delete draft.ladders[n];delete draft.specials[n];
        Object.keys(draft.snakes).forEach(function(k){if(draft.snakes[k]===n)delete draft.snakes[k];});
        Object.keys(draft.ladders).forEach(function(k){if(draft.ladders[k]===n)delete draft.ladders[k];});
      } else if(["again","miss","swap"].indexOf(tool)>=0){ draft.specials[n]=tool; }
      else if(pending===null){ pending=n; renderEditor(panel); return; }
      else {
        var a=pending; pending=null;
        if(tool==="snake")draft.snakes[Math.max(a,n)]=Math.min(a,n);
        else draft.ladders[Math.min(a,n)]=Math.max(a,n);
      }
      draft.snakeMeta=null; renderEditor(panel);
    });});
    $("ed-name").addEventListener("change",function(){ if(lang()==="si"){draft.nameSi=this.value;draft.name=draft.name||this.value;}else{draft.name=this.value;draft.nameSi=draft.nameSi||this.value;} });
    $("ed-theme").addEventListener("change",function(){draft.themeId=this.value;});
    $("ed-copy").addEventListener("change",function(){
      if(!this.value)return; var b=C.normalizeBoard(boardFromValue(this.value));
      draft=Object.assign(b,{id:"mine-"+Date.now().toString(36),size:100,columns:10});
      /* Editor is 100-square in this version; other sizes copy only if 100. */
      if(C.boardSize(boardFromValue(this.value))!==100){$("ed-status").textContent=tt("editor100");draft=blankBoard();}
      renderEditor(panel);
    });
    $("ed-blank").addEventListener("click",function(){draft=blankBoard();renderEditor(panel);});
    $("ed-surprise").addEventListener("click",function(){
      var seed=Math.floor(Math.random()*1e9);
      draft=C.generateBoard(C.seededRandom(seed),{difficulty:3,id:"mine-"+Date.now().toString(36),name:"Surprise climb",nameSi:"පුදුම නැග්මක්"});
      renderEditor(panel);
    });
    $("ed-save").addEventListener("click",function(){
      var copy=C.normalizeBoard(draft), i=store().myBoards.findIndex(function(b){return b.id===copy.id;});
      if(i>=0)store().myBoards[i]=copy;else store().myBoards.push(copy);
      save(); renderEditor(panel); $("ed-status").textContent=tt("saved");
    });
    $("ed-play").addEventListener("click",function(){
      G.startSession({kind:"custom",board:C.normalizeBoard(draft),names:["Human","Site Agent"],agentPlayer:1,commentate:true});
      setBar(function(bar){bar.innerHTML='<p><strong>'+esc(G.boardName(draft))+'</strong> · '+tt("editor")+"</p>";});
    });
    $("ed-share").addEventListener("click",function(){
      $("ed-link").innerHTML=linkBox(L.linkFor(L.encodeBoard(C.normalizeBoard(draft))),tt("shareBoard"));
      wireLinkBoxes(panel);
    });
    panel.querySelectorAll("[data-edit]").forEach(function(b){b.addEventListener("click",function(){draft=C.normalizeBoard(store().myBoards[Number(b.dataset.edit)]);renderEditor(panel);});});
    panel.querySelectorAll("[data-del]").forEach(function(b){b.addEventListener("click",function(){store().myBoards.splice(Number(b.dataset.del),1);save();renderEditor(panel);});});
    clearTimeout(editorTimer);
    editorTimer=setTimeout(function(){
      if(!$("ed-stats"))return;
      if(errors.length){$("ed-stats").textContent="";return;}
      editorStats=C.simulateBoard(draft,{games:1200,seed:12345,specials:true});
      if(!$("ed-stats"))return;
      $("ed-stats").textContent=tt("stats",{mean:editorStats.mean.toFixed(1),median:editorStats.median,p90:editorStats.p90,snakes:editorStats.snakesPerGame.toFixed(1)})+" (1,200)";
      $("ed-warnings").innerHTML=C.editorWarnings(draft,editorStats).slice(0,6).map(function(w){return '<li class="warn-'+w.level+'">'+esc(warningText(w))+"</li>";}).join("");
    },60);
  }

  /* ------------------------------ link play ------------------------------ */
  function saveLinkGame(d) {
    d.updatedAt=Date.now(); store().linkGames[d.gameId]=d;
    var ids=Object.keys(store().linkGames);
    if(ids.length>20) ids.sort(function(a,b){return (store().linkGames[a].updatedAt||0)-(store().linkGames[b].updatedAt||0);}).slice(0,ids.length-20).forEach(function(id){delete store().linkGames[id];});
    save();
  }
  function linkNames(d){return [d.hostName,d.guestName];}
  function startLinkGame(d, localPlayer, animateFrom) {
    var played=L.validateGame(d);
    d.localPlayer=localPlayer; d.seenRolls=d.rollsPlayed; saveLinkGame(d);
    var seed=L.seedFor(d.hostSecret,d.guestSecret);
    var stream=C.diceStream(seed);
    for(var i=0;i<d.rollsPlayed;i++)stream();
    var sess={kind:"link",names:linkNames(d),tokens:[d.hostToken,d.guestToken],localPlayer:localPlayer,
      suppressAgent:true,dice:stream,linkData:d,
      onRoll:function(){
        if(G.state().winner!==null||G.state().current!==localPlayer){
          d.rollsPlayed=G.state().totalRolls; d.seenRolls=d.rollsPlayed; sess.locked=true; saveLinkGame(d);
        }
        renderBar();
      },
      onFinish:function(){ d.rollsPlayed=G.state().totalRolls; saveLinkGame(d); return null; }};
    var startState = animateFrom!=null && animateFrom<d.rollsPlayed ? played.states[animateFrom] : played.state;
    if (animateFrom!=null && animateFrom<d.rollsPlayed) sess.locked=true;
    else if (played.state.winner===null && played.state.current!==localPlayer) sess.locked=true;
    G.startSession(Object.assign(sess,{state:startState}));
    setBar(function(bar){
      var st=G.state(), other=linkNames(d)[1-localPlayer];
      var html='<p><strong>'+tt("link")+'</strong> · '+esc(d.hostName)+" vs "+esc(d.guestName)+" · "+tt("seeded")+"</p>";
      if(st.winner!==null||st.current!==localPlayer){
        html+='<p>'+(st.totalRolls===d.rollsPlayed&&st.winner===null?tt("linkWaiting",{name:other}):tt("turnReady",{name:other}))+"</p>"
          +linkBox(L.linkFor(L.encodeGame(Object.assign({},d,{rollsPlayed:st.totalRolls}))),tt("sendTurn"));
      } else html+='<p>'+(st.totalRolls===0?tt("firstTurn"):tt("yourTurn"))+"</p>";
      bar.innerHTML=html;
    });
    if (animateFrom!=null && animateFrom<d.rollsPlayed) {
      G.playRolls(played.dice.slice(animateFrom)).then(function(){
        sess.locked = !(G.state().winner===null && G.state().current===localPlayer);
        G.updateControls(); renderBar();
      });
    }
  }
  function renderLink(panel) {
    var games=Object.values(store().linkGames).sort(function(a,b){return (b.updatedAt||0)-(a.updatedAt||0);});
    panel.innerHTML='<h3>'+tt("linkTitle")+'</h3><p>'+tt("linkNote")+'</p><p class="mode-note">'+tt("linkHonest")+'</p>'
      +'<div class="mode-grid"><label class="mode-field">'+tt("yourName")+'<input id="link-name" maxlength="24" value="'+esc(store().linkName||"")+'"></label>'
      +'<label class="mode-field">'+tt("token")+'<select id="link-token">'+tokenOptions("elephant")+"</select></label>"
      +'<label class="mode-field">'+tt("board")+'<select id="link-board">'+boardOptions("sinharaja")+"</select></label></div>"
      +'<div class="mode-actions"><button type="button" class="btn btn-primary" id="link-create">'+tt("createInvite")+'</button></div><div id="link-out"></div>'
      +(games.length?'<h4>'+tt("gamesInProgress")+'</h4><ul class="mode-list">'+games.map(function(d){
          var st=null; try{st=L.validateGame(d).state;}catch(e){}
          var mine=st&&st.winner===null&&st.current===d.localPlayer;
          return '<li><span><strong>'+esc(d.hostName)+" vs "+esc(d.guestName)+'</strong><br><small>'+esc(G.boardName(d.board))+" · "+(st&&st.winner!==null?"✓":mine?tt("yourTurn"):tt("waiting",{name:linkNames(d)[1-(d.localPlayer||0)]}))+'</small></span>'
            +'<button type="button" class="btn" data-open-game="'+esc(d.gameId)+'">'+tt("open")+'</button>'
            +'<button type="button" class="btn" data-del-game="'+esc(d.gameId)+'">'+tt("delete")+"</button></li>";
        }).join("")+"</ul>":"");
    $("link-create").addEventListener("click",function(){
      var name=$("link-name").value.trim()||"Human"; store().linkName=name;
      var secret=L.randomSecret(), gameId=L.randomSecret().slice(0,16);
      var d={gameId:gameId,board:boardFromValue($("link-board").value),specials:G.prefs().specials,
        hostName:name,hostToken:$("link-token").value,commitment:L.commitmentFor(secret)};
      store().linkPending[gameId]=Object.assign({},d,{hostSecret:secret,createdAt:Date.now()}); save();
      $("link-out").innerHTML='<p>'+tt("inviteReady")+"</p>"+linkBox(L.linkFor(L.encodeInvite(d)),tt("link"));
      wireLinkBoxes(panel);
    });
    panel.querySelectorAll("[data-open-game]").forEach(function(b){b.addEventListener("click",function(){
      var d=store().linkGames[b.dataset.openGame]; if(d)startLinkGame(d,d.localPlayer||0,null);
    });});
    panel.querySelectorAll("[data-del-game]").forEach(function(b){b.addEventListener("click",function(){delete store().linkGames[b.dataset.delGame];save();renderLink(panel);});});
  }

  /* ------------------------------ replay ------------------------------ */
  function rememberReplay() {
    var st=G.state(), sess=G.session();
    if(!st||st.winner===null||!st.rolls||(sess&&sess.kind==="replay"))return;
    var fragment=L.encodeReplay({board:st.board,specials:st.specials,playerCount:st.players.length,rules:st.rules,
      names:G.playerNames().concat(["Site Agent"]),tokens:(sess&&sess.tokens)||G.prefs().tokens,rolls:st.rolls});
    if(store().replays.some(function(r){return r.fragment===fragment;}))return;
    store().replays.unshift({at:Date.now(),fragment:fragment,label:G.boardName(st.board)+" · "+G.playerNames()[st.winner]+" · "+st.totalRolls});
    store().replays=store().replays.slice(0,20); save();
  }
  function startReplay(d) {
    var replay=C.replayStates(d.board,d.rolls,{playerCount:d.playerCount,specials:d.specials,rules:d.rules});
    var at=Math.min(d.startAt||0,d.rolls.length), playing=false;
    var sess={kind:"replay",names:d.names,tokens:d.tokens,suppressAgent:true,suppressWin:true,locked:true};
    G.startSession(Object.assign(sess,{state:replay.states[at]}));
    var highlights=C.replayHighlights(replay.events);
    setBar(function(bar){
      bar.innerHTML='<p><strong>'+tt("replayOf")+'</strong> · '+tt("rollOf",{n:at,total:d.rolls.length})+'</p>'
        +'<div class="replay-controls"><button type="button" class="btn" id="rp-back" aria-label="'+tt("stepBack")+'">⏮</button>'
        +'<button type="button" class="btn btn-primary" id="rp-play">'+(playing?"⏸":"▶")+' <span class="sr-only">'+tt("playPause")+'</span></button>'
        +'<button type="button" class="btn" id="rp-fwd" aria-label="'+tt("stepForward")+'">⏭</button>'
        +'<input type="range" id="rp-scrub" min="0" max="'+d.rolls.length+'" value="'+at+'" aria-label="'+tt("replayOf")+'"></div>'
        +(highlights.length?'<p class="mode-note">'+tt("highlights")+': '+highlights.slice(0,12).map(function(h){
            return '<button type="button" class="chip" data-roll="'+h.roll+'">'+({snake:"🐍",ladder:"🪜",bounce:"↩",forfeit:"6×3",win:"★"}[h.kind]||"•")+" "+h.roll+"</button>";}).join(" ")+"</p>":"")
        +'<div class="mode-actions"><button type="button" class="btn" id="rp-share">'+tt("shareReplay")+'</button></div><div id="rp-link"></div>';
      function show(n){at=Math.max(0,Math.min(d.rolls.length,n));G.showState(replay.states[at]);renderBar();}
      bar.querySelector("#rp-back").addEventListener("click",function(){playing=false;show(at-1);});
      bar.querySelector("#rp-fwd").addEventListener("click",function(){
        if(at>=d.rolls.length||G.busy())return;
        G.showState(replay.states[at]);
        G.roll(d.rolls[at]).then(function(){at++;renderBar();});
      });
      bar.querySelector("#rp-scrub").addEventListener("input",function(){playing=false;show(Number(this.value));});
      bar.querySelectorAll("[data-roll]").forEach(function(b){b.addEventListener("click",function(){playing=false;show(Number(b.dataset.roll)-1);});});
      bar.querySelector("#rp-play").addEventListener("click",function(){
        playing=!playing; renderBar();
        (function next(){
          if(!playing||at>=d.rolls.length){playing=false;renderBar();return;}
          G.showState(replay.states[at]);
          G.roll(d.rolls[at]).then(function(){at++;renderBar();next();});
        })();
      });
      bar.querySelector("#rp-share").addEventListener("click",function(){
        bar.querySelector("#rp-link").innerHTML=linkBox(L.linkFor(L.encodeReplay(Object.assign({},d,{startAt:at}))),tt("shareReplay"));
        wireLinkBoxes(bar);
      });
    });
  }
  function renderReplays(panel) {
    panel.innerHTML='<h3>'+tt("replaysTitle")+'</h3><p>'+tt("replaysNote")+'</p>'
      +(store().replays.length?'<ul class="mode-list">'+store().replays.map(function(r,i){
          return '<li><span>'+esc(r.label)+'<br><small>'+new Date(r.at).toLocaleString(lang()==="si"?"si-LK":"en-GB")+'</small></span>'
            +'<button type="button" class="btn btn-primary" data-watch="'+i+'">'+tt("watch")+'</button>'
            +'<button type="button" class="btn" data-share-replay="'+i+'">'+tt("share")+"</button></li>";}).join("")+'</ul><div id="replay-link"></div>'
        :'<p>'+tt("noReplays")+"</p>");
    panel.querySelectorAll("[data-watch]").forEach(function(b){b.addEventListener("click",function(){startReplay(L.decode(store().replays[Number(b.dataset.watch)].fragment));});});
    panel.querySelectorAll("[data-share-replay]").forEach(function(b){b.addEventListener("click",function(){
      $("replay-link").innerHTML=linkBox(L.linkFor(store().replays[Number(b.dataset.shareReplay)].fragment),tt("replayOf"));wireLinkBoxes(panel);
    });});
  }

  /* ------------------------------ tournament ------------------------------ */
  function tournamentSummary(t) {
    if(t.done)return tt("champion",{name:t.champion});
    var m=C.tournamentMatch(t);
    var extra=t.kind==="climb"?tt("lives",{n:t.lives}):t.kind==="bestOfFive"?tt("score",{a:t.score[0],b:t.score[1]}):tt("round",{n:t.round});
    return extra+" · "+tt("match",{a:m.names[0],b:m.names[1],board:G.boardName(C.findBoard(m.boardId))});
  }
  function playTournamentMatch() {
    var t=store().tournament, m=C.tournamentMatch(t);
    if(!m)return;
    var agent=t.kind==="climb"||(t.kind==="bestOfFive"&&t.names[1]==="Site Agent");
    G.startSession({kind:"tournament",boardId:m.boardId,names:m.names,agentPlayer:agent?1:null,commentate:agent,
      onFinish:function(){
        var st=G.state();
        var fragment=st.rolls?L.encodeReplay({board:st.board,specials:st.specials,names:m.names,tokens:G.prefs().tokens,rolls:st.rolls}):null;
        store().tournament=C.recordTournament(store().tournament,st.winner,{rolls:st.totalRolls,boardId:m.boardId,replay:fragment,names:m.names});
        save(); renderBar(); return {detail:tournamentSummary(store().tournament)};
      }});
    setBar(function(bar){
      var cur=store().tournament;
      bar.innerHTML='<p><strong>'+tt("tournament")+'</strong> · '+esc(tournamentSummary(cur))+'</p>'
        +(!cur.done&&G.state().winner!==null?'<div class="mode-actions"><button type="button" class="btn btn-primary" id="t-next">'+tt("nextMatch")+"</button></div>":"");
      var b=bar.querySelector("#t-next"); if(b)b.addEventListener("click",playTournamentMatch);
    });
  }
  function renderTournament(panel) {
    var t=store().tournament;
    panel.innerHTML='<h3>'+tt("tournamentTitle")+'</h3><p>'+tt("tournamentNote")+'</p>'
      +(t?'<div class="mode-card"><p><strong>'+esc(tt(t.kind))+'</strong><br>'+esc(tournamentSummary(t))+'</p>'
          +(t.history.length?'<ol>'+t.history.map(function(h){return "<li>"+esc((h.names||[]).join(" vs "))+" · "+esc(h.boardId||"")+" · "+h.rolls+"</li>";}).join("")+"</ol>":"")
          +'<div class="mode-actions">'+(!t.done?'<button type="button" class="btn btn-primary" id="t-play">'+tt("nextMatch")+"</button>":"")
          +'<button type="button" class="btn" id="t-abandon">'+tt("abandon")+"</button></div></div>":"")
      +'<div class="mode-grid">'
      +'<div class="mode-card"><h4>'+tt("climb")+'</h4><button type="button" class="btn btn-primary" data-t="climb">'+tt("start")+"</button></div>"
      +'<div class="mode-card"><h4>'+tt("bestOfFive")+'</h4><label class="mode-field">'+tt("opponent")+'<select id="t-opp"><option value="agent">'+tt("vsAgent")+'</option><option value="duo">'+tt("twoHumans")+'</select></label><button type="button" class="btn btn-primary" data-t="bestOfFive">'+tt("start")+"</button></div>"
      +'<div class="mode-card"><h4>'+tt("knockout")+'</h4><label class="mode-field">'+tt("namesHint")+'<textarea id="t-names" rows="4"></textarea></label><button type="button" class="btn btn-primary" data-t="knockout">'+tt("start")+'</button><p role="status" id="t-error"></p></div></div>';
    if($("t-play"))$("t-play").addEventListener("click",playTournamentMatch);
    if($("t-abandon"))$("t-abandon").addEventListener("click",function(){store().tournament=null;save();renderTournament(panel);});
    panel.querySelectorAll("[data-t]").forEach(function(b){b.addEventListener("click",function(){
      try{
        var kind=b.dataset.t;
        store().tournament=C.createTournament(kind,kind==="knockout"?{names:$("t-names").value.split("\n").map(function(x){return x.trim();}).filter(Boolean)}
          :kind==="bestOfFive"?{names:$("t-opp").value==="duo"?["Human 1","Human 2"]:["Human","Site Agent"]}:{});
        save(); playTournamentMatch();
      }catch(e){ if($("t-error"))$("t-error").textContent=e.message; }
    });});
  }

  /* ------------------------------ seasons ------------------------------ */
  function renderSeasons(panel) {
    var date=colomboDate(), season=C.seasonForDate(date);
    var other=C.SEASONAL_DATES.otherFestivals&&C.SEASONAL_DATES.otherFestivals[date];
    panel.innerHTML='<h3>'+tt("seasonsTitle")+'</h3><p>'+tt("seasonsNote")+'</p>'
      +'<p><strong>'+(season?tt("todaySeason",{name:(lang()==="si"?season.nameSi:season.name)+(season.kind==="poya"?" Poya":"")}):other?tt("todaySeason",{name:other}):tt("noSeason"))+"</strong></p>"
      +'<div class="mode-grid">'+C.SEASONAL_BOARDS.map(function(b){
          return '<div class="mode-card seasonal-card"><h4>'+esc(G.boardName(b))+(b.nameTa?' · '+esc(b.nameTa):"")+'</h4><p>'
            +esc(lang()==="si"?b.moodSi:b.mood)+'</p><p class="mode-note">'+tt(b.id==="poya-moon"?"poyaNote":"avuruduNote")+'</p>'
            +'<button type="button" class="btn btn-primary" data-season-board="'+b.id+'">'+tt("play")+"</button></div>";
        }).join("")+"</div>"
      +'<p class="mode-note">'+tt("gazette",{through:C.SEASONAL_DATES.through})+" "
      +Object.keys(C.SEASONAL_DATES.otherFestivals||{}).map(function(d){return d+" "+C.SEASONAL_DATES.otherFestivals[d];}).join(" · ")+"</p>";
    panel.querySelectorAll("[data-season-board]").forEach(function(b){b.addEventListener("click",function(){
      G.newGame(b.dataset.seasonBoard);
      $("board-frame").scrollIntoView({behavior:G.reducedMotion()?"auto":"smooth",block:"center"});
    });});
  }

  /* ------------------------------ incoming links ------------------------------ */
  function showIncoming(html) {
    var box=$("incoming"); box.hidden=false; box.innerHTML=html+'<div class="mode-actions"><button type="button" class="btn" id="incoming-close">'+tt("close")+"</button></div>";
    $("incoming-close").addEventListener("click",function(){box.hidden=true;});
    wireLinkBoxes(box);
    box.scrollIntoView({behavior:G.reducedMotion()?"auto":"smooth",block:"center"});
    return box;
  }
  function handleLink() {
    if(!/#[briag]=/.test(location.hash))return;
    var d;
    try{ d=L.decode(location.hash); }
    catch(e){ showIncoming('<h3>'+tt("link")+'</h3><p>'+esc(tt("linkError",{message:e.message}))+"</p>"); return; }
    if(d.type==="board"){
      var stats=C.simulateBoard(d.board,{games:600,seed:12345,specials:true});
      var box=showIncoming('<h3>'+tt("incomingBoard")+': '+esc(G.boardName(d.board))+'</h3><p>'
        +tt("snakesLadders",{s:Object.keys(d.board.snakes).length,l:Object.keys(d.board.ladders).length})+' · '
        +tt("stats",{mean:stats.mean.toFixed(1),median:stats.median,p90:stats.p90,snakes:stats.snakesPerGame.toFixed(1)})+'</p>'
        +'<div class="mode-actions"><button type="button" class="btn btn-primary" id="in-play">'+tt("play")+'</button>'
        +'<button type="button" class="btn" id="in-save">'+tt("saveCopy")+'</button>'
        +'<button type="button" class="btn" id="in-edit">'+tt("editCopy")+"</button></div>");
      box.querySelector("#in-play").addEventListener("click",function(){$("incoming").hidden=true;G.startSession({kind:"custom",board:d.board,names:["Human","Site Agent"],agentPlayer:1,commentate:true});});
      box.querySelector("#in-save").addEventListener("click",function(){store().myBoards.push(C.normalizeBoard(d.board));save();this.textContent=tt("saved");});
      box.querySelector("#in-edit").addEventListener("click",function(){draft=C.normalizeBoard(d.board);activeTab="editor";renderModes();$("incoming").hidden=true;$("more-ways").scrollIntoView();});
    } else if(d.type==="replay"){
      startReplay(d);
    } else if(d.type==="invite"){
      var box2=showIncoming('<h3>'+esc(tt("invited",{name:d.hostName}))+'</h3><p>'+tt("joinNote")+'</p><p><strong>'
        +esc(G.boardName(d.board))+'</strong></p><div class="mode-grid"><label class="mode-field">'+tt("yourName")
        +'<input id="join-name" maxlength="24" value="'+esc(store().linkName||"")+'"></label><label class="mode-field">'+tt("token")
        +'<select id="join-token">'+tokenOptions("cat")+'</select></label></div>'
        +'<div class="mode-actions"><button type="button" class="btn btn-primary" id="join-go">'+tt("accept")+'</button></div><div id="join-out"></div>');
      box2.querySelector("#join-go").addEventListener("click",function(){
        var name=box2.querySelector("#join-name").value.trim()||"Human 2"; store().linkName=name;
        var full=Object.assign({},d,{guestName:name,guestToken:box2.querySelector("#join-token").value,guestSecret:L.randomSecret(),localPlayer:1});
        store().linkPending[d.gameId]=full; save();
        box2.querySelector("#join-out").innerHTML='<p>'+esc(tt("acceptReady",{name:d.hostName}))+"</p>"+linkBox(L.linkFor(L.encodeAccept(full)),tt("link"));
        wireLinkBoxes(box2);
      });
    } else if(d.type==="accept"){
      var pending=store().linkPending[d.gameId];
      if(!pending||!pending.hostSecret){showIncoming('<p>'+esc(tt("linkError",{message:"host secret not on this phone"}))+"</p>");return;}
      startLinkGame(Object.assign({},d,{hostSecret:pending.hostSecret,rollsPlayed:0}),0,null);
    } else if(d.type==="game"){
      var stored=store().linkGames[d.gameId]||store().linkPending[d.gameId];
      if(stored&&stored.hostSecret){
        var check=L.checkProgress(Object.assign({seenRolls:stored.seenRolls||stored.rollsPlayed||0},stored),d);
        if(!check.ok&&check.reason==="old-link"){showIncoming('<p>'+tt("oldLink")+"</p>");return;}
      }
      var local=stored&&stored.localPlayer!=null?stored.localPlayer:(stored&&stored.hostSecret&&!stored.guestSecret?0:stored?1:null);
      var seen=stored?(stored.seenRolls||0):0;
      if(local===null){
        var box3=showIncoming('<h3>'+tt("whoAreYou")+'</h3><div class="mode-actions">'
          +linkNames(d).map(function(n,i){return '<button type="button" class="btn btn-primary" data-who="'+i+'">'+esc(n)+"</button>";}).join("")+"</div>");
        box3.querySelectorAll("[data-who]").forEach(function(b){b.addEventListener("click",function(){$("incoming").hidden=true;startLinkGame(d,Number(b.dataset.who),0);});});
      } else startLinkGame(d,local,Math.min(seen,d.rollsPlayed));
    }
  }

  /* ------------------------------ shell ------------------------------ */
  var TABS=[["daily",renderDaily],["choice",renderChoice],["editor",renderEditor],["link",renderLink],
    ["tournament",renderTournament],["replays",renderReplays],["seasons",renderSeasons]];
  function renderModes() {
    $("more-title").textContent=tt("more");
    $("more-note").textContent=tt("moreNote");
    var nav=$("mode-tabs");
    nav.innerHTML=TABS.map(function(x){return '<button type="button" role="tab" data-tab="'+x[0]+'" aria-selected="'+String(activeTab===x[0])+'">'+tt(x[0])+"</button>";}).join("");
    nav.querySelectorAll("[data-tab]").forEach(function(b){b.addEventListener("click",function(){activeTab=b.dataset.tab;renderModes();});});
    TABS.find(function(x){return x[0]===activeTab;})[1]($("mode-panel"));
    wireLinkBoxes($("mode-panel"));
  }
  function restartSession() {
    var sess=G.session(); if(!sess)return false;
    if(sess.kind==="daily"){startDaily(sess.date,true);return true;}
    if(sess.kind==="custom"||sess.kind==="choice"){
      var board=G.currentBoard();
      G.startSession({kind:sess.kind,board:board,rules:G.state().rules,names:sess.names,agentPlayer:sess.agentPlayer,commentate:sess.commentate});
      return true;
    }
    if(sess.kind==="tournament"&&store().tournament&&!store().tournament.done){playTournamentMatch();return true;}
    return false;
  }
  document.addEventListener("snakes:language",function(){renderModes();renderBar();});
  window.addEventListener("hashchange",handleLink);
  var tabParam=new URLSearchParams(location.search).get("tab");
  if(TABS.some(function(x){return x[0]===tabParam;}))activeTab=tabParam;
  renderModes();
  handleLink();
  /* Seasonal greeting on the day, without hijacking the board. */
  var season=C.seasonForDate(colomboDate());
  if(season&&!location.hash){
    var note=document.createElement("p"); note.className="season-greeting";
    note.textContent=tt("todaySeason",{name:(lang()==="si"?season.nameSi:season.name)+(season.kind==="poya"?" Poya":"")})+" — "+G.boardName(season.board);
    $("more-ways").prepend(note);
  }
  window.SnakesModes={chooseDie:chooseDie,sessionChanged:sessionChanged,rememberReplay:rememberReplay,
    restartSession:restartSession,renderModes:renderModes,startDaily:startDaily,strings:S,colomboDate:colomboDate};
})();
