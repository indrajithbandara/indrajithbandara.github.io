import assert from 'node:assert/strict';
import {chromium,firefox,webkit} from 'playwright';
import {AxeBuilder} from '@axe-core/playwright';
import {mkdirSync} from 'node:fs';
const base=process.env.PORTFOLIO_URL||'http://127.0.0.1:8000/';
mkdirSync('qa-screenshots',{recursive:true});
for(const [name,engine] of Object.entries({chromium,firefox,webkit})){
  const browser=await engine.launch({headless:true});try{
    const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce',ignoreHTTPSErrors:new URL(base).hostname==='127.0.0.1',serviceWorkers:new URL(base).protocol==='https:'&&new URL(base).hostname==='127.0.0.1'?'block':'allow'});try{const page=await context.newPage();page.setDefaultTimeout(30000);page.setDefaultNavigationTimeout(30000);await page.route('https://images.credly.com/**',r=>r.abort());
    for(const path of ['index.html#skills','platform.html#skills']){
      console.log('SKILLS TEST '+name+' '+path);await page.goto(base+path);const target=page.locator('.premium-skills-grid');if(path.startsWith('index'))await page.locator('#premium-skills').evaluate(n=>n.scrollIntoView({block:'start'}));await page.waitForFunction(()=>document.querySelectorAll('.skill-count').length===14&&[...document.querySelectorAll('.skill-count')].every(n=>n.textContent.endsWith('related records')));
      assert.equal(await page.locator('.premium-skill summary').count(),14);await page.locator('.premium-skill summary').first().click();await page.locator('.premium-skill[open] .skill-evidence ul').waitFor({state:'visible'});assert.equal(await page.locator('.skill-accent-line').first().evaluate(e=>getComputedStyle(e).animationName),'none');
      for(const width of [320,360,375,390,414,430,768,1024,1440,1920]){await page.setViewportSize({width,height:900});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`${name} ${path} overflow ${width}`);}
      for(const theme of ['dark','light']){await page.evaluate(t=>window.PortfolioPreferences.setTheme(t),theme);await page.waitForFunction(t=>{const s=getComputedStyle(document.querySelector('.premium-skill'));return s.backgroundColor===(t==='light'?'rgb(255, 255, 255)':'rgb(13, 13, 13)')&&s.color===(t==='light'?'rgb(41, 54, 48)':'rgb(245, 245, 245)');},theme);await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));const axe=await new AxeBuilder({page}).include('.premium-skills-grid').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze();assert.equal(axe.violations.length,0,theme+' '+JSON.stringify(axe.violations.map(x=>({id:x.id,nodes:x.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}))));}
      if(name==='chromium'){await page.evaluate(()=>window.PortfolioPreferences.setTheme('dark'));await page.setViewportSize({width:390,height:844});await target.screenshot({path:`qa-screenshots/${path.startsWith('index')?'homepage':'platform'}-mobile.png`});await page.setViewportSize({width:1440,height:900});await target.screenshot({path:`qa-screenshots/${path.startsWith('index')?'homepage':'platform'}-desktop.png`});}
    }console.log('SKILLS PASS '+name+' — both views, evidence, reduced motion, accessibility, 10 widths');
  }finally{await context.close();}}finally{await browser.close();}
}
