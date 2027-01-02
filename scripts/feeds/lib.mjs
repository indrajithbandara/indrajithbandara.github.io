// Zero-dependency feed library: RSS 2.0, Atom 1.0 (RFC 4287), JSON Feed 1.1.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const CATEGORIES = ['blog','research','books','projects','technology','transparency','changelog'];
export const LANGUAGES = ['si','en','ta'];

export const esc = (s='') => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
  .replace(/"/g,'&quot;').replace(/'/g,'&apos;')
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g,'');

export function sanitizeHtml(html='') {
  return String(html)
    .replace(/<\s*(script|style|iframe|object|embed|form|link|meta)[\s\S]*?(?:<\/\s*\1\s*>|\/>)/gi,'')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi,'')
    .replace(/(href|src)\s*=\s*("|')\s*(javascript|data|vbscript):[^"']*\2/gi,'$1="#"');
}

export const slugify = (s='') => s.toLowerCase().normalize('NFKD')
  .replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-+|-+$/g,'').slice(0,80) || 'entry';

export function parseChangelog(md) {
  const entries = []; const seen = new Map();
  const parts = md.split(/^## /m).slice(1);
  for (const part of parts) {
    const nl = part.indexOf('\n');
    const head = part.slice(0, nl < 0 ? undefined : nl).trim();
    const m = head.match(/^(\d{4}-\d{2}-\d{2})\s*(?:—|-)?\s*(.*)$/);
    if (!m) continue;
    const [, date, titleRaw] = m;
    const title = titleRaw.trim() || 'Site update';
    const body = (nl < 0 ? '' : part.slice(nl + 1)).trim()
      .replace(/^[-*]\s+/gm,'').replace(/\s+/g,' ').trim();
    let id = `changelog-${date}-${slugify(title)}`;
    const n = (seen.get(id) || 0) + 1; seen.set(id, n);
    if (n > 1) id = `${id}-${n}`;
    entries.push({ id, title: `Site update: ${title}`, summary: body.length > 600 ? body.slice(0, body.lastIndexOf(' ', 600)) + '…' : body,
      url: 'https://indrajithbandara.is-a.dev/', datePublished: date,
      categories: ['changelog'], language: 'en', type: 'changelog',
      status: 'published', visibility: 'public' });
  }
  return entries;
}

export function loadEntries(root) {
  const data = JSON.parse(readFileSync(join(root,'content/publications.json'),'utf8'));
  const changelog = parseChangelog(readFileSync(join(root,'CHANGELOG.md'),'utf8'));
  const all = [...data.entries, ...changelog]
    .filter(e => e.status === 'published' && e.visibility === 'public');
  const byId = new Map();
  for (const e of all) { if (!byId.has(e.id)) byId.set(e.id, e); }
  const entries = [...byId.values()].sort((a,b) =>
    b.datePublished.localeCompare(a.datePublished) || a.id.localeCompare(b.id));
  return { site: data.site, entries };
}

export const guid = (site, e) => `${site.url}/feeds/entries/${e.id}`;
const rfc822 = (d) => new Date(`${d}T00:00:00Z`).toUTCString();
const rfc3339 = (d) => `${d}T00:00:00Z`;
const cats = (e) => [...(e.categories||[]), ...(e.tags||[])];

export function feedDefs(site, entries) {
  const defs = [
    { path:'rss.xml', format:'rss', title:site.title, entries },
    { path:'atom.xml', format:'atom', title:site.title, entries },
    { path:'feed.json', format:'json', title:site.title, entries },
  ];
  for (const c of CATEGORIES) {
    const list = entries.filter(e => (e.categories||[]).includes(c));
    if (list.length) defs.push({ path:`feeds/${c}.xml`, format:'rss',
      title:`${site.title} — ${c[0].toUpperCase()+c.slice(1)}`, entries:list, category:c });
  }
  for (const l of LANGUAGES) {
    const list = entries.filter(e => e.language === l);
    if (list.length) defs.push({ path:`feeds/${l}.xml`, format:'rss',
      title:`${site.title} — ${l.toUpperCase()}`, entries:list, language:l });
  }
  return defs;
}

function dcMeta(e) {
  let out = '';
  if (e.doi) out += `\n      <dc:identifier>doi:${esc(e.doi)}</dc:identifier>`;
  for (const d of e.relatedDois || []) out += `\n      <dc:relation>doi:${esc(d)}</dc:relation>`;
  if (e.type) out += `\n      <dc:type>${esc(e.type)}</dc:type>`;
  if (e.licence) out += `\n      <dc:rights>${esc(e.licence)}</dc:rights>`;
  return out;
}

export function renderRss(site, def) {
  const self = `${site.url}/${def.path}`;
  const updated = def.entries[0]?.datePublished || '1970-01-01';
  const items = def.entries.map(e => `    <item>
      <title>${esc(e.title)}</title>
      <link>${esc(e.url)}</link>
      <guid isPermaLink="false">${esc(guid(site,e))}</guid>
      <pubDate>${rfc822(e.datePublished)}</pubDate>
      <dc:creator>${esc((e.authors||[site.author.name]).join(', '))}</dc:creator>${dcMeta(e)}
${cats(e).map(c=>`      <category>${esc(c)}</category>`).join('\n')}
      <description>${esc(sanitizeHtml(e.summary||''))}</description>
    </item>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>${esc(def.title)}</title>
    <link>${esc(site.url)}/</link>
    <description>${esc(site.description)}</description>
    <language>${esc(def.language || site.language)}</language>
    <lastBuildDate>${rfc822(updated)}</lastBuildDate>
    <atom:link href="${esc(self)}" rel="self" type="application/rss+xml"/>
${items}
  </channel>
</rss>
`;
}

export function renderAtom(site, def) {
  const self = `${site.url}/${def.path}`;
  const updated = def.entries[0]?.datePublished || '1970-01-01';
  const items = def.entries.map(e => `  <entry>
    <id>${esc(guid(site,e))}</id>
    <title>${esc(e.title)}</title>
    <link href="${esc(e.url)}"/>
    <published>${rfc3339(e.datePublished)}</published>
    <updated>${rfc3339(e.dateModified || e.datePublished)}</updated>
    <author><name>${esc((e.authors||[site.author.name])[0])}</name></author>
    <summary>${esc(sanitizeHtml(e.summary||''))}</summary>${dcMeta(e)}
${cats(e).map(c=>`    <category term="${esc(c)}"/>`).join('\n')}
  </entry>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/" xml:lang="${esc(site.language)}">
  <id>${esc(self)}</id>
  <title>${esc(def.title)}</title>
  <subtitle>${esc(site.description)}</subtitle>
  <link href="${esc(site.url)}/"/>
  <link href="${esc(self)}" rel="self" type="application/atom+xml"/>
  <updated>${rfc3339(updated)}</updated>
  <author><name>${esc(site.author.name)}</name><uri>${esc(site.author.url)}</uri></author>
${items}
</feed>
`;
}

export function renderJson(site, def) {
  return JSON.stringify({
    version: 'https://jsonfeed.org/version/1.1',
    title: def.title,
    home_page_url: `${site.url}/`,
    feed_url: `${site.url}/${def.path}`,
    description: site.description,
    language: site.language,
    authors: [{ name: site.author.name, url: site.author.url }],
    items: def.entries.map(e => ({
      id: guid(site, e), url: e.url, title: e.title,
      summary: sanitizeHtml(e.summary || ''),
      date_published: rfc3339(e.datePublished),
      ...(e.dateModified ? { date_modified: rfc3339(e.dateModified) } : {}),
      tags: cats(e),
      authors: (e.authors || [site.author.name]).map(name => ({ name })),
      ...(e.doi ? { external_url: `https://doi.org/${e.doi}` } : {}),
    })),
  }, null, 2) + '\n';
}

export function render(site, def) {
  return def.format === 'atom' ? renderAtom(site, def)
    : def.format === 'json' ? renderJson(site, def) : renderRss(site, def);
}
