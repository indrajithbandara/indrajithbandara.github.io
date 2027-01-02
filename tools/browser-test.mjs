import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const serverless=process.env.PORTFOLIO_SERVERLESS_CHROMIUM?require('@sparticuz/chromium').default:null;
const browser=await chromium.launch({headless:true,...(serverless?{executablePath:await serverless.executablePath(),args:serverless.args}:{})});
try{
  const context=await browser.newContext({reducedMotion:'reduce'}),page=await context.newPage();
  await page.route('https://api.github.com/**',route=>route.abort());
  await page.route('https://dev.to/**',route=>route.abort());
  await page.goto(process.env.PORTFOLIO_URL||'http://127.0.0.1:8000/');
  assert.equal(await page.locator('#typedName').innerText(),'indrajith — teacher, builder, researcher');
  assert.equal(await page.locator('#cmdCursor').evaluate(e=>getComputedStyle(e).animationName),'none');
  await page.locator('#badges').scrollIntoViewIfNeeded();
  assert.equal(await page.locator('#badges .cc').count(),8,'Homepage keeps eight curated cards');
  assert.equal(await page.locator('#cd-grid').count(),0,'Directory must not live on the homepage');
  await page.locator('.cred-issuers > summary').click();
  await page.locator('[data-issuer="Fortinet"] summary').click();
  await page.waitForFunction(()=>document.querySelectorAll('[data-issuer="Fortinet"] .iss-list li').length===6);
  assert.match(await page.locator('[data-issuer="Fortinet"]').innerText(),/expired/);
  const homeUrl=page.url();
  await page.goto(new URL('credentials/',homeUrl).href);
  await page.waitForFunction(()=>document.getElementById('cd-status').textContent==='Showing 1–18 of 280 records');
  assert.equal(await page.locator('.cd-card').count(),18);
  await page.locator('#cd-more').click();assert.match(await page.locator('#cd-status').innerText(),/19–36/);
  await page.locator('#cd-search').fill('Google IT Support');assert.match(await page.locator('#cd-status').innerText(),/of 1 records/);
  await page.locator('#cd-issuer').selectOption('Coursera');assert.equal(await page.locator('.cd-card').count(),1);
  assert.equal(new URL(page.url()).searchParams.get('cd-issuer'),'Coursera');await page.reload();await page.waitForFunction(()=>document.getElementById('cd-status').textContent.includes('of 1 records'));assert.equal(await page.locator('.cd-card').count(),1);
  await page.locator('.cd-card button').first().click();assert.ok(await page.locator('#cd-dialog').isVisible());assert.match(await page.locator('#cd-detail').innerText(),/foundational IT service/);await page.keyboard.press('Escape');assert.ok(!(await page.locator('#cd-dialog').isVisible()));
  const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#cd-export').click()]);assert.equal(download.suggestedFilename(),'credentials-filtered.csv');
  const [json]=await Promise.all([page.waitForEvent('download'),page.locator('#cd-json').click()]);assert.equal(json.suggestedFilename(),'public-credentials.json');
  await page.locator('#cd-reset').click();await page.locator('#cd-sort').selectOption('old');assert.match(await page.locator('.cd-card').first().innerText(),/2021-03-23/);
  for(const width of [320,390,768,1440]){await page.setViewportSize({width,height:900});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`Credentials overflow at ${width}px`);}
  await page.goto(homeUrl);
  for(const width of [320,360,375,390,414,430,768,1024,1440,1920]){await page.setViewportSize({width,height:900});await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(resolve)));const result=await page.evaluate(()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,overflow:[...document.querySelectorAll('body *')].filter(e=>e.clientWidth>0&&e.scrollWidth>e.clientWidth+2).slice(0,12).map(e=>[e.tagName,String(e.className),e.clientWidth,e.scrollWidth])}));assert.ok(result.scrollWidth<=width+1,`Horizontal overflow at ${width}px: ${JSON.stringify(result)}`);}
  /* GitHub statistics and the writing moved off the homepage on 2026-12-18; the failure states get checked where the content lives now, and the homepage gets checked for not regrowing them. */
  assert.equal(await page.locator('#github-stats,#blog,#skills,#cv').count(),0,'Moved sections crept back onto the homepage');
  assert.equal(await page.locator('main section[id]').count(),9,'Homepage keeps nine sections (terminal merged into hero)');assert.equal(await page.locator('#itermOut').count(),1,'Exactly one interactive terminal');
  await page.goto(new URL('work/',homeUrl).href);
  await page.locator('#github-stats').scrollIntoViewIfNeeded();await page.waitForFunction(()=>document.getElementById('github-live-languages').textContent.includes('unavailable'));
  assert.equal(await page.locator('#projects .project-card').count(),8,'Featured projects live on /work/');
  await page.goto(new URL('writing/',homeUrl).href);await page.waitForFunction(()=>document.body.textContent.includes('The Indrajith Post'));
  await page.goto(new URL('about/',homeUrl).href);
  for(const id of ['now','experience','education','skills','achievements','cv','social','privacy'])assert.equal(await page.locator('#'+id).count(),1,'/about/ lost #'+id);
  /* Old homepage anchors must land on the section, not just its page. */
  await page.goto(new URL('#skills',homeUrl).href);await page.waitForFunction(()=>location.pathname.endsWith('/about/')&&location.hash==='#skills');
  await page.goto(new URL('#projects',homeUrl).href);await page.waitForFunction(()=>location.pathname.endsWith('/work/')&&location.hash==='#projects');
  await page.goto(homeUrl);
  await page.locator('#themeToggle').click();assert.equal(await page.locator('html').getAttribute('data-theme'),'light');
  const {AxeBuilder}=require('@axe-core/playwright');
  for(const theme of ['light','dark']){if(theme==='dark')await page.locator('#themeToggle').click();const results=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze();console.log('Axe '+theme+': '+JSON.stringify(results.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)}))));assert.equal(results.violations.length,0,'Accessibility violations in '+theme);}
  /* "Send a packet" contact: the mailto: URL itself gets captured, so the subject is proven, not assumed. The sent state must stay honest — ready in the email app, never delivered. */
  await page.evaluate(()=>{window.__mail=[];document.addEventListener('click',e=>{const a=e.target.closest?.('a[href^="mailto:"]');if(a&&a.href.includes('subject=')){window.__mail.push(a.href);e.preventDefault();}},true);});
  await page.locator('#contact').scrollIntoViewIfNeeded();
  assert.equal(await page.locator('[data-pkt-go="student"]').isVisible(),true);
  await page.locator('[data-pkt-go="student"]').click();
  assert.deepEqual(await page.locator('input[name="course"]').evaluateAll(r=>r.map(x=>x.value)),['CCNP','CCNA','DevNet Associate','CyberOps Associate','Network Security','Essential Course'],'Course order as approved');
  await page.locator('#btn-ccnp').click();assert.equal(await page.locator('input[name="course"]:checked').count(),0,'Reading Details must not select');
  await page.locator('#btn-devnet').click();assert.equal(await page.locator('.pkt-panel:not([hidden])').count(),1,'Only one description open');
  await page.locator('#studentForm button[type="submit"]').click();assert.equal(await page.locator('#courseError').isVisible(),true,'Missing course gets an inline error');
  await page.locator('.pkt-pick').nth(1).click();assert.equal(await page.locator('input[name="course"]:checked').getAttribute('value'),'CCNA');
  await page.locator('#stName').fill('Portfolio QA');await page.locator('#stEmail').fill('qa@example.invalid');await page.locator('#stMsg').fill('Synthetic test only; no message is sent.');
  assert.match(await page.locator('#studentForm').getAttribute('action'),/^mailto:/);
  await page.locator('#studentForm button[type="submit"]').click();
  assert.match(await page.locator('.pkt-delivered').innerText(),/your email app has it/);
  await page.locator('[data-pkt-view="sent"] [data-pkt-go="chooser"]').click();
  await page.locator('[data-pkt-go="institution"]').click();
  await page.locator('#inOrg').fill('Example Academy');await page.locator('#inEmail').fill('qa@example.invalid');await page.locator('#inMsg').fill('Synthetic test only.');
  await page.locator('#institutionForm button[type="submit"]').click();
  await page.locator('[data-pkt-view="sent"] [data-pkt-go="chooser"]').click();
  await page.locator('[data-pkt-go="research"]').click();
  await page.locator('#reTopic').fill('Forgotten Networks data');await page.locator('#reEmail').fill('qa@example.invalid');await page.locator('#reMsg').fill('Synthetic test only.');
  await page.locator('#researchForm button[type="submit"]').click();
  const subjects=await page.evaluate(()=>window.__mail.map(u=>new URL(u).searchParams.get('subject')));
  assert.deepEqual(subjects,['[Student · CCNA] Course question from Portfolio QA','[Institution] Example Academy','[Research] Forgotten Networks data'],'Captured mailto subjects: '+JSON.stringify(subjects));
  assert.match(await page.locator('#pktClock').innerText(),/Diyathalawa — \w{3} \d{2}:\d{2} \(Asia\/Colombo\)/);
  assert.equal(await page.locator('.pkt-port').count(),3);
  console.log('Directory, pagination, combined filters, details, CSV, sort, responsive widths and theme passed.');
  const normal=await browser.newContext({reducedMotion:'no-preference',viewport:{width:1440,height:900}}),motion=await normal.newPage(),errors=[];motion.on('pageerror',error=>errors.push(error.message));
  await motion.route('https://**',r=>r.abort());
  await motion.goto(process.env.PORTFOLIO_URL||'http://127.0.0.1:8000/');
  await motion.waitForFunction(()=>document.getElementById('terminalBody').classList.contains('terminal-animate'));
  assert.equal(await motion.locator('#typedName .terminal-typed').getAttribute('aria-hidden'),'true');
  assert.equal(await motion.locator('#typedRole .terminal-typed').getAttribute('aria-hidden'),'true');
  assert.equal(await motion.locator('#typedName .terminal-source').textContent(),'indrajith — teacher, builder, researcher');
  await motion.locator('#badges').scrollIntoViewIfNeeded();
  await motion.waitForFunction(()=>document.getElementById('badges').classList.contains('sec-motion-in'));
  assert.equal(await motion.locator('#badges .cc').count(),8);
  await motion.waitForFunction(()=>document.querySelectorAll('.packet-trace__node').length===document.querySelectorAll('main section[id], .hero[id]').length+1 /* + footer destination hop */);
  for(const width of [320,360,375,390,414,430,768,1024,1440,1920]){await motion.setViewportSize({width,height:900});assert.ok(await motion.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`Motion overflow at ${width}px`);}
  await motion.setViewportSize({width:390,height:900});await motion.locator('#navToggle').click();assert.equal(await motion.locator('#navToggle').getAttribute('aria-expanded'),'true');await motion.keyboard.press('Escape');assert.equal(await motion.locator('#navToggle').getAttribute('aria-expanded'),'false');
  await motion.emulateMedia({reducedMotion:'reduce'});await motion.waitForFunction(()=>document.documentElement.dataset.motion==='reduce'&&getComputedStyle(document.getElementById('cmdCursor')).animationName==='none'&&!document.querySelector('.terminal-typed'));assert.equal(await motion.locator('#cmdCursor').evaluate(e=>getComputedStyle(e).animationName),'none');assert.equal(await motion.locator('.terminal-typed').count(),0);assert.deepEqual(errors,[]);
  const mobile=await browser.newContext({reducedMotion:'no-preference',viewport:{width:320,height:640}}),mobilePage=await mobile.newPage();await mobilePage.route('https://**',r=>r.abort());await mobilePage.goto(process.env.PORTFOLIO_URL||'http://127.0.0.1:8000/');assert.ok(!(await mobilePage.locator('#terminalBody').getAttribute('class')).includes('terminal-animate'));await mobilePage.locator('#terminalBody').scrollIntoViewIfNeeded();await mobilePage.waitForFunction(()=>document.getElementById('terminalBody').classList.contains('terminal-animate'));assert.equal(await mobilePage.locator('#typedName .terminal-typed').getAttribute('aria-hidden'),'true');await mobilePage.waitForFunction(()=>document.querySelector('#typedRole .terminal-typed')?.textContent?.length>0);const roleText=await mobilePage.locator('#typedRole .terminal-typed').textContent();assert.ok('courses · lab · tools · films'.startsWith(roleText));await mobilePage.waitForFunction(()=>!document.querySelector('#terminalBody').classList.contains('terminal-animate'));assert.equal(await mobilePage.locator('#typedRole').innerText(),'courses · lab · tools · films');
  const plain=await browser.newContext({javaScriptEnabled:false,viewport:{width:390,height:900}}),fallback=await plain.newPage();await fallback.goto(process.env.PORTFOLIO_URL||'http://127.0.0.1:8000/');assert.equal(await fallback.locator('#typedName').innerText(),'indrajith — teacher, builder, researcher');assert.ok(await fallback.locator('.nav__link').first().isVisible());assert.ok(await fallback.locator('#about .about__copy[data-aos]').isVisible());assert.equal(await fallback.locator('#about .about__copy[data-aos]').evaluate(e=>getComputedStyle(e).opacity),'1');assert.ok(await fallback.locator('#studentForm').isVisible(),'No-JS keeps the plain student form');assert.ok(await fallback.locator('#desc-ccna').isVisible(),'No-JS shows course descriptions');assert.ok(await fallback.locator('.pkt-port').first().isVisible(),'No-JS keeps the ports row');
  console.log('Motion typing, once-only reveals, counters, normal-motion widths, mobile navigation, reduced motion and no-JS fallback passed.');
}finally{await browser.close();}
