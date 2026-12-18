import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {awaitDeployed,instrument,isolateExternal} from './deployed-gate.mjs';
const base='https://indrajithbandara.is-a.dev/'; /* plain URLs only: a ?release= query is a different Fastly cache key and hid CDN staleness */
const files=['index.html','recommendations/index.html','assets/css/recommendations.css','assets/js/recommendations.js','assets/js/motion.js','assets/css/style.css','credentials/index.html','credentials/credentials.css','credentials/credentials.js','credential-directory.json','dashboard-summary.json','platform.html','assets/js/platform.js','assets/js/platform-shell.js','assets/js/platform-data.js','assets/js/preferences.js','assets/js/skills.js','assets/css/platform.css','manifest.webmanifest','sw.js','offline.html'];
const gate=await awaitDeployed(base,{label:'production',extra:files});
if(gate.superseded)process.exit(0);
const browser=await chromium.launch({headless:true});
try{for(const [width,height] of [[390,844],[1440,900]]){
  const context=await browser.newContext({viewport:{width,height},reducedMotion:'no-preference'}),page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));instrument(page,base,'production '+width);await isolateExternal(page);
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.locator('#terminalBody').scrollIntoViewIfNeeded();await page.waitForFunction(()=>document.getElementById('terminalBody').classList.contains('terminal-animate'));
  assert.equal(await page.locator('#typedName .terminal-typed').getAttribute('aria-hidden'),'true');
  await page.locator('#badges').scrollIntoViewIfNeeded();assert.equal(await page.locator('#badges .cc').count(),8);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.goto(base+'credentials/',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>document.querySelector('#cd-status').textContent.includes('of 280 records'));
  assert.equal(await page.locator('.cd-card').count(),18);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.goto(base+'platform.html#credentials',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>document.querySelector('#platform-view').textContent.includes('280 results'));assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.keyboard.press('Control+k');await page.locator('#command-palette').waitFor({state:'visible'});await page.keyboard.press('Escape');await page.locator('#command-palette').waitFor({state:'hidden'});
  assert.deepEqual(errors,[]);console.log('PRODUCTION PASS '+width+'x'+height+' — typing, credential count, platform, palette, no horizontal overflow or JS errors');await context.close();
}}finally{await browser.close();}
