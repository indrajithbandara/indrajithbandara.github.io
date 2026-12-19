/* courses-core.js — pure logic for the Learning Navigator: searching,
   filtering and the Course Finder rules. No DOM, no network, no AI API.
   The same file runs in the browser and under `node --test`, the way
   assets/js/lab-core.js already works for the Lab, so the finder a student
   sees can't quietly disagree with the finder the tests check.

   The finder is deliberately boring, and that's the point. It picks a
   verified pathway, chooses one side of each route choice the data records,
   inserts every confirmed official prerequisite, and explains each decision
   in plain words. It never invents a course, a fee, an hour count or a job,
   and it never promises employment or a certification. */
(function (global) {
  'use strict';

  const FREE = ['free', 'free-option-available'];
  const isFree = c => FREE.includes(c.costStatus);
  const available = c => c.availability.generallyAvailable;

  /* Focus choices per pathway. These name routes and stages that already
     exist in pathways.json; they add no course facts of their own. */
  const FOCUS = {
    cybersecurity: [['defence', 'Defence / security operations', 'ආරක්ෂාව / security operations'], ['offence', 'Ethical hacking', 'Ethical hacking'], ['splunk', 'Splunk analyst path', 'Splunk analyst මාර්ගය'], ['network', 'Securing networks', 'ජාල සුරක්ෂිත කිරීම']],
    programming: [['python', 'Python', 'Python'], ['web', 'Web (HTML, CSS, JavaScript)', 'Web (HTML, CSS, JavaScript)'], ['c', 'C', 'C'], ['cpp', 'C++', 'C++']],
    'it-infrastructure-linux': [['both', 'IT support, then Linux', 'IT support, ඉන්පසු Linux'], ['support', 'IT support only', 'IT support පමණි'], ['linux', 'Linux focus', 'Linux කෙරෙහි අවධානය']],
    'ai-data': [['data', 'Data skills', 'දත්ත කුසලතා'], ['literacy', 'Use AI tools well', 'AI මෙවලම් හොඳින් භාවිතා කිරීම'], ['aitech', 'AITECH, for technical professionals', 'AITECH, තාක්ෂණික වෘත්තිකයින් සඳහා']],
    'iot-digital-transformation': [['both', 'Both sectors', 'අංශ දෙකම'], ['energy', 'Energy', 'බලශක්තිය'], ['manufacturing', 'Manufacturing', 'නිෂ්පාදනය']],
    'professional-skills': [['all', 'The whole pathway', 'සම්පූර්ණ pathway එක'], ['digital', 'Digital literacy', 'ඩිජිටල් සාක්ෂරතාව'], ['english', 'English for IT', 'English for IT'], ['venture', 'Your own venture', 'ඔබේම ව්‍යාපාරය']],
  };

  function searchText(db, c) {
    const parts = [c.officialTitle, c.description.en, c.description.si, c.skills.join(' '), c.provider];
    for (const id of c.categories) { const x = db.catById.get(id); if (x) parts.push(x.name.en, x.name.si, id); }
    for (const id of c.careerIds) { const x = db.careerById.get(id); if (x) parts.push(x.name.en, x.name.si); }
    for (const a of c.certificationAlignments) { const x = db.certById.get(a.certificationId); if (x) parts.push(x.name, x.examCode || ''); }
    return parts.join(' ').toLowerCase();
  }

  function filterCourses(db, f = {}) {
    const q = (f.q || '').trim().toLowerCase();
    const words = q ? q.split(/\s+/) : [];
    let out = db.courses.filter(c => {
      if (!f.includeBeta && !available(c)) return false;
      if (f.category && !c.categories.includes(f.category)) return false;
      if (f.cost && c.costStatus !== f.cost) return false;
      if (f.level && (f.level === 'unknown' ? c.level != null : c.level !== f.level)) return false;
      if (f.mode && !c.deliveryModes.includes(f.mode)) return false;
      if (f.badge === 'yes' && c.digitalBadgeAvailable !== true) return false;
      if (f.badge === 'unknown' && c.digitalBadgeAvailable != null) return false;
      if (f.duration) {
        const h = c.durationHours;
        if (f.duration === 'unknown' ? h != null : h == null) return false;
        if (f.duration === 'short' && h > 10) return false;
        if (f.duration === 'medium' && (h <= 10 || h > 40)) return false;
        if (f.duration === 'long' && h <= 40) return false;
      }
      if (words.length) { const s = searchText(db, c); if (!words.every(w => s.includes(w))) return false; }
      return true;
    });
    const levelRank = { beginner: 0, intermediate: 1, advanced: 2, professional: 3 };
    const byTitle = (a, b) => a.officialTitle.localeCompare(b.officialTitle, 'en');
    const hours = (a, b, dir) => {
      if (a.durationHours == null && b.durationHours == null) return byTitle(a, b);
      if (a.durationHours == null) return 1;           // unknown always last, never zero
      if (b.durationHours == null) return -1;
      return (a.durationHours - b.durationHours) * dir || byTitle(a, b);
    };
    if (f.sort === 'hours-asc') out = out.slice().sort((a, b) => hours(a, b, 1));
    else if (f.sort === 'hours-desc') out = out.slice().sort((a, b) => hours(a, b, -1));
    else if (f.sort === 'level') out = out.slice().sort((a, b) => ((levelRank[a.level] ?? 9) - (levelRank[b.level] ?? 9)) || byTitle(a, b));
    else out = out.slice().sort(byTitle);
    return out;
  }

  /* ---------- the finder ---------- */
  const R = (en, si) => ({ en, si });

  function pathwayFor(db, input, reasons) {
    if (input.certId && !['none', 'any'].includes(input.certId)) {
      const cert = db.certById.get(input.certId);
      const hit = db.pathways.find(p => p.nodes.some(n => n.kind === 'certification' && n.refId === input.certId))
        || db.pathways.slice().sort((a, b) =>
          b.nodes.filter(n => cert?.preparingCourseIds.includes(n.refId)).length -
          a.nodes.filter(n => cert?.preparingCourseIds.includes(n.refId)).length)[0];
      if (hit) { reasons.push(R(`You named ${cert.name}, so the route comes from the pathway that actually contains its preparing courses.`, `ඔබ ${cert.name} නම් කළ බැවින්, මාර්ගය ගත්තේ එයට සූදානම් කරන පාඨමාලා ඇත්තටම ඇති pathway එකෙනි.`)); return hit; }
    }
    if (input.careerId) {
      const career = db.careerById.get(input.careerId);
      const hit = db.pathways.find(p => p.careerDestinations.some(d => d.careerId === input.careerId))
        || db.pathways.slice().sort((a, b) =>
          b.nodes.filter(n => career?.courseIds.includes(n.refId)).length -
          a.nodes.filter(n => career?.courseIds.includes(n.refId)).length)[0];
      if (hit) { reasons.push(R(`The pathway follows the career direction you chose, and it stops where that direction's verified courses stop.`, `Pathway එක ඔබ තෝරාගත් වෘත්තීය දිශාව අනුගමනය කරන අතර, එම දිශාවේ තහවුරු කළ පාඨමාලා නතර වන තැනින් එය ද නතර වේ.`)); return hit; }
    }
    return db.pathways.find(p => p.id === input.pathwayId) || db.pathways[0];
  }

  function chooseNodes(db, pathway, input, reasons) {
    const nodes = pathway.nodes.filter(n => n.kind === 'course' && db.courseById.get(n.refId) && available(db.courseById.get(n.refId)));
    const focus = input.focus || (FOCUS[pathway.id]?.[0]?.[0] ?? '');
    const instructor = input.mode === 'instructor-led';
    const singleOrSplit = instructor ? 'single-course' : 'split-path';
    const choiceReason = () => reasons.push(instructor
      ? R('You prefer instructor-led study, so the finder chose the single guided course instead of the split self-paced path. The data records them as the same ground covered two ways — doing both mostly means studying twice.', 'ඔබ ගුරුවරයෙකු මෙහෙයවන අධ්‍යයනයට කැමති බැවින්, බෙදූ self-paced මාර්ගය වෙනුවට තනි මග පෙන්වන පාඨමාලාව තෝරා ඇත. දත්ත වලට අනුව ඒවා එකම අන්තර්ගතය ආකාර දෙකකින් ආවරණය කිරීමකි. දෙකම කිරීමෙන් බොහෝ දුරට සිදු වන්නේ දෙවරක් හැදෑරීමයි.')
      : R('The finder chose the split self-paced path over the single fuller course, because the data records them as the same ground covered two ways and the split path is the free, start-today side. Doing both mostly means studying twice.', 'තනි සම්පූර්ණ පාඨමාලාව වෙනුවට බෙදූ self-paced මාර්ගය තෝරා ඇත. දත්ත වලට අනුව ඒවා එකම අන්තර්ගතය ආකාර දෙකකින් ආවරණය කරන අතර, බෙදූ මාර්ගය නොමිලේ අදම ආරම්භ කළ හැකි පැත්තයි. දෙකම කිරීමෙන් බොහෝ දුරට සිදු වන්නේ දෙවරක් හැදෑරීමයි.'));
    let keep;
    switch (pathway.id) {
      case 'networking': choiceReason(); keep = n => ['core', singleOrSplit].includes(n.route); break;
      case 'cybersecurity': {
        choiceReason();
        const special = { defence: ['defence'], offence: ['offence'], splunk: ['splunk'], network: ['network'] }[focus] || ['defence'];
        reasons.push(R('After technician level the pathway branches, and the branches are genuinely different jobs. The finder kept only the branch you pointed at; the others stay listed as optional rather than padding your route.', 'තාක්ෂණ ශිල්පී මට්ටමෙන් පසු pathway එක අතු වලට බෙදෙන අතර, එම අතු ඇත්තටම වෙනස් රැකියාය. ඔබ යොමු කළ අත්ත පමණක් තබා ඇත. අනෙක් ඒවා ඔබේ මාර්ගය දිගු නොකර විකල්ප ලෙස ලැයිස්තුගත කර ඇත.'));
        keep = n => ['core', singleOrSplit, ...special].includes(n.route); break;
      }
      case 'programming':
        reasons.push(R('One language first. These routes teach the same core ideas in different languages, and a second language later is much easier than two at once.', 'පළමුව එක් භාෂාවක්. මෙම මාර්ග එකම මූලික අදහස් වෙනස් භාෂා වලින් උගන්වන අතර, පසුව දෙවැනි භාෂාවක් ඉගෙන ගැනීම දෙකක් එකවර ඉගෙන ගැනීමට වඩා බෙහෙවින් පහසුය.'));
        keep = n => n.route === focus; break;
      case 'it-infrastructure-linux': {
        const paidLinux = input.certId === 'lpi-lpic-1' || (focus === 'linux' && input.budget === 'any' && input.level !== 'new');
        if (focus !== 'linux') choiceReason();
        reasons.push(paidLinux
          ? R('The Linux side uses the paid Linux 1 and 2, because that is the pair aligned to LPIC-1. Linux Essentials repeats their foundations, so it is not stacked underneath them.', 'Linux පැත්තට ගෙවීම් ඇති Linux 1 සහ 2 භාවිතා කර ඇත. LPIC-1 සඳහා අනුකූල වන්නේ එම යුගලය බැවිනි. Linux Essentials ඒවායේ පදනම් නැවත කියන බැවින් එය ඒ යටින් ගොඩගසා නැත.')
          : R('The Linux side stays on the free route. Linux 1 and 2 are paid and repeat these foundations, so they appear only when LPIC-1 is the stated goal.', 'Linux පැත්ත නොමිලේ මාර්ගයේම තබා ඇත. Linux 1 සහ 2 ගෙවීම් ඇති අතර මෙම පදනම් නැවත කියයි. එබැවින් ඒවා පෙන්වන්නේ LPIC-1 ඉලක්කය ලෙස සඳහන් කළ විට පමණි.'));
        const linux = paidLinux ? 'faster-paid' : 'gentler-free';
        keep = n => focus === 'support' ? (n.stage !== 'linux' && ['core', singleOrSplit].includes(n.route))
          : focus === 'linux' ? (n.stage === 'foundations' || n.route === linux)
          : ['core', singleOrSplit, linux].includes(n.route);
        break;
      }
      case 'ai-data':
        if (focus === 'literacy') keep = n => n.route === 'cisco-apply-ai';
        else if (focus === 'aitech') keep = n => n.route === 'aitech';
        else keep = n => n.stage === 'data' && n.route === 'core';
        reasons.push(R('AI literacy, data skills and AITECH are three different things, and the finder did not blend them into one impressive-looking route. Literacy alone will not make anyone a data scientist.', 'AI සාක්ෂරතාව, දත්ත කුසලතා සහ AITECH යනු වෙනස් දේවල් තුනකි. ඒවා එක ආකර්ෂණීය මාර්ගයකට මිශ්‍ර කර නැත. සාක්ෂරතාව පමණකින් කිසිවෙකු දත්ත විද්‍යාඥයෙකු නොවේ.'));
        break;
      case 'automation-programmability':
        reasons.push(R('DevNet Associate is the only dedicated course here. The Python, networking and Linux foundations before it are borrowed from other pathways, and the route says so instead of pretending this is a deep track.', 'මෙහි ඇති එකම කැපවූ පාඨමාලාව DevNet Associate ය. ඊට පෙර ඇති Python, ජාලකරණ සහ Linux පදනම් වෙනත් pathways වලින් ණයට ගත් ඒවාය. මෙය ගැඹුරු මාර්ගයක් ලෙස පෙන්වනවාට වඩා, මාර්ගය ඒ බව කෙළින්ම කියයි.'));
        keep = n => n.stage === 'borrowed' || n.route === 'core'; break;
      case 'data-center-cloud':
        reasons.push(R('There is no generally available data centre or cloud course in this catalogue. What follows is honest preparation you can do now — it is not a cloud track, and anyone promising one today is inventing it.', 'මෙම catalog එකේ පොදුවේ ලබා ගත හැකි data centre හෝ cloud පාඨමාලාවක් නැත. පහත ඇත්තේ ඔබට දැන් කළ හැකි අවංක සූදානමකි. එය cloud මාර්ගයක් නොවන අතර, අද එවැන්නක් පොරොන්දු වන ඕනෑම අයෙකු එය හදාගත් කතාවක් කියයි.'));
        keep = n => n.stage === 'preparation'; break;
      case 'iot-digital-transformation':
        keep = n => n.route === 'core' || (focus === 'both' ? ['energy', 'manufacturing'].includes(n.route) : n.route === focus);
        break;
      case 'professional-skills':
        keep = n => n.route === 'core' && (focus === 'all' || n.stage === focus || (focus === 'venture' && n.stage === 'workplace'));
        break;
      case 'sustainability':
        reasons.push(R('One three-hour course does not make a pathway, and this route claims no career destination. The supporting data course is optional, beside it rather than after it.', 'පැය තුනක එක පාඨමාලාවකින් pathway එකක් හැදෙන්නේ නැත. මෙම මාර්ගය වෘත්තීය ගමනාන්තයක් ද ප්‍රකාශ නොකරයි. සහායක දත්ත පාඨමාලාව විකල්පයකි.'));
        keep = n => n.route === 'core'; break;
      default: keep = n => n.route === 'core';
    }
    return { chosen: nodes.filter(keep), rest: nodes.filter(n => !keep(n)), focus };
  }

  function recommend(db, input = {}) {
    const reasons = [];
    const pathway = pathwayFor(db, input, reasons);
    reasons.push(R('The route follows the verified pathway in stage order, with beta listings left out entirely. It is a sequence, not a ranking of courses by popularity.', 'මාර්ගය beta ලැයිස්තුගත කිරීම් සම්පූර්ණයෙන්ම ඉවත් කර, තහවුරු කළ pathway එක අදියර පිළිවෙලින් අනුගමනය කරයි. එය අනුපිළිවෙලකි, ජනප්‍රියත්වය අනුව පාඨමාලා ශ්‍රේණිගත කිරීමක් නොවේ.'));
    const { chosen, rest, focus } = chooseNodes(db, pathway, input, reasons);
    const orderOf = id => pathway.nodes.find(n => n.refId === id)?.order ?? 999;
    let ids = chosen.map(n => n.refId);
    const overlapOf = id => db.courseById.get(id)?.contentOverlap?.groupId;

    /* A named certification or career can pull in a course the default route
       left out (IT Essentials for A+, the Splunk set for a SOC direction),
       but never the other side of an overlap the route already covers. */
    const pullIn = (wanted, why) => {
      for (const id of wanted) {
        const c = db.courseById.get(id);
        if (!c || !available(c) || ids.includes(id)) continue;
        if (overlapOf(id) && ids.some(x => overlapOf(x) === overlapOf(id))) continue;
        if (!pathway.nodes.some(n => n.refId === id) && why === 'career') continue;
        ids.push(id);
      }
      ids.sort((a, b) => orderOf(a) - orderOf(b));
    };
    const cert = input.certId && !['none', 'any'].includes(input.certId) ? db.certById.get(input.certId) : null;
    const career = input.careerId ? db.careerById.get(input.careerId) : null;
    if (cert) pullIn(cert.preparingCourseIds, 'cert');
    if (career) pullIn(career.courseIds, 'career');

    /* Stop where the goal stops, so a help-desk route doesn't end at CCNP. */
    const targetIds = cert ? cert.preparingCourseIds : career ? career.courseIds : null;
    if (targetIds) {
      const inPath = targetIds.filter(id => pathway.nodes.some(n => n.refId === id) && available(db.courseById.get(id) || { availability: {} }));
      if (inPath.length) {
        const max = Math.max(...inPath.map(orderOf));
        ids = ids.filter(id => orderOf(id) <= max || targetIds.includes(id));
      }
    }

    /* Confirmed official prerequisites go in, recursively, whatever the
       budget says. A free route that hides a mandatory step is a lie. */
    const officialNotes = [];
    const insertPrereqs = () => {
      let changed = true;
      while (changed) {
        changed = false;
        for (const id of [...ids]) {
          for (const r of db.courseById.get(id).relationships.filter(x => x.type === 'official-prerequisite')) {
            if (r.courseId && !ids.includes(r.courseId) && db.courseById.get(r.courseId)) {
              ids.splice(ids.indexOf(id), 0, r.courseId); changed = true;
            }
          }
        }
      }
    };
    insertPrereqs();
    for (const id of ids) for (const r of db.courseById.get(id).relationships.filter(x => x.type === 'official-prerequisite'))
      officialNotes.push({ courseId: id, prerequisiteId: r.courseId, note: r.note });
    if (officialNotes.length) reasons.push(R('Cisco states an official prerequisite inside this route, so the finder kept it in place even where your experience might have skipped earlier material. Where equivalent knowledge counts, the note on the course says so.', 'මෙම මාර්ගය ඇතුළත නිල පූර්ව අවශ්‍යතාවක් Cisco සඳහන් කරන බැවින්, ඔබේ අත්දැකීම් නිසා මුල් කොටස් මඟ හැරිය හැකි වුවත් එය එතැනම තබා ඇත. සමාන දැනුම පිළිගැනෙන තැන, පාඨමාලාවේ සටහන ඒ බව කියයි.'));

    /* Starting point. Experience can move you past beginner material, but
       never past a course a later step officially requires. */
    let start = 0;
    const seasoned = ['intermediate', 'experienced'].includes(input.level) && input.experience && input.experience !== 'none';
    if (seasoned) {
      const required = new Set(officialNotes.map(x => x.prerequisiteId).filter(Boolean));
      while (start < ids.length - 1) {
        const c = db.courseById.get(ids[start]);
        if (c.level !== 'beginner' || required.has(c.id)) break;
        if (input.level === 'intermediate' && start >= 2) break;
        start++;
      }
      if (start) reasons.push(R(`You said you already have ${input.level} knowledge with experience, so the starting point moves past ${start} beginner course${start > 1 ? 's' : ''}. They stay listed above the start, because “I probably know this” is worth checking before it costs you a month.`, `ඔබට දැනටමත් දැනුම සහ අත්දැකීම් ඇති බව ඔබ කී බැවින්, ආරම්භක ස්ථානය ආරම්භක පාඨමාලා ${start}ක් පසු කර ඇත. ඒවා ආරම්භයට ඉහළින් තවමත් ලැයිස්තුගත කර ඇත. “මම මෙය දන්නවා ඇති” යන්න මාසයක් වැය වීමට පෙර පරීක්ෂා කිරීම වටී.`));
    } else if (input.level === 'some') {
      reasons.push(R('Some knowledge is a good place to be, and the route still starts at the beginning. The first courses are short, and they are where the gaps usually hide.', 'යම් දැනුමක් තිබීම හොඳ තැනකි. එහෙත් මාර්ගය තවමත් මුලින්ම ආරම්භ වේ. පළමු පාඨමාලා කෙටි වන අතර, හිඩැස් සාමාන්‍යයෙන් සැඟවී ඇත්තේ එහිය.'));
    }

    const route = ids.slice(start).map(id => db.courseById.get(id));
    const before = ids.slice(0, start).map(id => db.courseById.get(id));
    const known = route.filter(c => c.durationHours != null);
    const missing = route.filter(c => c.durationHours == null);
    const knownHours = known.reduce((s, c) => s + c.durationHours, 0);
    const weekly = Math.max(1, Math.min(40, Number(input.weeklyHours) || 5));
    const weeksKnown = knownHours ? Math.ceil(knownHours / weekly) : null;
    if (missing.length) reasons.push(R(`${missing.length} course${missing.length > 1 ? 's' : ''} in this route ${missing.length > 1 ? 'have' : 'has'} no verified duration, so the time estimate counts only the hours Cisco actually publishes and says “at least”.`, `මෙම මාර්ගයේ පාඨමාලා ${missing.length}ක කාලය තහවුරු වී නැත. එබැවින් කාල ඇස්තමේන්තුවට ගණන් ගන්නේ Cisco ඇත්තටම ප්‍රකාශ කරන පැය පමණක් වන අතර එය “අවම වශයෙන්” ලෙස සඳහන් වේ.`));

    const money = route.filter(c => !isFree(c));
    if (input.budget === 'free' && money.length) reasons.push(R('You asked for a free route. The free courses are marked, and the steps where money or an unconfirmed fee appears stay in the route with their labels — hiding them would make the route look complete when it is not. Academy-based does not always mean paid in Sri Lanka, but Cisco does not publish the fee, so the finder will not promise it is free.', 'ඔබ නොමිලේ මාර්ගයක් ඉල්ලා ඇත. නොමිලේ පාඨමාලා සලකුණු කර ඇති අතර, මුදල් හෝ තහවුරු නොවූ ගාස්තුවක් එන පියවර ඒවායේ ලේබල සමඟම මාර්ගයේ තබා ඇත. ඒවා සැඟවුවහොත් මාර්ගය සම්පූර්ණ නොවන විට සම්පූර්ණ ලෙස පෙනේ. ශ්‍රී ලංකාවේ academy හරහා යන පාඨමාලාවක් සැමවිටම ගෙවීමක් ඇති එකක් නොවේ. එහෙත් Cisco ගාස්තුව ප්‍රකාශ නොකරන බැවින් එය නොමිලේ බවට පොරොන්දුවක් නොදේ.'));
    if (input.budget === 'academy') reasons.push(R('Academy-based steps are included. Cisco does not publish their fees and Sri Lankan academies differ, so ask the academy before you plan around a price.', 'Academy හරහා යන පියවර ඇතුළත් කර ඇත. Cisco ඒවායේ ගාස්තු ප්‍රකාශ නොකරන අතර ශ්‍රී ලාංකික academy එකිනෙකට වෙනස්ය. එබැවින් මිලක් ගැන සැලසුම් කිරීමට පෙර academy එකෙන් අසන්න.'));
    if (input.mode && input.mode !== 'either') {
      const mismatch = route.filter(c => c.deliveryModes.length && !c.deliveryModes.includes(input.mode));
      if (mismatch.length) reasons.push(R(`${mismatch.length} step${mismatch.length > 1 ? 's are' : ' is'} not verified in the delivery mode you preferred. The finder kept ${mismatch.length > 1 ? 'them' : 'it'} and labelled the mode on each card rather than quietly breaking the sequence.`, `පියවර ${mismatch.length}ක් ඔබ කැමති ආකාරයෙන් ලබා දෙන බව තහවුරු වී නැත. අනුපිළිවෙල නිහඬව බිඳ දමනවාට වඩා, ඒවා තබා එක් එක් කාඩ් එකේ ආකාරය සලකුණු කර ඇත.`));
    }
    if (input.language === 'si') reasons.push(R('You prefer Sinhala explanations. This guide explains in Sinhala, but the dataset does not verify the language of Cisco\u2019s own course materials, so the finder has not filtered by it or promised Sinhala course content. Check the official page, and English for IT is listed as optional support.', 'ඔබ සිංහල පැහැදිලි කිරීම් වලට කැමතිය. මෙම මාර්ගෝපදේශය සිංහලෙන් පැහැදිලි කරයි. එහෙත් Cisco හිම පාඨමාලා අන්තර්ගතයේ භාෂාව දත්ත වලින් තහවුරු වී නැත. එබැවින් ඒ අනුව පෙරහන් කර නැත, සිංහල පාඨමාලා අන්තර්ගතයක් පොරොන්දු ද නොවේ. නිල පිටුව පරීක්ෂා කරන්න. English for IT විකල්ප සහායක් ලෙස ලැයිස්තුගත කර ඇත.'));

    let optional = rest.map(n => db.courseById.get(n.refId)).filter(c => c && !ids.includes(c.id));
    optional = optional.filter((c, i) => optional.indexOf(c) === i).slice(0, 6);
    if (input.language === 'si') {
      const eng = db.courseById.get('english-for-it-describing-and-comparing');
      if (eng && !ids.includes(eng.id) && !optional.includes(eng)) optional = [eng, ...optional].slice(0, 6);
    }
    const milestones = pathway.nodes.filter(n => n.kind === 'certification')
      .filter(n => !targetIds || n.order <= Math.max(...ids.map(orderOf), 0) + 1)
      .map(n => db.certById.get(n.refId)).filter(Boolean);
    reasons.push(R('Nothing here promises a job or a passed exam. Courses build knowledge; employers also look for hands-on practice, projects and experience, and every certification exam is separate from the course that prepares for it.', 'මෙහි කිසිවක් රැකියාවක් හෝ සමත් වූ විභාගයක් පොරොන්දු නොවේ. පාඨමාලා වලින් දැනුම ගොඩනැගේ. සේවායෝජකයින් ප්‍රායෝගික පුහුණුව, projects සහ අත්දැකීම් ද බලාපොරොත්තු වන අතර, සෑම certification විභාගයක්ම එයට සූදානම් කරන පාඨමාලාවෙන් වෙනමය.'));

    return {
      pathway, focus, route, before, optional, reasons, officialNotes: officialNotes.filter(x => route.some(c => c.id === x.courseId)),
      startingCourse: route[0] || null, knownHours, missingHours: missing, weeksKnown, weekly,
      money, freeCount: route.filter(isFree).length,
      paidKnown: route.filter(c => c.verifiedPrice), examSeparate: route.filter(c => c.examFeeSeparate),
      milestones: input.certId === 'none' ? [] : milestones, cert, career,
      destinations: pathway.careerDestinations,
    };
  }

  /* Roadmap arithmetic: known hours only, with the unknown counted aloud. */
  function roadmapSummary(db, items) {
    const rows = Object.entries(items).map(([id, status]) => ({ course: db.courseById.get(id), status })).filter(r => r.course);
    const remaining = rows.filter(r => r.status !== 'completed');
    return {
      rows,
      remainingKnownHours: remaining.reduce((s, r) => s + (r.course.durationHours || 0), 0),
      remainingUnknown: remaining.filter(r => r.course.durationHours == null).length,
      completed: rows.filter(r => r.status === 'completed').length,
    };
  }

  const api = { FOCUS, FREE, isFree, filterCourses, recommend, roadmapSummary, searchText };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.CoursesCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
