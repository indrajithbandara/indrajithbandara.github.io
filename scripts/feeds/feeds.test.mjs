import { test } from 'node:test';
import assert from 'node:assert/strict';
import { esc, sanitizeHtml, parseChangelog, renderRss, renderAtom, renderJson, feedDefs, slugify } from './lib.mjs';

const site = { title: 'Test <Site>', description: 'Desc & more', url: 'https://example.com',
  language: 'en', author: { name: 'A U Thor', url: 'https://example.com/' } };
const entry = { id: 'x-1', title: 'සිංහල & <Tamil> தமிழ்', summary: 'A & B <script>alert(1)</script>',
  url: 'https://example.com/a', datePublished: '2026-12-09', categories: ['research'],
  language: 'en', type: 'preprint', doi: '10.0000/test', authors: ['A U Thor'],
  status: 'published', visibility: 'public' };

test('escapes XML and strips control chars', () => {
  assert.equal(esc('a & <b> "c"'), 'a &amp; &lt;b&gt; &quot;c&quot;');
  assert.equal(esc('ab'), 'ab');
});
test('sanitises HTML', () => {
  const out = sanitizeHtml('<p onclick="x()">hi</p><script>evil()</script><a href="javascript:evil()">l</a>');
  assert.ok(!/script|onclick|javascript:/i.test(out));
});
test('unicode survives in all formats', () => {
  for (const out of [renderRss(site, { path: 'rss.xml', title: 'T', entries: [entry] }),
                     renderAtom(site, { path: 'atom.xml', title: 'T', entries: [entry] }),
                     renderJson(site, { path: 'feed.json', title: 'T', entries: [entry] })])
    assert.ok(out.includes('සිංහල') && out.includes('தமிழ்'));
});
test('stable guid and DOI metadata', () => {
  const rss = renderRss(site, { path: 'rss.xml', title: 'T', entries: [entry] });
  assert.ok(rss.includes('https://example.com/feeds/entries/x-1'));
  assert.ok(rss.includes('<dc:identifier>doi:10.0000/test</dc:identifier>'));
  assert.ok(rss.includes('Wed, 09 Dec 2026'));
});
test('atom dates are RFC 3339', () => {
  assert.ok(renderAtom(site, { path: 'atom.xml', title: 'T', entries: [entry] })
    .includes('<published>2026-12-09T00:00:00Z</published>'));
});
test('json feed shape', () => {
  const j = JSON.parse(renderJson(site, { path: 'feed.json', title: 'T', entries: [entry] }));
  assert.equal(j.version, 'https://jsonfeed.org/version/1.1');
  assert.equal(j.items[0].external_url, 'https://doi.org/10.0000/test');
});
test('changelog parsing with duplicate headings', () => {
  const md = '# Changelog\n## 2026-12-15 — Fixes\n- Did a thing.\n## 2026-12-15 — Fixes\n- Again.\n## Notes\nignore\n';
  const list = parseChangelog(md);
  assert.equal(list.length, 2);
  assert.notEqual(list[0].id, list[1].id);
  assert.equal(list[0].summary, 'Did a thing.');
});
test('empty categories produce no feed', () => {
  const defs = feedDefs(site, [entry]);
  assert.ok(defs.some(d => d.path === 'feeds/research.xml'));
  assert.ok(!defs.some(d => d.path === 'feeds/blog.xml'));
  assert.ok(!defs.some(d => d.path === 'feeds/si.xml'));
  assert.ok(defs.some(d => d.path === 'feeds/en.xml'));
});
test('slugify', () => { assert.equal(slugify('Hello, World!'), 'hello-world'); });
test('deterministic rendering', () => {
  const def = { path: 'rss.xml', title: 'T', entries: [entry] };
  assert.equal(renderRss(site, def), renderRss(site, def));
});
