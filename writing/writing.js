/*
 * writing.js — The Indrajith Post.
 *
 * The page renders writing/articles.json first, because that snapshot is
 * precached and complete for both DEV Community and Hashnode. Then, quietly
 * and only if the network cooperates, it asks DEV's public API whether
 * anything newer exists — DEV is the one platform whose CORS headers let a
 * browser read it. Hashnode's feed sends no such header, so Hashnode
 * arrives with the next snapshot run, and the colophon says exactly that.
 *
 * A few pieces ran on both platforms. The snapshot links identical titles,
 * and this file also catches the one pair that changed its title between
 * platforms by comparing opening words, so each piece is printed once with
 * the other copy linked beside it. Titles and excerpts are never rewritten:
 * they're marked lang="en" and stay as published in both editions.
 */
(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };
  var PLATFORMS = { dev: "DEV Community", hashnode: "Hashnode" };
  var PLATFORM_SHORT = { dev: "DEV", hashnode: "Hashnode" };

  var params = new URLSearchParams(location.search);
  var lang = "en";
  try { lang = localStorage.getItem("ib-writing-lang") === "si" ? "si" : "en"; } catch (e) {}
  if (params.get("lang")) lang = params.get("lang") === "si" ? "si" : "en";

  function reducedMotion() {
    return (window.PortfolioPreferences && window.PortfolioPreferences.reduced) ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  /* ======================================================================
     Words. The masthead keeps its name in both editions — newspapers do.
     Article titles aren't here at all, because they aren't ours to
     translate.
     ====================================================================== */

  var STRINGS = {
    en: {
      title: "The Indrajith Post — Writing by Indrajith Bandara",
      skip: "Skip to the front page",
      folioPlace: "Diyathalawa · Sri Lanka",
      tagline: "Networks, security, and the occasional packet that never arrived — everything I've published on DEV Community and Hashnode, set like a front page.",
      folioMotto: "Titles and opening words exactly as published",
      frontPage: "Front page", latest: "Latest dispatches",
      grepTitle: "Search the archive",
      grepLede: "A newspaper you can grep. Titles, opening words and tags all count, and the filters narrow by platform or section. Press / anywhere on the page to jump here.",
      grepLabel: "Search articles by title, opening words or tag",
      platform: "Platform", section: "Section", all: "all",
      archiveTitle: "Back issues, by year",
      archiveLede: "Every piece in the archive, newest year first. A few articles ran on both platforms; they appear once here, with the other copy linked beside them.",
      colophon: "Colophon", howMade: "how this page is made",
      footProse: "Written and built by Indrajith Bandara in Diyathalawa, Sri Lanka. The articles live on DEV Community and Hashnode; this page is just where I keep them in one place, and nothing here tracks you.",
      footHome: "← home", footLab: "the Lab", footNote: "no cookies · no tracking",
      leadStory: "Lead story", by: "By Indrajith Bandara",
      minRead: function (n) { return n + " min read"; },
      alsoOn: function (p) { return "also on " + p + " ↗"; },
      readOn: function (p) { return "Read the whole piece on " + p; },
      pullFrom: "from the lead story, word for word",
      photoCover: function (p) { return "The cover I chose when I published it on " + p + "."; },
      photoCard: "The card DEV generated for the piece — I didn't set a cover of my own.",
      photoNone: "Set by this page from the piece's own subject — its platform cover is a blank template, and a newspaper shouldn't print a blank.",
      traceCaption: "The shape of NetTrace's trace, drawn from the article — a schematic, not a Sentry screenshot, so there are no invented timings on it.",
      deck: "NetTrace plans an office network from a brief and a CIDR block. The interesting part isn't the agent — it's watching every step it takes as a trace, and finding out whether the plan can actually be trusted.",
      numbersTitle: "The edition in numbers",
      numPieces: "pieces", numEntries: "published copies", numYears: "years of writing", numMins: "minutes to read it all",
      numbersNote: function (n) { return n + " pieces ran on both platforms, which is why the copies outnumber the pieces. Reading times are DEV's own where DEV reports them, and counted from the text elsewhere."; },
      folioCounts: function (p, d, h) { return p + " unique pieces · " + (d + h) + " published copies · DEV " + d + " · Hashnode " + h; },
      pieces: function (n) { return n === 1 ? "1 piece" : n + " pieces"; },
      topics: {
        networking: { name: "Networking", cmd: "ls ~/writing/networking", lede: "The day job, written down. Subnetting without the panic, the 169.254 address that tells you a story, Wireshark, VLANs, IPv6 — most of these started as something a student asked me, and the answer turned out to be worth keeping." },
        security: { name: "Security", cmd: "ls ~/writing/security", lede: "Passwords and passkeys before zero trust, because that's the order people actually need them in. The older pieces here are where my writing started, back in 2022, and I've left them exactly as they were." },
        ai: { name: "AI & agents", cmd: "ls ~/writing/ai", lede: "This section has an arc, and I'm not going to pretend otherwise. It starts with 2023 curiosity about ChatGPT and ends with agents whose work I can verify — the questions got better, which is most of what learning is." },
        systems: { name: "Systems & learning", cmd: "ls ~/writing/systems", lede: "Cloud bills, backups, containers, Git, and the day I stopped chasing certifications. The practical shelf: things that save you money or grief, plus a little honest career arithmetic." }
      },
      adLabel: "Advertisement — the house one",
      adKicker: "From the same workshop",
      adTitleA: "Read about subnetting. ", adTitleB: "Then come and poke it.",
      adBody: "The lead story hands NetTrace 10.50.0.0/16 and asks for four VLANs. You don't need an agent to check its homework — the Lab's subnet calculator does the same arithmetic in your browser, shows you the bits, and lets you tap them until it clicks. Free, offline, no sign-up, in English and Sinhala.",
      adBtn: "Open the Networking Lab", adBtn2: "Subnet calculator",
      adFine: "No packets were harmed. The Lab runs entirely on your device; the only thing it sends anywhere is you, to the next tool.",
      yearMeta: function (n, d, h) { return n + (n === 1 ? " piece" : " pieces") + " · DEV " + d + " · Hashnode " + h; },
      grepIdle: function (n) { return n + " pieces in the archive. Start typing, or pick a filter — the front page below doesn't move until you ask it to."; },
      grepFound: function (n, q) { return n + (n === 1 ? " piece matches" : " pieces match") + (q ? " “" + q + "”" : " those filters") + "."; },
      grepNone: "exit status 1 — no matches",
      grepNoneBody: "Nothing in the archive matches that yet. Try a shorter word — “dns”, “backup”, “chatgpt” — or clear the filters and browse the sections.",
      clear: "clear search",
      error: "The snapshot didn't load, so there's no honest way to set this page. The writing itself is complete on DEV Community and Hashnode — the links are in the footer.",
      colo: [
        { h: "Where the stories come from", p: function (d) { return ["A snapshot script reads my complete DEV Community archive through its API and my complete Hashnode blog through its feed and sitemap, then writes one JSON file this page can render offline. The snapshot on your screen is from <b>" + d + "</b>."]; } },
        { h: "How fresh this edition is", p: null },
        { h: "Setting the page", p: function () { return ["Titles, dates and opening words are the platforms' own — nothing here is summarised or tidied up, including the 2022 pieces. The pull quote is a sentence lifted verbatim from the lead story. And there's no serif anywhere, because this site doesn't own one: the newspaper is made of rules, columns and mono kickers instead."]; } }
      ],
      liveChecking: "Asking DEV whether anything newer exists…",
      liveOk: function (t) { return "DEV was checked live at " + t + ", because its API lets a browser read it; anything newer than the snapshot is already on this page. Hashnode sends no such permission, so its pieces arrive with the next snapshot run."; },
      liveNew: function (t) { return "DEV was checked live at " + t + " and had something the snapshot hadn't seen, so this edition already includes it. Hashnode arrives with the next snapshot run."; },
      liveFail: "DEV couldn't be reached just now, so you're reading the snapshot exactly as it was taken. That's the whole point of having one — the page works offline, and Hashnode arrives with the next snapshot run either way."
    },
    si: {
      title: "The Indrajith Post — ඉන්ද්‍රජිත් බණ්ඩාරගේ ලියවිලි",
      skip: "මුල් පිටුවට යන්න",
      folioPlace: "දියතලාව · ශ්‍රී ලංකාව",
      tagline: "ජාල, ආරක්ෂාව, සහ කවදාවත් ළඟා නොවුණු ඒ packet එක — DEV Community එකෙයි Hashnode එකෙයි මම ප්‍රකාශ කරපු හැම දෙයක්ම, පත්තරයක මුල් පිටුවක් වගේ අකුරු අල්ලලා.",
      folioMotto: "මාතෘකා සහ ආරම්භක වචන ප්‍රකාශ කරපු විදිහටමයි",
      frontPage: "මුල් පිටුව", latest: "අලුත්ම පුවත්",
      grepTitle: "ලේඛනාගාරය සොයන්න",
      grepLede: "grep කරන්න පුළුවන් පත්තරයක්. මාතෘකා, ආරම්භක වචන සහ tags හැම එකක්ම ගණන් ගන්නවා; platform එකෙන් හරි අංශයෙන් හරි පෙරන්නත් පුළුවන්. පිටුවේ ඕනෑම තැනක / ඔබපු ගමන් මෙතනට පනිනවා.",
      grepLabel: "මාතෘකාවෙන්, ආරම්භක වචනවලින් හෝ tag එකෙන් ලිපි සොයන්න",
      platform: "Platform", section: "අංශය", all: "සියල්ල",
      archiveTitle: "පැරණි කලාප, අවුරුද්දෙන්",
      archiveLede: "ලේඛනාගාරයේ තියෙන හැම ලිපියක්ම, අලුත්ම අවුරුද්ද මුලින්. ලිපි කීපයක් platform දෙකේම ගියා; ඒවා මෙතන එක පාරයි පෙන්වන්නේ, අනිත් පිටපත ළඟින්ම link කරලා.",
      colophon: "Colophon", howMade: "මේ පිටුව හැදෙන හැටි",
      footProse: "දියතලාවේ ඉඳන් ඉන්ද්‍රජිත් බණ්ඩාර ලියලා, හදලා තියෙන්නේ. ලිපි තියෙන්නේ DEV Community එකෙයි Hashnode එකෙයි; මේ පිටුව ඒවා එක තැනක තියාගන්න තැන විතරයි, මෙතන කිසිම දෙයක් ඔයාව track කරන්නේ නැහැ.",
      footHome: "← මුලට", footLab: "Lab එක", footNote: "cookies නැහැ · tracking නැහැ",
      leadStory: "ප්‍රධාන පුවත", by: "ඉන්ද්‍රජිත් බණ්ඩාර",
      minRead: function (n) { return "විනාඩි " + n + "ක කියවීමක්"; },
      alsoOn: function (p) { return p + " එකෙත් තියෙනවා ↗"; },
      readOn: function (p) { return p + " එකේ සම්පූර්ණ ලිපිය කියවන්න"; },
      pullFrom: "ප්‍රධාන පුවතෙන්ම, වචනයෙන් වචනය",
      photoCover: function (p) { return p + " එකේ ප්‍රකාශ කරද්දී මම තෝරපු cover එක."; },
      photoCard: "මේ ලිපියට DEV එකෙන් හදපු card එක — මම මගේම cover එකක් දැම්මේ නැහැ.",
      photoNone: "මේ පිටුව ලිපියේම මාතෘකාවෙන් අකුරු අල්ලපු එක — platform එකේ cover එක හිස් template එකක්, පත්තරයක් හිස් තැනක් මුද්‍රණය කරන්න හොඳ නැහැ.",
      traceCaption: "NetTrace trace එකේ හැඩය, ලිපියෙන්ම අඳලා — මේක schematic එකක්, Sentry screenshot එකක් නෙවෙයි, ඉතින් හදපු වෙලාවල් මෙතන නැහැ.",
      deck: "NetTrace කියන්නේ විස්තරයක් සහ CIDR block එකක් දීපු ගමන් කාර්යාල ජාලයක් සැලසුම් කරන agent කෙනෙක්. රසවත් කොටස agent නෙවෙයි — එයා ගන්න හැම පියවරක්ම trace එකක් විදිහට බලාගෙන, ඒ සැලැස්ම ඇත්තටම විශ්වාස කරන්න පුළුවන්ද කියලා හොයාගන්න එකයි.",
      numbersTitle: "අංකවලින් මේ කලාපය",
      numPieces: "ලිපි", numEntries: "ප්‍රකාශිත පිටපත්", numYears: "ලියපු අවුරුදු", numMins: "සේරම කියවන්න විනාඩි",
      numbersNote: function (n) { return "ලිපි " + n + "ක් platform දෙකේම ගියා, පිටපත් ගාණ ලිපි ගාණට වඩා වැඩි ඒකයි. DEV එක කියවීමේ වෙලාව කියන තැන ඒ අගයමයි; අනිත් තැන්වල ලිපියේ වචනවලින් ගණන් හදලා."; },
      folioCounts: function (p, d, h) { return "ලිපි " + p + " · DEV " + d + " · Hashnode " + h; },
      pieces: function (n) { return "ලිපි " + n; },
      topics: {
        networking: { name: "ජාලකරණය", cmd: "ls ~/writing/networking", lede: "දවසේ රැකියාව, ලියලා තියලා. කලබල නැතුව subnetting, කතාවක් කියන 169.254 ලිපිනය, Wireshark, VLAN, IPv6 — මේවායින් වැඩිහරියක් පටන් ගත්තේ ශිෂ්‍යයෙක් අහපු ප්‍රශ්නයකින්, උත්තරය තියාගන්න වටින එකක් වුණා." },
        security: { name: "ආරක්ෂාව", cmd: "ls ~/writing/security", lede: "Zero trust එකට කලින් passwords සහ passkeys, මොකද මිනිස්සුන්ට ඒවා ඕනි වෙන පිළිවෙළ ඒකයි. මෙතන තියෙන පැරණි ලිපි තමයි 2022දී මගේ ලියවිල්ල පටන් ගත්තු තැන; ඒවා තිබ්බ විදිහටම තියලා තියෙනවා." },
        ai: { name: "AI සහ agents", cmd: "ls ~/writing/ai", lede: "මේ අංශයට ගමනක් තියෙනවා, ඒක නැහැ වගේ පෙන්වන්න මම යන්නේ නැහැ. 2023දී ChatGPT ගැන තිබ්බ කුතුහලයෙන් පටන් අරන්, වැඩේ තහවුරු කරන්න පුළුවන් agents ළඟින් ඉවර වෙනවා — ප්‍රශ්න හොඳ වුණා, ඉගෙනීම කියන්නේ වැඩිහරියක් ඒකයි." },
        systems: { name: "Systems සහ ඉගෙනීම", cmd: "ls ~/writing/systems", lede: "Cloud බිල්, backups, containers, Git, සහ certifications පස්සේ දුවන එක නැවැත්තුව දවස. ප්‍රායෝගික රාක්කය: සල්ලි හරි දුක හරි ඉතුරු කරන දේවල්, අවංක වෘත්තීය ගණිතයක් එක්ක." }
      },
      adLabel: "දැන්වීම — අපේම එක",
      adKicker: "ඒ වැඩපොළෙන්මයි",
      adTitleA: "Subnetting ගැන කියවන්න. ", adTitleB: "ඊට පස්සේ ඇවිත් ඔබලා බලන්න.",
      adBody: "ප්‍රධාන පුවත NetTrace එකට 10.50.0.0/16 දීලා VLAN හතරක් ඉල්ලනවා. ඒ ගෙදර වැඩේ හරිද බලන්න ඔයාට agent කෙනෙක් ඕනි නැහැ — Lab එකේ subnet calculator එක ඒ ගණිතයම ඔයාගේ browser එකේ කරලා, bits පෙන්වලා, තේරෙනකල් ඔබන්න දෙනවා. නොමිලේ, offline, sign-up නැතුව, ඉංග්‍රීසියෙනුයි සිංහලෙනුයි.",
      adBtn: "Networking Lab එක අරින්න", adBtn2: "Subnet calculator එක",
      adFine: "Packets කිසිවකට හානියක් වුණේ නැහැ. Lab එක සම්පූර්ණයෙන්ම ඔයාගේ device එකේ දුවන්නේ; ඒක කොහෙටහරි යවන එකම දේ ඔයාවයි, ඊළඟ මෙවලමට.",
      yearMeta: function (n, d, h) { return "ලිපි " + n + " · DEV " + d + " · Hashnode " + h; },
      grepIdle: function (n) { return "ලේඛනාගාරයේ ලිපි " + n + "ක්. ලියන්න පටන් ගන්න, නැත්නම් filter එකක් තෝරන්න — ඔයා කියනකල් පහළ මුල් පිටුව හෙලවෙන්නේ නැහැ."; },
      grepFound: function (n, q) { return (q ? "“" + q + "” එකට" : "ඒ filtersවලට") + " ලිපි " + n + "ක් ගැලපෙනවා."; },
      grepNone: "exit status 1 — ගැලපීම් නැහැ",
      grepNoneBody: "ඒකට ගැලපෙන දෙයක් තාම ලේඛනාගාරයේ නැහැ. කෙටි වචනයක් උත්සාහ කරන්න — “dns”, “backup”, “chatgpt” — නැත්නම් filters අයින් කරලා අංශ බලන්න.",
      clear: "සෙවුම අයින් කරන්න",
      error: "Snapshot එක load වුණේ නැහැ, ඉතින් මේ පිටුව අවංකව අකුරු අල්ලන්න විදිහක් නැහැ. ලියවිල්ලම DEV Community එකෙයි Hashnode එකෙයි සම්පූර්ණයෙන් තියෙනවා — links footer එකේ.",
      colo: [
        { h: "පුවත් එන්නේ කොහෙන්ද", p: function (d) { return ["Snapshot script එකක් මගේ සම්පූර්ණ DEV Community ලේඛනාගාරය ඒ API එකෙනුයි, සම්පූර්ණ Hashnode blog එක feed එකෙනුයි sitemap එකෙනුයි කියවලා, මේ පිටුවට offline වුණත් අඳින්න පුළුවන් එක JSON file එකක් ලියනවා. ඔයාගේ තිරයේ තියෙන snapshot එක <b>" + d + "</b> එකේ."]; } },
        { h: "මේ කලාපය කොච්චර අලුත්ද", p: null },
        { h: "පිටුව අකුරු අල්ලන හැටි", p: function () { return ["මාතෘකා, දින සහ ආරම්භක වචන platformවලම ඒවා — 2022 ලිපිත් ඇතුළුව, මෙතන කිසිම දෙයක් සාරාංශ කරලාවත් පිළිවෙළ කරලාවත් නැහැ. Pull quote එක ප්‍රධාන පුවතෙන්ම ඒ විදිහටම උස්සපු වාක්‍යයක්. Serif අකුරක් කොහෙවත් නැහැ, මොකද මේ site එකට එකක් නැහැ: පත්තරය හැදිලා තියෙන්නේ ඉරි, තීරු සහ mono kickersවලින්."]; } }
      ],
      liveChecking: "අලුත් දෙයක් තියෙනවද කියලා DEV එකෙන් අහනවා…",
      liveOk: function (t) { return "DEV එක " + t + "ට live බලලා තියෙනවා, මොකද ඒ API එක browser එකකට කියවන්න දෙනවා; snapshot එකට වඩා අලුත් ඕනෑම දෙයක් දැනටමත් මේ පිටුවේ. Hashnode එහෙම අවසරයක් දෙන්නේ නැහැ, ඉතින් ඒ ලිපි එන්නේ ඊළඟ snapshot එකත් එක්ක."; },
      liveNew: function (t) { return "DEV එක " + t + "ට live බලද්දී snapshot එක නොදැක්ක දෙයක් තිබ්බා, ඉතින් මේ කලාපයේ ඒක දැනටමත් ඇතුළත්. Hashnode එන්නේ ඊළඟ snapshot එකත් එක්ක."; },
      liveFail: "DEV එකට දැන් ළඟා වෙන්න බැරි වුණා, ඉතින් ඔයා කියවන්නේ snapshot එක ගත්තු විදිහටමයි. එකක් තියාගන්න හේතුවම ඒකයි — පිටුව offline වැඩ කරනවා, Hashnode කොහොමත් එන්නේ ඊළඟ snapshot එකත් එක්ක."
    }
  };
  var t = function () { return STRINGS[lang]; };
  var TOPIC_ORDER = ["networking", "security", "ai", "systems"];
  var KNOWN_LEAD = "dev:tracing-a-network-planning-agent-with-sentry-what-the-spans-showed-me-3id4";

  /* ------------------------------- helpers ------------------------------- */

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function extLink(href, cls) {
    var a = el("a", cls);
    a.href = href; a.target = "_blank"; a.rel = "noopener noreferrer";
    return a;
  }
  function fmtDate(iso, style) {
    var opts = style === "long"
      ? { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }
      : style === "short"
        ? { day: "2-digit", month: "short", timeZone: "UTC" }
        : { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" };
    try { return new Intl.DateTimeFormat(lang === "si" ? "si-LK" : "en-GB", opts).format(new Date(iso)); }
    catch (e) { return iso.slice(0, 10); }
  }
  function topicOf(a) {
    var s = (a.title + " " + (a.tags || []).join(" ")).toLowerCase();
    var title = a.title.toLowerCase();
    if (/^git |aws free tier|backup rule|containers|cisco learning|cloud shared|top courses|stopped chasing certifications/.test(title)) return "systems";
    if (/dhcp|dns|vlan|wireshark|subnet|routing|switching|ipv6|osi model|network monitoring|linux networking|networking commands/.test(title)) return "networking";
    if (/chatgpt|adobe ai|ai search|netintel|ai tools|quantum ai|ai-powered|google ai|agent/.test(title)) return "ai";
    if (/password|ssh|tls|https|zero trust|\bsoc\b|cyber|social engineering|authentication|application security|risk assessment|defense|hacking|security|passkey/.test(s)) return "security";
    if (/\bai\b|artificial intelligence|gemini/.test(s)) return "ai";
    if (/networking/.test(s)) return "networking";
    return "systems";
  }

  /* --------------------------------- state --------------------------------- */

  var snapshot = null;      /* the JSON as taken */
  var entries = [];         /* every published copy, newest first */
  var pieces = [];          /* copies folded together, newest first */
  var liveState = "checking", liveTime = "";
  var query = "", filterPlatform = "all", filterTopic = "all";

  function fold() {
    var byId = {};
    entries.forEach(function (a) { byId[a.id] = a; });
    var seen = {}, byOpening = {}, out = [];
    entries.forEach(function (a) {
      if (seen[a.id]) return;
      var opening = (a.excerpt || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").slice(0, 160);
      var copies = [a];
      (a.alsoPublishedOn || []).forEach(function (id) { if (byId[id] && !seen[id]) copies.push(byId[id]); });
      if (opening && byOpening[opening] && !seen[byOpening[opening].id]) copies.push(byOpening[opening]);
      /* Print the DEV copy when there's a choice — DEV reports its own
         reading time — but never lose a cover the other copy has. */
      copies.sort(function (x, y) {
        return (x.platform === "dev" ? 0 : 1) - (y.platform === "dev" ? 0 : 1);
      });
      var primary = Object.assign({}, copies[0]);
      if (!primary.coverImage) {
        var withCover = copies.filter(function (c) { return c.coverImage; })[0];
        if (withCover) primary.coverImage = withCover.coverImage;
      }
      primary.copies = copies;
      primary.topic = topicOf(primary);
      copies.forEach(function (c) { seen[c.id] = true; });
      if (opening) byOpening[opening] = a;
      out.push(primary);
    });
    /* The opening-words pair may have been met in the other order, so a
       second pass folds anything the first one couldn't see yet. */
    var final = [], openings = {};
    out.forEach(function (p) {
      var opening = (p.excerpt || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").slice(0, 160);
      if (opening && openings[opening]) {
        var host = openings[opening];
        host.copies = host.copies.concat(p.copies);
        if (!host.coverImage && p.coverImage) host.coverImage = p.coverImage;
        return;
      }
      if (opening) openings[opening] = p;
      final.push(p);
    });
    final.sort(function (a, b) { return b.datePublished.localeCompare(a.datePublished); });
    pieces = final;
  }

  /* ------------------------------ article bits ------------------------------ */

  function kicker(a, lead) {
    var k = el("p", "kicker");
    if (lead) { k.appendChild(el("span", null, t().leadStory)); k.appendChild(el("span", "kicker__sep", "·")); }
    else { k.appendChild(el("span", null, t().topics[a.topic].name)); k.appendChild(el("span", "kicker__sep", "·")); }
    k.appendChild(el("span", "kicker__platform", PLATFORM_SHORT[a.platform]));
    k.appendChild(el("span", "kicker__sep", "·"));
    var time = el("time", null, fmtDate(a.datePublished));
    time.dateTime = a.datePublished;
    k.appendChild(time);
    return k;
  }
  function headline(tag, a, highlight) {
    var h = el(tag, "headline");
    h.lang = "en";
    var link = extLink(a.url);
    if (highlight && query.trim()) appendHighlighted(link, a.title, query.trim());
    else link.textContent = a.title;
    link.appendChild(el("span", "go", "↗"));
    link.lastChild.setAttribute("aria-hidden", "true");
    h.appendChild(link);
    return h;
  }
  function appendHighlighted(parent, text, q) {
    var lower = text.toLowerCase(), needle = q.toLowerCase(), at = 0, i;
    while ((i = lower.indexOf(needle, at)) !== -1 && needle.length > 1) {
      parent.appendChild(document.createTextNode(text.slice(at, i)));
      parent.appendChild(el("mark", null, text.slice(i, i + needle.length)));
      at = i + needle.length;
    }
    parent.appendChild(document.createTextNode(text.slice(at)));
  }
  function byline(a, full) {
    var b = el("p", "byline");
    if (full) b.appendChild(el("span", "byline__who", t().by));
    if (a.readingMinutes) b.appendChild(el("span", null, t().minRead(a.readingMinutes)));
    if (!full) {
      var time = el("time", null, fmtDate(a.datePublished));
      time.dateTime = a.datePublished;
      b.appendChild(time);
    }
    (a.copies || []).filter(function (c) { return c.id !== a.id; }).forEach(function (c) {
      var link = extLink(c.url);
      link.textContent = t().alsoOn(PLATFORM_SHORT[c.platform]);
      b.appendChild(link);
    });
    return b;
  }
  /* Twenty recent pieces share one blank gradient template as their
     platform cover (checked by eye on 2026-12-18 — identical bytes, a
     name at the bottom and nothing else), and DEV's generated social
     cards are blue quote cards that repeat the headline. Printing either
     would make the edition look broken, so those pieces get specimen
     art set from their own subject instead. Real covers still print. */
  var BLANK_COVERS = new Set(["dev:how-to-use-ai-tools-for-it-learning-without-fooling-yourself-471h", "dev:git-and-github-basics-for-absolute-beginners-2chn", "dev:aws-free-tier-safety-learn-cloud-without-a-surprise-bill-3m8e", "dev:passwords-passkeys-and-mfa-a-practical-account-security-guide-1geb", "dev:dns-troubleshooting-a-step-by-step-guide-with-dig-and-nslookup-2a4o", "dev:ssh-hardening-basics-secure-your-linux-server-login-9lc", "dev:vlan-basics-explained-with-a-small-office-example-36b7", "dev:getting-started-with-wireshark-your-first-packet-capture-49ba", "dev:10-linux-networking-commands-every-it-learner-should-practise-210c", "dev:subnetting-without-the-panic-a-practical-guide-for-beginners-2375", "hashnode:network-monitoring-fundamentals-seeing-problems-before-users-do", "hashnode:https-and-tls-explained-how-secure-web-connections-work", "hashnode:the-3-2-1-backup-rule-simple-protection-against-data-loss", "hashnode:containers-vs-virtual-machines-a-clear-beginner-comparison", "hashnode:cloud-shared-responsibility-who-secures-what", "hashnode:building-a-small-soc-home-lab-for-cybersecurity-practice", "hashnode:zero-trust-explained-simply-never-trust-always-verify", "hashnode:routing-vs-switching-the-difference-every-network-beginner-should-know", "hashnode:ipv6-basics-for-network-learners-what-changes-and-what-stays-familiar", "hashnode:the-osi-model-in-real-troubleshooting-a-beginner-friendly-guide"]);

  function specimen(a) {
    var title = a.title.toLowerCase();
    var map = [
      [/dhcp|169\.254/, "169.254.x.x", "I asked for an address. Nobody answered."],
      [/netintel/, "NetIntel", "describe the network → get the architecture"],
      [/\bdns\b/, "dig +short", "\u201cIt\u2019s always DNS.\u201d"],
      [/vlan/, "VLAN 10/20/30", "one switch, several separate switches"],
      [/wireshark/, ".pcap", "the actual packets, not the theory"],
      [/subnet/, "/19", "8,190 usable hosts, no panic"],
      [/linux networking commands|linux networking/, "$ ip a", "commands worth practising"],
      [/network monitoring/, "● ● ● ○", "seeing it before the users do"],
      [/routing vs switching/, "L2 ⇄ L3", "frames here, packets onward"],
      [/ipv6/, "2001:db8::1", "longer addresses, familiar ideas"],
      [/osi model/, "L7 → L1", "troubleshoot the layer, not the panic"],
      [/password|passkey/, "••••••••", "plus a second factor, always"],
      [/ssh/, "ssh :22", "the front door, hardened"],
      [/tls|https/, "TLS 1.3", "the padlock, explained"],
      [/\bsoc\b/, "SOC", "a small lab that watches back"],
      [/zero trust/, "0 trust", "never trust, always verify"],
      [/social engineering|art of defense/, "⚠ ?", "the human layer"],
      [/ai tools for it learning/, "AI + ?", "learn with it, don\u2019t be fooled by it"],
      [/adobe ai/, "Ai", "beta testing, 2023"],
      [/^git |github basics/, "git commit", "for absolute beginners"],
      [/aws free tier/, "$0.00", "learn cloud, skip the surprise bill"],
      [/backup/, "3-2-1", "three copies, two media, one elsewhere"],
      [/containers/, "VM ⇄ ▣", "isolated, two different ways"],
      [/cisco learning credits/, "CLC", "training investment, maximised"],
      [/cloud shared/, "shared", "who secures what, exactly"]
    ];
    for (var i = 0; i < map.length; i++) if (map[i][0].test(title)) return map[i].slice(1);
    return [t().topics[a.topic].name, (a.tags || []).slice(0, 3).map(function (x) { return "#" + x; }).join(" ")];
  }

  function photo(a, caption) {
    if (a.id === KNOWN_LEAD) return traceArt(a);
    var src = a.coverImage && !BLANK_COVERS.has(a.id) ? a.coverImage : null;
    if (!src) return photoTerm(a, caption);
    var fig = el("figure", "photo");
    var img = el("img");
    img.src = src; img.alt = ""; img.loading = "lazy"; img.decoding = "async";
    img.referrerPolicy = "no-referrer";
    img.addEventListener("error", function () { fig.replaceWith(photoTerm(a, caption)); });
    fig.appendChild(img);
    if (caption) {
      var cap = el("figcaption");
      cap.appendChild(el("span", "term", "// "));
      cap.appendChild(document.createTextNode(t().photoCover(PLATFORMS[a.platform])));
      fig.appendChild(cap);
    }
    return fig;
  }
  function photoTerm(a, caption) {
    var fig = el("figure", "photo photo--term");
    var art = el("div", "term-art");
    art.setAttribute("aria-hidden", "true");
    var bar = el("span", "ta-bar");
    ["r", "y", "g"].forEach(function (c) { bar.appendChild(el("i", "terminal__dot terminal__dot--" + c)); });
    bar.appendChild(el("span", "ta-path", "~/writing/" + a.topic));
    art.appendChild(bar);
    var spec = specimen(a);
    art.appendChild(el("span", "ta-key", spec[0]));
    if (spec[1]) art.appendChild(el("span", "ta-note", spec[1]));
    var cmd = el("span", "ta-cmd");
    cmd.appendChild(el("b", null, "$ "));
    cmd.appendChild(document.createTextNode("cat " + (a.slug || a.id).slice(0, 46) + ((a.slug || "").length > 46 ? "…" : "")));
    art.appendChild(cmd);
    fig.appendChild(art);
    if (caption) {
      var cap = el("figcaption");
      cap.appendChild(el("span", "term", "// "));
      cap.appendChild(document.createTextNode(t().photoNone));
      fig.appendChild(cap);
    }
    return fig;
  }

  /* The lead story's picture: the trace it describes, as spans. No
     durations, because the article's screenshot isn't ours to invent —
     the steps and the result are the article's own. */
  function traceArt(a) {
    var fig = el("figure", "photo photo--trace");
    var win = el("div", "terminal trace-window");
    var bar = el("div", "terminal__bar");
    bar.setAttribute("aria-hidden", "true");
    ["r", "y", "g"].forEach(function (c) { bar.appendChild(el("span", "terminal__dot terminal__dot--" + c)); });
    bar.appendChild(el("span", "window-cmd", "nettrace — one run, every step a span"));
    bar.appendChild(el("span", "window-num", "10.50.0.0/16"));
    win.appendChild(bar);
    var body = el("div", "trace-body");
    body.setAttribute("role", "img");
    body.setAttribute("aria-label", t().traceCaption);
    var spans = [
      ["brief", "\u201cDesign a small office network with 4 VLANs\u201d", 4, 92, "root"],
      ["deterministic-planner-v1", "no LLM API cost, labelled honestly", 8, 62, ""],
      ["ipaddress.subnets()", "four /19s · 8,190 usable hosts each", 18, 46, ""],
      ["gateways + ranges", "10.50.0.0/19 → 10.50.96.0/19", 30, 38, ""],
      ["validate()", "{\u201cvalid\u201d: true, \u201coverlaps\u201d: false}", 66, 28, "ok"]
    ];
    spans.forEach(function (s) {
      var row = el("div", "span-row" + (s[4] ? " span-row--" + s[4] : ""));
      var label = el("span", "span-label");
      label.appendChild(el("b", null, s[0]));
      label.appendChild(el("small", null, s[1]));
      row.appendChild(label);
      var track = el("span", "span-track");
      var barEl = el("i", "span-bar");
      barEl.style.left = s[2] + "%";
      barEl.style.width = s[3] + "%";
      track.appendChild(barEl);
      row.appendChild(track);
      body.appendChild(row);
    });
    win.appendChild(body);
    fig.appendChild(win);
    var cap = el("figcaption");
    cap.appendChild(el("span", "term", "// "));
    cap.appendChild(document.createTextNode(t().traceCaption));
    fig.appendChild(cap);
    return fig;
  }

  function story(a, highlight) {
    var art = el("article", "story");
    art.appendChild(photo(a, false));
    art.appendChild(kicker(a));
    art.appendChild(headline("h3", a, highlight));
    if (a.excerpt) { var p = el("p", "story__excerpt", a.excerpt); p.lang = "en"; art.appendChild(p); }
    art.appendChild(byline(a, false));
    return art;
  }

  /* -------------------------------- rendering -------------------------------- */

  function renderMasthead() {
    var dev = entries.filter(function (a) { return a.platform === "dev"; }).length;
    var hash = entries.length - dev;
    $("folio-counts").textContent = t().folioCounts(pieces.length, dev, hash);
    var years = pieces.map(function (a) { return a.datePublished.slice(0, 4); });
    $("folio-years").textContent = Math.min.apply(null, years.map(Number)) + " — " + Math.max.apply(null, years.map(Number));
    var index = $("section-index");
    index.textContent = "";
    var items = [["front", t().frontPage, "A1"]];
    TOPIC_ORDER.forEach(function (key, i) { items.push([key, t().topics[key].name, "A" + (i + 2)]); });
    items.push(["grep", "$ grep", ""], ["archive", t().archiveTitle.split(",")[0], ""]);
    items.forEach(function (item) {
      var a = el("a"); a.href = "#" + item[0];
      if (item[2]) a.appendChild(el("span", "idx-num", item[2]));
      a.appendChild(document.createTextNode(item[1]));
      index.appendChild(a);
    });
    $("grep-num").textContent = pieces.length + " " + (lang === "si" ? "ලිපි" : "pieces");
  }

  function renderFront() {
    var lead = pieces[0];
    var box = $("lead");
    box.textContent = "";
    box.appendChild(kicker(lead, true));
    box.appendChild(headline("h3", lead));
    if (lead.id === KNOWN_LEAD) box.appendChild(el("p", "lead__deck", t().deck));
    box.appendChild(byline(lead, true));
    box.appendChild(photo(lead, true));

    var body = el("div", "lead__body");
    body.lang = "en";
    (lead.leadExcerpt && lead.leadExcerpt.length ? lead.leadExcerpt : [lead.excerpt]).forEach(function (p) {
      if (p) body.appendChild(el("p", null, p));
    });
    box.appendChild(body);

    if (lead.pullQuote) {
      var fig = el("figure", "pull-quote");
      var q = el("blockquote", null, "“" + lead.pullQuote + "”");
      q.lang = "en";
      fig.appendChild(q);
      fig.appendChild(el("figcaption", null, "— " + t().pullFrom));
      box.appendChild(fig);
    }
    var actions = el("div", "lead__continued");
    var btn = extLink(lead.url, "btn btn--solid");
    btn.textContent = t().readOn(PLATFORMS[lead.platform]) + " ↗";
    actions.appendChild(btn);
    if ((lead.tags || []).length) {
      var tags = el("span", "lead__tags");
      lead.tags.forEach(function (tag) { tags.appendChild(el("span", "chip", "#" + tag)); });
      actions.appendChild(tags);
    }
    box.appendChild(actions);

    var list = $("dispatches");
    list.textContent = "";
    pieces.slice(1, 6).forEach(function (a, i) {
      var li = el("li", "dispatch");
      li.appendChild(el("span", "dispatch__no", String(i + 2).padStart(2, "0")));
      var main = el("div");
      main.appendChild(kicker(a));
      main.appendChild(headline("h4", a));
      var meta = [];
      if (a.readingMinutes) meta.push(t().minRead(a.readingMinutes));
      if ((a.tags || []).length) meta.push(a.tags.slice(0, 3).map(function (x) { return "#" + x; }).join(" "));
      main.appendChild(el("p", "dispatch__meta", meta.join("  ·  ")));
      li.appendChild(main);
      list.appendChild(li);
    });

    var years = {};
    pieces.forEach(function (a) { years[a.datePublished.slice(0, 4)] = true; });
    var mins = pieces.reduce(function (s, a) { return s + (a.readingMinutes || 0); }, 0);
    var cross = pieces.filter(function (a) { return a.copies.length > 1; }).length;
    var numbers = $("numbers");
    numbers.textContent = "";
    numbers.appendChild(el("p", "numbers__title", t().numbersTitle));
    var dl = el("dl");
    [[pieces.length, t().numPieces], [entries.length, t().numEntries],
     [Object.keys(years).length, t().numYears], [mins, t().numMins]].forEach(function (pair) {
      var d = el("div", "num");
      d.appendChild(el("dd", null, String(pair[0])));
      d.appendChild(el("dt", null, pair[1]));
      dl.appendChild(d);
    });
    numbers.appendChild(dl);
    numbers.appendChild(el("p", "numbers__note", t().numbersNote(cross)));
  }

  function houseAd() {
    var wrap = el("div", "house-ad");
    wrap.appendChild(el("p", "ad-label", t().adLabel));
    var win = el("div", "terminal ad-window");
    var bar = el("div", "terminal__bar");
    bar.setAttribute("aria-hidden", "true");
    ["r", "y", "g"].forEach(function (c) { bar.appendChild(el("span", "terminal__dot terminal__dot--" + c)); });
    bar.appendChild(el("span", "window-cmd", "indrajith@lab: ~/lab/subnet"));
    bar.appendChild(el("span", "window-num", "10.50.0.0/16"));
    win.appendChild(bar);
    var grid = el("div", "ad-grid");
    var body = el("div", "ad-body");
    body.appendChild(el("p", "kicker", t().adKicker));
    var h = el("h3");
    h.appendChild(document.createTextNode(t().adTitleA));
    h.appendChild(el("span", "accent", t().adTitleB));
    body.appendChild(h);
    body.appendChild(el("p", null, t().adBody));
    var actions = el("div", "ad-actions");
    var b1 = el("a", "btn btn--solid", t().adBtn); b1.href = "../lab/";
    var b2 = el("a", "btn btn--outline", t().adBtn2); b2.href = "../lab/subnet/";
    actions.append(b1, b2);
    body.appendChild(actions);
    body.appendChild(el("p", "ad-fine", t().adFine));
    var screen = el("div", "ad-screen");
    screen.setAttribute("aria-hidden", "true");
    /* The lead story's own example, checked the way a reader would. */
    [["p", "$ "], ["c", "subnet"], ["", " 10.50.0.0/16 "], ["f", "--vlans 4"], ["", "\n"],
     ["dim", "  vlan 1   "], ["", "10.50.0.0/19     8,190 hosts\n"],
     ["dim", "  vlan 2   "], ["", "10.50.32.0/19    8,190 hosts\n"],
     ["dim", "  vlan 3   "], ["", "10.50.64.0/19    8,190 hosts\n"],
     ["dim", "  vlan 4   "], ["", "10.50.96.0/19    8,190 hosts\n"],
     ["p", "$ "], ["c", "validate"], ["", "\n  "],
     ["ok", "✓ valid"], ["", " · "], ["ok", "no overlaps"], ["", "\n"],
     ["p", "$ "], ["dim", "# your turn ▋"]
    ].forEach(function (part) {
      part[1].split("\n").forEach(function (line, i) {
        if (i) screen.appendChild(el("br"));
        if (line) screen.appendChild(el("span", part[0] || null, line));
      });
    });
    grid.append(body, screen);
    win.appendChild(grid);
    wrap.appendChild(win);
    return wrap;
  }

  function renderSections() {
    var host = $("sections");
    host.textContent = "";
    TOPIC_ORDER.forEach(function (key, i) {
      var items = pieces.slice(1).filter(function (a) { return a.topic === key; });
      if (!items.length) return;
      var sec = el("section", "topic");
      sec.id = key;
      sec.setAttribute("aria-labelledby", key + "-h");
      var head = el("div", "section-head topic-head");
      var eyebrow = el("p", "eyebrow term-heading");
      eyebrow.setAttribute("aria-hidden", "true");
      eyebrow.appendChild(el("span", "eyebrow__dot"));
      eyebrow.appendChild(el("span", "term-prompt", "$"));
      eyebrow.appendChild(document.createTextNode(" "));
      var cmd = t().topics[key].cmd.split(" ");
      eyebrow.appendChild(el("span", "term-cmd", cmd[0]));
      eyebrow.appendChild(document.createTextNode(" "));
      eyebrow.appendChild(el("span", "term-path", cmd.slice(1).join(" ")));
      eyebrow.appendChild(document.createTextNode(" "));
      eyebrow.appendChild(el("span", "term-caret", "▋"));
      head.appendChild(eyebrow);
      var row = el("div", "topic-head__row");
      var h = el("h2", "section__title", t().topics[key].name);
      h.id = key + "-h";
      row.appendChild(h);
      var count = el("p", "topic-count");
      count.appendChild(el("b", null, String(items.length)));
      count.appendChild(el("span", null, lang === "si" ? "ලිපි" : "pieces"));
      row.appendChild(count);
      head.appendChild(row);
      head.appendChild(el("p", "section__lede", t().topics[key].lede));
      sec.appendChild(head);

      var featured = items[0];
      var feat = el("article", "featured" + (i % 2 ? " featured--flip" : ""));
      feat.appendChild(photo(featured, true));
      var text = el("div");
      text.appendChild(kicker(featured));
      text.appendChild(headline("h3", featured));
      if (featured.excerpt) { var p = el("p", "featured__excerpt", featured.excerpt); p.lang = "en"; text.appendChild(p); }
      text.appendChild(byline(featured, false));
      feat.appendChild(text);
      sec.appendChild(feat);

      if (items.length > 1) {
        var cols = el("div", "columns");
        items.slice(1).forEach(function (a) { cols.appendChild(story(a)); });
        sec.appendChild(cols);
      }
      host.appendChild(sec);
      if (key === "networking") host.appendChild(houseAd());
    });
  }

  function renderArchive() {
    var host = $("archive-years");
    host.textContent = "";
    var years = {};
    pieces.forEach(function (a) { (years[a.datePublished.slice(0, 4)] = years[a.datePublished.slice(0, 4)] || []).push(a); });
    Object.keys(years).sort().reverse().forEach(function (year, i) {
      var items = years[year];
      var dev = items.reduce(function (s, a) { return s + a.copies.filter(function (c) { return c.platform === "dev"; }).length; }, 0);
      var hash = items.reduce(function (s, a) { return s + a.copies.filter(function (c) { return c.platform === "hashnode"; }).length; }, 0);
      var details = el("details", "year");
      if (i === 0) details.open = true;
      var summary = el("summary");
      summary.appendChild(el("span", "year__y", year));
      summary.appendChild(el("span", "year__meta", t().yearMeta(items.length, dev, hash)));
      var toggle = el("span", "year__toggle", "+");
      toggle.setAttribute("aria-hidden", "true");
      summary.appendChild(toggle);
      details.appendChild(summary);
      var list = el("ol", "year__list");
      items.forEach(function (a) {
        var li = el("li");
        var time = el("time", "year__date", fmtDate(a.datePublished, "short"));
        time.dateTime = a.datePublished;
        li.appendChild(time);
        li.appendChild(el("span", "year__platform", PLATFORM_SHORT[a.platform]));
        var title = el("span", "year__title");
        title.lang = "en";
        var link = extLink(a.url);
        link.textContent = a.title;
        title.appendChild(link);
        li.appendChild(title);
        var side = el("span", "year__also");
        var other = a.copies.filter(function (c) { return c.id !== a.id; })[0];
        if (other) {
          var l = extLink(other.url);
          l.textContent = t().alsoOn(PLATFORM_SHORT[other.platform]);
          side.appendChild(l);
        } else if (a.readingMinutes) {
          side.className = "year__mins";
          side.textContent = t().minRead(a.readingMinutes);
        }
        li.appendChild(side);
        list.appendChild(li);
      });
      details.appendChild(list);
      host.appendChild(details);
    });
  }

  function renderColophon() {
    var host = $("colophon-body");
    host.textContent = "";
    var taken = fmtDate(snapshot.generatedAt, "long");
    t().colo.forEach(function (col, i) {
      var div = el("div");
      div.appendChild(el("h3", null, col.h));
      if (i === 1) {
        var p = el("p");
        var dot = el("span", "live-dot" + (liveState === "ok" || liveState === "new" ? " is-live" : ""));
        dot.setAttribute("aria-hidden", "true");
        p.appendChild(dot);
        p.appendChild(document.createTextNode(
          liveState === "checking" ? t().liveChecking
          : liveState === "new" ? t().liveNew(liveTime)
          : liveState === "ok" ? t().liveOk(liveTime) : t().liveFail));
        div.appendChild(p);
        var mono = el("p", "mono", "$ snapshot --taken " + snapshot.generatedAt.slice(0, 10));
        div.appendChild(mono);
      } else {
        col.p(taken).forEach(function (text) {
          var p = el("p");
          /* Only our own strings pass through here, and only <b> is honoured. */
          text.split(/<\/?b>/).forEach(function (part, j) {
            p.appendChild(j % 2 ? el("b", null, part) : document.createTextNode(part));
          });
          div.appendChild(p);
        });
      }
      host.appendChild(div);
    });
  }

  /* ---------------------------------- grep ---------------------------------- */

  function renderFilters() {
    var platforms = [["all", t().all], ["dev", "DEV"], ["hashnode", "Hashnode"]];
    var topics = [["all", t().all]].concat(TOPIC_ORDER.map(function (k) { return [k, t().topics[k].name]; }));
    [["filter-platform", platforms, function () { return filterPlatform; }, function (v) { filterPlatform = v; }],
     ["filter-topic", topics, function () { return filterTopic; }, function (v) { filterTopic = v; }]
    ].forEach(function (group) {
      var host = $(group[0]);
      host.textContent = "";
      group[1].forEach(function (item) {
        var b = el("button", "filter-chip", item[1]);
        b.type = "button";
        b.setAttribute("aria-pressed", String(group[2]() === item[0]));
        b.addEventListener("click", function () {
          group[3](group[2]() === item[0] && item[0] !== "all" ? "all" : item[0]);
          renderFilters(); renderResults();
        });
        host.appendChild(b);
      });
    });
  }

  function matches(a) {
    if (filterPlatform !== "all" && !a.copies.some(function (c) { return c.platform === filterPlatform; })) return false;
    if (filterTopic !== "all" && a.topic !== filterTopic) return false;
    var q = query.trim().toLowerCase();
    if (!q) return true;
    var hay = (a.title + " " + (a.excerpt || "") + " " + (a.tags || []).join(" ") + " " +
      a.copies.map(function (c) { return c.title; }).join(" ")).toLowerCase();
    return q.split(/\s+/).every(function (word) { return hay.indexOf(word) !== -1; });
  }

  function renderResults() {
    var active = query.trim() || filterPlatform !== "all" || filterTopic !== "all";
    var host = $("grep-results"), status = $("grep-status");
    status.textContent = "";
    if (!active) {
      host.hidden = true; host.textContent = "";
      status.appendChild(el("span", "term", "// "));
      status.appendChild(document.createTextNode(t().grepIdle(pieces.length)));
      return;
    }
    var found = pieces.filter(matches);
    status.appendChild(el("span", "term", "→ "));
    status.appendChild(document.createTextNode(t().grepFound(found.length, query.trim()) + "  "));
    var clear = el("button", null, t().clear);
    clear.type = "button";
    clear.addEventListener("click", function () {
      query = ""; filterPlatform = "all"; filterTopic = "all";
      $("grep-input").value = "";
      renderFilters(); renderResults(); $("grep-input").focus();
    });
    status.appendChild(clear);
    host.textContent = "";
    host.hidden = false;
    if (!found.length) {
      var empty = el("div", "grep-empty");
      empty.appendChild(el("span", "term", t().grepNone));
      empty.appendChild(document.createTextNode(t().grepNoneBody));
      host.appendChild(empty);
      return;
    }
    var cols = el("div", "columns");
    found.forEach(function (a) { cols.appendChild(story(a, true)); });
    host.appendChild(cols);
  }

  /* ------------------------------- clock & reveal ------------------------------- */

  function tickClock() {
    var now = new Date();
    try {
      $("folio-date").textContent = new Intl.DateTimeFormat(lang === "si" ? "si-LK" : "en-GB",
        { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Colombo" }).format(now);
      $("folio-clock").textContent = new Intl.DateTimeFormat("en-GB",
        { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Colombo" }).format(now);
    } catch (e) {}
  }

  var observer = null;
  function reveal() {
    if (reducedMotion() || !("IntersectionObserver" in window)) return;
    if (!observer) {
      observer = new IntersectionObserver(function (rows) {
        rows.forEach(function (row) {
          if (row.isIntersecting) { row.target.classList.add("is-in"); observer.unobserve(row.target); }
        });
      }, { rootMargin: "0px 0px -6% 0px" });
    }
    document.querySelectorAll(".topic, .house-ad, .archive, .colophon, .grep-section").forEach(function (n) {
      if (!n.classList.contains("w-reveal")) { n.classList.add("w-reveal"); observer.observe(n); }
    });
  }

  function renderAll() {
    renderMasthead(); renderFront(); renderFilters(); renderResults();
    renderSections(); renderArchive(); renderColophon(); reveal();
  }

  /* ------------------------------ live DEV check ------------------------------ */

  function checkDev() {
    var controller = "AbortController" in window ? new AbortController() : null;
    var timer = controller && setTimeout(function () { controller.abort(); }, 8000);
    fetch("https://dev.to/api/articles?username=indrajithbandara&per_page=100",
      controller ? { signal: controller.signal } : {})
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (list) {
        clearTimeout(timer);
        var known = {};
        entries.forEach(function (a) { known[a.id] = a; });
        var changed = false;
        list.forEach(function (d) {
          if (!d.slug || !d.title || !d.url) return;
          var id = "dev:" + d.slug;
          var old = known[id];
          if (!old) {
            entries.push({
              id: id, platform: "dev", slug: d.slug, title: d.title, url: d.url,
              datePublished: d.published_at || d.created_at, language: "en",
              excerpt: d.description || "", readingMinutes: d.reading_time_minutes || null,
              tags: d.tag_list || [], coverImage: d.cover_image || null,
              socialImage: d.social_image || null, reactions: d.positive_reactions_count || 0,
              comments: d.comments_count || 0, alsoPublishedOn: [], pullQuote: null, leadExcerpt: null
            });
            changed = true;
          } else if (old.title !== d.title || old.url !== d.url ||
                     (old.coverImage || null) !== (d.cover_image || null) ||
                     JSON.stringify(old.tags || []) !== JSON.stringify(d.tag_list || [])) {
            old.title = d.title; old.url = d.url;
            old.coverImage = d.cover_image || null; old.tags = d.tag_list || [];
            if (d.reading_time_minutes) old.readingMinutes = d.reading_time_minutes;
            changed = true;
          }
        });
        liveTime = new Intl.DateTimeFormat("en-GB",
          { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Colombo" }).format(new Date());
        liveState = changed ? "new" : "ok";
        if (changed) {
          entries.sort(function (a, b) { return b.datePublished.localeCompare(a.datePublished); });
          fold(); renderAll();
        } else {
          renderColophon();
        }
      })
      .catch(function () { clearTimeout(timer); liveState = "fail"; renderColophon(); });
  }

  /* --------------------------------- language --------------------------------- */

  function applyLanguage() {
    document.documentElement.lang = lang;
    document.title = t().title;
    document.querySelectorAll("[data-i18n]").forEach(function (n) {
      var v = t()[n.dataset.i18n];
      if (typeof v === "string") n.textContent = v;
    });
    document.querySelectorAll("[data-writing-lang]").forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.dataset.writingLang === lang));
    });
    tickClock();
    if (snapshot) renderAll();
  }
  document.querySelectorAll("[data-writing-lang]").forEach(function (b) {
    b.addEventListener("click", function () {
      if (b.dataset.writingLang === lang) return;
      lang = b.dataset.writingLang;
      try { localStorage.setItem("ib-writing-lang", lang); } catch (e) {}
      applyLanguage();
    });
  });
  var wThemeBtn = $("theme-toggle");
  if (wThemeBtn) wThemeBtn.addEventListener("click", function () {
    var P = window.PortfolioPreferences;
    if (P) P.setTheme(P.effectiveTheme === "dark" ? "light" : "dark");
  });

  var input = $("grep-input");
  input.addEventListener("input", function () { query = input.value; if (snapshot) renderResults(); });
  input.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && input.value) { input.value = ""; query = ""; renderResults(); }
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
    var a = document.activeElement;
    if (a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)) return;
    e.preventDefault();
    $("grep").scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" });
    input.focus({ preventScroll: true });
  });

  /* ----------------------------------- boot ----------------------------------- */

  applyLanguage();
  setInterval(tickClock, 30000);
  fetch("./articles.json")
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (data) {
      snapshot = data;
      entries = data.articles.filter(function (a) { return a.platform === "dev" || a.platform === "hashnode"; });
      fold();
      renderAll();
      checkDev();
    })
    .catch(function () {
      var note = $("edition-error");
      note.hidden = false;
      note.textContent = t().error;
    });
})();
