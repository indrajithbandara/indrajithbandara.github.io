/* Pure-logic tests for the Learning Navigator. Run: node --test scripts/courses.test.mjs
   These pin the honest claims rather than the pixels: a mandatory step stays
   mandatory, an unknown duration never becomes zero, beta never appears as
   something you can join, and the finder never invents a route. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const core = createRequire(import.meta.url)('../courses/courses-core.js');
const load = n => JSON.parse(readFileSync(new URL(`../courses/data/${n}.json`, import.meta.url), 'utf8'));
const C = load('courses'), P = load('pathways'), CE = load('certifications'), CA = load('careers');
const db = {
  courses: C.courses, categories: C.categories, levels: C.levels, costLabels: C.costLabels,
  relationshipLabels: C.relationshipLabels, overlapGroups: C.contentOverlapGroups, dataAsOf: C.dataAsOf,
  pathways: P.pathways, certifications: CE.certifications, careers: CA.careers,
  courseById: new Map(C.courses.map(x => [x.id, x])), certById: new Map(CE.certifications.map(x => [x.id, x])),
  careerById: new Map(CA.careers.map(x => [x.id, x])), catById: new Map(C.categories.map(x => [x.id, x])),
};
const available = C.courses.filter(c => c.availability.generallyAvailable);

test('the catalogue hides beta by default and counts from the records', () => {
  assert.equal(core.filterCourses(db, {}).length, available.length);
  assert.equal(core.filterCourses(db, { includeBeta: true }).length, C.courses.length);
  assert.ok(core.filterCourses(db, {}).every(c => c.availability.generallyAvailable));
});

test('search answers in Sinhala, by skill, by career and by certification', () => {
  assert.ok(core.filterCourses(db, { q: 'ජාලකරණය' }).length > 3);
  assert.ok(core.filterCourses(db, { q: 'CCNA' }).some(c => c.id.startsWith('ccna-')));
  assert.ok(core.filterCourses(db, { q: 'splunk' }).length >= 8);
  assert.ok(core.filterCourses(db, { q: 'help desk' }).length > 0);
});

test('an unknown duration sorts last, never as zero', () => {
  const sorted = core.filterCourses(db, { sort: 'hours-asc' });
  const firstUnknown = sorted.findIndex(c => c.durationHours == null);
  assert.ok(sorted.slice(firstUnknown).every(c => c.durationHours == null));
  assert.ok(core.filterCourses(db, { duration: 'unknown' }).every(c => c.durationHours == null));
});

test('filters combine and cost labels stay exact', () => {
  const free = core.filterCourses(db, { cost: 'free', level: 'beginner' });
  assert.ok(free.every(c => c.costStatus === 'free' && c.level === 'beginner'));
  assert.ok(core.filterCourses(db, { badge: 'unknown' }).every(c => c.digitalBadgeAvailable == null));
});

test('every pathway produces a route of joinable courses only', () => {
  for (const p of P.pathways) {
    const r = core.recommend(db, { pathwayId: p.id, level: 'new', experience: 'none', weeklyHours: 5, budget: 'unsure' });
    assert.ok(r.route.length, p.id);
    assert.ok(r.route.every(c => c.availability.generallyAvailable), `${p.id} recommended a beta course`);
    assert.ok(r.reasons.length >= 2 && r.reasons.every(x => /[඀-෿]/.test(x.si)), `${p.id} reasons must be bilingual`);
  }
});

test('a confirmed official prerequisite is never bypassed, even for the experienced', () => {
  for (const level of ['new', 'some', 'intermediate', 'experienced']) {
    for (const focus of ['c', 'cpp', 'python', 'web']) {
      const r = core.recommend(db, { pathwayId: 'programming', focus, level, experience: 'over3', weeklyHours: 10, budget: 'free' });
      const ids = r.route.map(c => c.id);
      for (const c of r.route) for (const x of c.relationships.filter(y => y.type === 'official-prerequisite' && y.courseId))
        assert.ok(ids.includes(x.courseId) && ids.indexOf(x.courseId) < ids.indexOf(c.id),
          `${level}/${focus}: ${c.id} appeared without ${x.courseId} before it`);
    }
  }
  const iot = core.recommend(db, { pathwayId: 'iot-digital-transformation', level: 'experienced', experience: 'over3', budget: 'free', weeklyHours: 5 });
  assert.ok(iot.route.some(c => c.id === 'industrial-networking-essentials'));
  assert.ok(iot.officialNotes.length);
});

test('a free budget marks the money instead of hiding the step', () => {
  const r = core.recommend(db, { pathwayId: 'networking', level: 'new', experience: 'none', budget: 'free', weeklyHours: 5 });
  assert.ok(r.money.length, 'CCNA steps should still be in the route, labelled');
  assert.ok(r.route.some(c => c.id === 'ccna-introduction-networks'));
  assert.ok(r.reasons.some(x => /hiding them would make the route look complete/.test(x.en)));
});

test('one side of an overlap, never both', () => {
  for (const mode of ['either', 'self-paced', 'instructor-led']) {
    const r = core.recommend(db, { pathwayId: 'networking', level: 'new', experience: 'none', mode, weeklyHours: 5 });
    const ids = r.route.map(c => c.id);
    assert.ok(!(ids.includes('networking-essentials') && ids.includes('networking-basics')), mode);
  }
});

test('hours and weeks count only what Cisco publishes', () => {
  const r = core.recommend(db, { pathwayId: 'networking', level: 'new', experience: 'none', weeklyHours: 5 });
  assert.equal(r.knownHours, r.route.reduce((s, c) => s + (c.durationHours || 0), 0));
  assert.ok(r.missingHours.length > 0);
  assert.equal(r.weeksKnown, Math.ceil(r.knownHours / 5));
});

test('a named certification and a named career both stop the route in time', () => {
  const ccst = core.recommend(db, { pathwayId: 'programming', certId: 'ccst-networking', level: 'new', experience: 'none', weeklyHours: 5 });
  assert.equal(ccst.pathway.id, 'networking');
  assert.ok(!ccst.route.some(c => c.id.startsWith('ccnp-')));
  const desk = core.recommend(db, { careerId: 'help-desk-technician', level: 'new', experience: 'none', weeklyHours: 5 });
  assert.ok(desk.route.length && desk.route.every(c => c.availability.generallyAvailable));
  const lpic = core.recommend(db, { pathwayId: 'it-infrastructure-linux', certId: 'lpi-lpic-1', level: 'some', experience: 'none', budget: 'any', weeklyHours: 5 });
  assert.ok(lpic.route.some(c => c.id === 'linux-1'));
  assert.ok(lpic.paidKnown.length, 'the one verified price in the dataset should be shown');
});

test('the gaps stay gaps', () => {
  const cloud = core.recommend(db, { pathwayId: 'data-center-cloud', level: 'new', experience: 'none', weeklyHours: 5 });
  assert.ok(cloud.reasons.some(x => /no generally available data centre or cloud course/i.test(x.en)));
  assert.ok(!cloud.route.some(c => c.id === 'data-center-foundations'));
  const green = core.recommend(db, { pathwayId: 'sustainability', level: 'new', experience: 'none', weeklyHours: 5 });
  assert.equal(green.destinations.length, 0);
  assert.ok(green.reasons.some(x => /does not make a pathway/.test(x.en)));
});

test('no route promises a job or a passed exam', () => {
  for (const p of P.pathways) {
    const r = core.recommend(db, { pathwayId: p.id, level: 'new', experience: 'none', weeklyHours: 5 });
    assert.ok(r.reasons.some(x => /Nothing here promises a job/.test(x.en)), p.id);
  }
});

test('roadmap arithmetic keeps unknowns visible', () => {
  const known = available.find(c => c.durationHours != null), unknown = available.find(c => c.durationHours == null);
  const s = core.roadmapSummary(db, { [known.id]: 'planned', [unknown.id]: 'planned', 'not-a-course': 'planned' });
  assert.equal(s.rows.length, 2);
  assert.equal(s.remainingKnownHours, known.durationHours);
  assert.equal(s.remainingUnknown, 1);
});
