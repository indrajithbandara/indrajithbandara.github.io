import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {summarize} from './dashboard-summary.mjs';
const data=JSON.parse(readFileSync('credential-directory.json','utf8'));
assert.deepEqual(JSON.parse(readFileSync('dashboard-summary.json','utf8')),summarize(data),'Dashboard summary must match the credential dataset');
const original=JSON.parse(readFileSync('credentials.json','utf8'));
assert.equal(data.records.length,original.length);assert.equal(original.length,280);
assert.equal(new Set(data.records.map(r=>r.id)).size,280);
assert.equal(new Set(data.records.map(r=>r.issuer)).size,29);
const linked=data.records.filter(r=>r.publicCredentialId);assert.equal(new Set(linked.map(r=>r.publicCredentialId)).size,linked.length);
if(data.publicCredentialCount!==null)assert.equal(linked.length,data.publicCredentialCount,'Public badge coverage');
assert.equal(data.records.filter(r=>r.description).length,280,'Transcript description coverage');
for(const r of data.records){assert.match(r.id,/^transcript-[a-f0-9]{24}$/);assert.ok(r.title&&r.issuer);assert.match(r.issueDate,/^\d{4}-\d{2}-\d{2}$/);assert.ok(['active','expired','no-expiration','unavailable'].includes(r.status));assert.ok(r.domains.length);assert.equal(r.domainClassification,'inferred');if(!r.expirationDate)assert.ok(['unavailable','no-expiration'].includes(r.status));for(const [key,host] of [['badgeImage','images.credly.com'],['verificationUrl','www.credly.com']])if(r[key]){const url=new URL(r[key]);assert.equal(url.protocol,'https:');assert.equal(url.hostname,host);}}
const html=readFileSync('index.html','utf8');
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(ids.length,new Set(ids).size,'Duplicate HTML IDs');
for(const m of html.matchAll(/\b(?:href|src)="([^"#]+)"/g)){const url=m[1];if(!/^(?:[a-z]+:|\/\/)/i.test(url))assert.ok(existsSync(url.split(/[?#]/)[0]),'Missing asset: '+url);}
for(const m of html.matchAll(/href="#([^"]+)"/g))assert.ok(ids.includes(m[1]),'Broken fragment: '+m[1]);
assert.ok(!html.includes("script-src 'self' 'unsafe-inline'"));
assert.ok(!html.includes('api.web3forms.com')&&!html.includes('name="access_key"'),'Obsolete form integration present');
assert.equal(readFileSync('CNAME','utf8').trim(),'indrajithbandara.is-a.dev');
const platform=readFileSync('platform.html','utf8'),manifest=JSON.parse(readFileSync('manifest.webmanifest','utf8'));
for(const m of platform.matchAll(/\b(?:href|src)="([^"#]+)"/g)){const url=m[1];if(!/^(?:[a-z]+:|\/\/)/i.test(url))assert.ok(existsSync(url.split(/[?#]/)[0]),'Missing platform asset: '+url);}
for(const icon of manifest.icons)assert.ok(existsSync(icon.src));assert.equal(manifest.display,'standalone');
for(const file of ['assets/js/platform-data.js','assets/js/platform.js','assets/js/platform-shell.js','assets/js/preferences.js','sw.js']){const code=readFileSync(file,'utf8');assert.ok(!/\beval\s*\(|new Function\s*\(|\.innerHTML\s*=/.test(code),'Unsafe dynamic execution/rendering: '+file);}
assert.ok(!readFileSync('sw.js','utf8').includes('academic_transcript'));assert.ok(existsSync('assets/images/business-card-qr.png'));
const rec=readFileSync('recommendations/index.html','utf8');const count=Number(rec.match(/<!-- REC:summary:START --><strong>(\d+)<\/strong>/)?.[1]);assert.equal((rec.match(/class="rec-card"/g)||[]).length,count,'Public archive count mismatch');assert.ok((html.match(/class="rec-card"/g)||[]).length<=2,'Featured count exceeds two');assert.ok(!existsSync('Recommendations_Received.csv')&&!existsSync('recommendation-approval-ledger.json')&&!existsSync('recommendations-private'),'Private recommendations must not be in the repository');

/* Sections can't drift apart again (2026-12-17): the palette's canonical
   list and the 404's static list must both cover every homepage section,
   in both directions, and tour stops must be real sections in page order. */
const sectionIds=[...html.matchAll(/<section[^>]*\bid="([^"]+)"/g)].map(m=>m[1]);
const dataJs=readFileSync('assets/js/platform-data.js','utf8');
const canonical=new Set([...dataJs.matchAll(/index\.html#([a-z-]+)/g)].map(m=>m[1]));
const findJs=readFileSync('assets/js/404.js','utf8');
const findIds=new Set([...findJs.matchAll(/'\/#([a-z-]+)'/g)].map(m=>m[1]));
if(findJs.includes("['Homepage', '/',"))findIds.add('home');
for(const [name,found] of [['platform-data.js sections',canonical],['404.js PAGES',findIds]]){
  assert.deepEqual(sectionIds.filter(id=>!found.has(id)),[],name+' is missing homepage sections');
  assert.deepEqual([...found].filter(id=>!sectionIds.includes(id)&&id!=='terminal'),[],name+' points at sections that no longer exist');
}
const tourJs=readFileSync('assets/js/tour.js','utf8');
const stops=[...tourJs.matchAll(/^\s{4}\['([a-z-]+)', '\$/gm)].map(m=>m[1]);
assert.ok(stops.length>1,'Tour stops did not parse — check the STOPS format');
assert.ok(stops.every(id=>sectionIds.includes(id)),'Tour stop is not a real section');
assert.deepEqual(stops,[...stops].sort((a,b)=>sectionIds.indexOf(a)-sectionIds.indexOf(b)),'Tour stops must follow page order');
assert.ok(stops.includes('credential-timeline'),'Tour lost the credential timeline');
/* home.css carries text-size scaling in its own declarations now, so a bare
   font-size would silently stop scaling. Deliberately fixed sizes carry a
   comment or live in the allowlist below. */
const homeCss=readFileSync('assets/css/home.css','utf8');
const bareSizes=homeCss.split('\n').filter(l=>/font-size\s*:/.test(l)&&!l.includes('--font-scale')&&!l.includes('font-size:0')&&!l.includes('never scaled')&&!l.includes('[data-text-size')&&!l.includes('.text-size__label')&&!l.includes('.ctl-table'));
assert.deepEqual(bareSizes,[],'home.css font-size without --font-scale: '+bareSizes.join(' | '));
/* Every subpage, at whatever depth: the lab tools sit two levels down
   (../../assets/…), which the old one-level check couldn't see, and a
   mistyped path there is a tool that loads without its maths. The lab
   pages must also stay in the service worker and the sitemap, or the
   offline promise and the search listing quietly lose a tool. */
const gamesPages=['games/index.html','games/snakes-and-ladders/index.html'];
const writingPages=['writing/index.html'];
const credentialPages=['credentials/index.html'];
const detailPages=['about/index.html','work/index.html'];
const labPages=['lab/index.html','lab/subnet/index.html','lab/vlsm/index.html','lab/packet/index.html','lab/ports/index.html','lab/practice/index.html'];
for(const page of ['research/index.html','feeds/index.html','accessibility/index.html','recommendations/index.html',...labPages,...gamesPages,...writingPages,...credentialPages,...detailPages]){
  const dir=page.slice(0,page.lastIndexOf('/')+1);
  for(const m of readFileSync(page,'utf8').matchAll(/\b(?:href|src)="((?:\.\.|\.)\/[^"#]+)"/g)){
    const parts=(dir+m[1]).split('/'),resolved=[];
    for(const part of parts){if(part==='..')resolved.pop();else if(part!=='.'&&part!=='')resolved.push(part);}
    const base=resolved.join('/');
    const target=m[1].endsWith('/')?(base?base+'/':'')+'index.html':base;
    assert.ok(existsSync(target),'Missing subpage asset in '+page+': '+m[1]+' -> '+target);
  }
}
const swJs=readFileSync('sw.js','utf8'),sitemap=readFileSync('sitemap.xml','utf8');
for(const page of [...labPages,...gamesPages,...writingPages,...credentialPages,...detailPages]){
  const path='/'+page.replace(/index\.html$/,'');
  assert.ok(swJs.includes("'"+path+"'"),'sw.js does not precache '+path);
  assert.ok(sitemap.includes('https://indrajithbandara.is-a.dev'+path+'<'),'sitemap.xml is missing '+path);
}

/* The writing page prints only what the snapshot can prove, so the
   snapshot gets checked like data, not trusted like prose: complete
   DEV and Hashnode archives, unique ids, covers only from the two hosts
   the CSP allows, and no Medium entries at all — the owner deferred
   Medium links on 2026-12-15, and a daily workflow shouldn't be able
   to undo that quietly. */
const writing=JSON.parse(readFileSync('writing/articles.json','utf8'));
assert.ok(writing.articles.length>0,'Writing snapshot is empty');
assert.equal(new Set(writing.articles.map(a=>a.id)).size,writing.articles.length,'Duplicate article ids');
assert.ok(writing.articles.some(a=>a.id===writing.leadId),'Writing leadId points at nothing');
for(const a of writing.articles){
  assert.ok(['dev','hashnode'].includes(a.platform),'Writing snapshot holds a platform the page must not print: '+a.id);
  assert.ok(a.title&&a.url&&a.datePublished,'Article missing title, url or date: '+a.id);
  assert.equal(new URL(a.url).protocol,'https:');
  for(const key of ['coverImage','socialImage'])if(a[key])assert.ok(['media2.dev.to','cdn.hashnode.com'].includes(new URL(a[key]).hostname),'Cover host outside the CSP: '+a.id+' '+a[key]);
}
for(const key of ['dev','hashnode']){
  assert.equal(writing.platforms[key].count,writing.articles.filter(a=>a.platform===key).length,'Writing '+key+' count disagrees with its articles');
}
assert.ok(!readFileSync('scripts/writing/snapshot.mjs','utf8').includes('fetchMedium'),'Snapshot script regained a Medium fetcher');
assert.ok(readFileSync('sw.js','utf8').includes("'/writing/articles.json'"),'sw.js does not precache the writing snapshot');
const writingJs=readFileSync('writing/writing.js','utf8');
assert.ok(!/\beval\s*\(|new Function\s*\(|\.innerHTML\s*=/.test(writingJs),'Unsafe dynamic execution/rendering: writing/writing.js');
assert.ok(readFileSync('_headers','utf8').includes('https://media2.dev.to https://cdn.hashnode.com'),'_headers img-src lost the writing cover hosts');

/* Footer "Updated" fallback must match the service-worker version date;
   extras.js reads the same version at runtime, so the two can't drift. */
const swDate=readFileSync('sw.js','utf8').match(/VERSION='[^']*v(\d{4})(\d\d)(\d\d)/);
assert.ok(swDate,'sw.js VERSION lost its vYYYYMMDD date');
assert.equal(html.match(/id="siteUpdated" datetime="([^"]+)"/)?.[1],`${swDate[1]}-${swDate[2]}-${swDate[3]}`,'index.html siteUpdated fallback is stale vs sw.js VERSION — update it when bumping the version');
/* The homepage tells the credentials story and /credentials/ holds the
   database (2026-12-18). The curated cards must keep pointing at real
   records — badges.json once held five links to the wrong badges, so
   every Credly badge URL baked into index.html is checked against the
   directory, and the corrupt file itself must stay empty. */
const credUrls=new Set(data.records.map(r=>r.verificationUrl).filter(Boolean));
for(const m of html.matchAll(/https:\/\/www\.credly\.com\/badges\/[0-9a-f-]+/g))assert.ok(credUrls.has(m[0]),'Homepage verification link is not in the credential directory: '+m[0]);
assert.deepEqual(JSON.parse(readFileSync('badges.json','utf8')),[],'badges.json regained entries — its links were wrong; use credential-directory.json');
assert.ok(/CORE=\[[^\]]*'\/credential-directory\.json'/.test(swJs),'sw.js does not precache the credential directory for offline /credentials/');
const credJs=readFileSync('credentials/credentials.js','utf8');
assert.ok(!/\beval\s*\(|new Function\s*\(|\.innerHTML\s*=/.test(credJs),'Unsafe dynamic execution/rendering: credentials/credentials.js');
assert.ok(!html.includes('id="cd-grid"'),'The credential directory crept back onto the homepage');
/* The homepage tells the story in nine sections (2026-12-18); the
   detail lives on /about/ and /work/. Every moved anchor must keep a
   shim in preferences.js and a real section to land on, and every
   footer must carry the site map, or old links and lost visitors
   quietly stop working. */
const shim=readFileSync('assets/js/preferences.js','utf8');
for(const [id,page] of Object.entries({now:'about',skills:'about',experience:'about',education:'about',achievements:'about',social:'about',cv:'about',privacy:'about','github-stats':'work',projects:'work',services:'work'})){
  assert.ok(shim.includes(`'/${page}/#${id}'`),'preferences.js lost the /#'+id+' anchor shim');
  assert.ok(readFileSync(page+'/index.html','utf8').includes(`id="${id}"`),page+'/ lost #'+id);
  assert.ok(!sectionIds.includes(id),'#'+id+' crept back onto the homepage');
}
assert.ok(shim.includes("blog: '/writing/'")&&shim.includes("overview: '/#explore'"),'preferences.js lost the blog/overview shims');
for(const page of ['index.html','about/index.html','work/index.html','platform.html','credentials/index.html','lab/index.html','games/index.html','writing/index.html','recommendations/index.html',...labPages.slice(1),'games/snakes-and-ladders/index.html']){
  const src=readFileSync(page,'utf8');
  assert.ok(src.includes('class="site-map"')&&src.includes('site-map.js'),page+' lost its footer site map');
}

/* The traceroute at the end of /credentials/ is baked in, so it
   works without JavaScript and offline — which also means it could
   drift away from the directory it claims to draw. This recomputes
   every hop from credential-directory.json and compares it with
   the data attributes in the HTML. One record gets one colour:
   teaching titles first, then the first (primary) inferred domain,
   mapped into six named topics plus everything else. If the
   directory changes, this fails until the picture is regenerated. */
{
  const topicOf=r=>{
    if(/Getting Ready to Teach|Instructor 1 Year of Service/.test(r.title))return 'teach';
    return {'Computer Networking':'net','Linux and Open Source':'linux','Cybersecurity':'sec',
      'Cloud Computing':'cloud','DevOps':'cloud','Artificial Intelligence':'ai',
      'Generative AI':'ai','Data Science and Analytics':'ai'}[r.domains[0]]||'rest';
  };
  const order=['net','linux','sec','cloud','ai','teach','rest'];
  const page=readFileSync('credentials/index.html','utf8');
  const hops=[...page.matchAll(/data-year="(\d{4})" data-records="(\d+)" data-issuers="(\d+)" data-cumulative="(\d+)" data-months="([\d,]+)" data-topics="([^"]+)"/g)];
  const years=[...new Set(data.records.map(r=>r.issueDate.slice(0,4)))].sort();
  assert.deepEqual(hops.map(h=>h[1]),years,'Traceroute hops do not match the directory years');
  let cumulative=0;
  for(const [index,year] of years.entries()){
    const rows=data.records.filter(r=>r.issueDate.startsWith(year));cumulative+=rows.length;
    const months=Array.from({length:12},(_,m)=>rows.filter(r=>Number(r.issueDate.slice(5,7))===m+1).length);
    const topics=order.map(k=>k+':'+rows.filter(r=>topicOf(r)===k).length).join(',');
    const hop=hops[index];
    assert.equal(Number(hop[2]),rows.length,year+' traceroute record count is stale');
    assert.equal(Number(hop[3]),new Set(rows.map(r=>r.issuer)).size,year+' traceroute issuer count is stale');
    assert.equal(Number(hop[4]),cumulative,year+' traceroute running total is stale');
    assert.equal(hop[5],months.join(','),year+' traceroute months are stale');
    assert.equal(hop[6],topics,year+' traceroute topic colours are stale');
  }
  assert.equal(cumulative,data.records.length,'Traceroute does not reach the directory total');
  assert.ok(page.includes('href="#traceroute"')&&page.includes('id="traceroute"'),'/credentials/ lost the traceroute or its jump link');
  assert.ok(page.indexOf('id="traceroute"')>page.indexOf('id="cd-grid"'),'The traceroute crept above the searchable list');
}

/* The Learning Navigator (2026-12-19). /courses/ is generated from
   courses/data/*.json, so the checks here are the ones that stop the
   committed pages, the sitemap, the service worker and the fifteen
   footer copies drifting apart — plus the two promises the section
   makes to students: his own classes stay unpublished until he
   confirms them, and beta listings never reach the sitemap. */
{
  const {execFileSync}=await import('node:child_process');
  const {readdirSync}=await import('node:fs');
  const manifest=JSON.parse(readFileSync('courses/generated-manifest.json','utf8'));
  // Drift: every committed page still matches the data it came from.
  execFileSync(process.execPath,['scripts/generate-courses.mjs','--check'],{stdio:'pipe'});
  execFileSync(process.execPath,['scripts/validate-courses.mjs'],{stdio:'pipe'});
  // The workflow's syntax glob doesn't reach courses/ yet (docs/ci/
  // still needs copying), so a typo there gets caught here instead.
  const coursesJs=readdirSync('courses').filter(f=>f.endsWith('.js')).map(f=>'courses/'+f);
  assert.ok(coursesJs.length>=6,'courses scripts went missing');
  for(const file of [...coursesJs,'scripts/generate-courses.mjs','scripts/validate-courses.mjs','scripts/courses.test.mjs']){
    execFileSync(process.execPath,['--check',file],{stdio:'pipe'});
    const code=readFileSync(file,'utf8');
    assert.ok(!/\beval\s*\(|new Function\s*\(|\.innerHTML\s*=/.test(code),'Unsafe dynamic execution/rendering: '+file);
  }
  // Sitemap carries exactly the generated entries, beta excluded.
  for(const e of manifest.sitemapEntries)
    assert.ok(sitemap.includes('https://indrajithbandara.is-a.dev'+e.path+'</loc><lastmod>'+e.lastmod+'</lastmod>'),'sitemap.xml is missing or misdates '+e.path);
  for(const p of manifest.noindex)
    assert.ok(!sitemap.includes('https://indrajithbandara.is-a.dev'+p+'<'),'sitemap.xml lists a noindex courses page: '+p);
  assert.equal((sitemap.match(/indrajithbandara\.is-a\.dev\/courses\//g)||[]).length,manifest.sitemapEntries.length,'sitemap courses count disagrees with the manifest');
  // Worker: hub, tools, stylesheet, scripts and data precached; the
  // course pages themselves only through the one narrow runtime rule.
  for(const p of ['/courses/','/courses/find/','/courses/compare/','/courses/roadmap/','/courses/courses.css',...coursesJs.map(f=>'/'+f),...readdirSync('courses/data').filter(f=>f.endsWith('.json')).map(f=>'/courses/data/'+f)])
    assert.ok(new RegExp("CORE=\\[[^\\]]*'"+p.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+"'").test(swJs),'sw.js does not precache '+p);
  assert.ok(swJs.includes("url.pathname.startsWith('/courses/')"),'sw.js lost the narrow /courses/ runtime rule');
  assert.ok(!/\/courses\/course\//.test(swJs),'sw.js started precaching individual course pages');
  // Text size: SVG node text and two fixed circles are the deliberate
  // exceptions (the map zooms instead of scaling its type).
  const bareCourses=readFileSync('courses/courses.css','utf8').split('\n')
    .filter(l=>/font-size\s*:/.test(l)&&!l.includes('--font-scale')&&!l.includes('.crs-stage-label')&&!l.includes('.crs-node')&&!l.includes('.crs-theme')&&!l.includes('.crs-route>li::before'));
  assert.deepEqual(bareCourses,[],'courses.css font-size without --font-scale: '+bareCourses.join(' | '));
  // His own classes: empty and unpublished until he confirms courses,
  // fees and dates. Shipping the navigator doesn't change that.
  assert.equal(manifest.instructorOfferings.published,false,'Instructor offerings got published without confirmation');
  assert.equal(manifest.instructorOfferings.offerings,0,'Instructor offerings appeared without confirmation');
  // Every footer copy carries the same four courses links, and the
  // three real headers carry the nav link.
  for(const page of ['index.html','about/index.html','work/index.html','platform.html','credentials/index.html','lab/index.html','games/index.html','writing/index.html','recommendations/index.html',...labPages.slice(1),'games/snakes-and-ladders/index.html']){
    const src=readFileSync(page,'utf8');
    for(const label of ['Courses — the Learning Navigator','Course Finder','Compare courses','My roadmap'])
      assert.ok(src.includes(label),page+' footer lost: '+label);
  }
  for(const [page,href] of [['index.html','courses/'],['about/index.html','../courses/'],['work/index.html','../courses/']])
    assert.ok(new RegExp('<a href="'+href.replace(/\//g,'\\/')+'" class="nav__link"( data-i18n="[^"]+")?>courses</a>').test(readFileSync(page,'utf8')),page+' lost the courses nav link');
  // Duplicated terminal and palette code means both copies or neither.
  for(const file of ['assets/js/features.js','assets/js/home.js']){
    const code=readFileSync(file,'utf8');
    assert.ok(code.includes("courses: 'The Learning Navigator")&&code.includes("'courses', 'lab'"),file+' lost the terminal courses command');
  }
  for(const file of ['assets/js/platform-data.js','assets/js/home.js','assets/js/404.js'])
    assert.ok(readFileSync(file,'utf8').includes('courses/find/'),file+' lost the courses discovery entries');
  // The homepage stays nine sections; the navigator is a card, not a section.
  assert.equal(sectionIds.length,9,'Homepage is no longer nine sections (terminal merged into hero 2026-12-27)');
  assert.equal((html.match(/id="itermOut"/g)||[]).length,1,'Exactly one interactive terminal');
  assert.ok(html.includes('id="terminal"'),'Merged terminal anchor missing');
  assert.ok(readFileSync('assets/js/site-data.js','utf8').includes('filmsFinished: 172'),'Films count single source changed without updating this check');
  assert.ok(!html.includes('140 finished')&&!html.includes('140 Sinhala'),'Stale 140 film count on homepage');
}

console.log(`Validated ${data.records.length} records, 29 issuers, unique IDs, asset paths, fragments and custom domain.`);
