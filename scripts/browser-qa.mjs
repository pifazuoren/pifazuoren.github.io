import { chromium } from 'playwright';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const out = fileURLToPath(new URL('../docs/qa/', import.meta.url));
const geometry = JSON.parse(await readFile(new URL('../src/hardware/geometry.json', import.meta.url), 'utf8'));
await mkdir(out, {recursive: true});
const baseURL = process.env.QA_URL || 'http://127.0.0.1:4173';
const executablePath = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const browser = await chromium.launch({executablePath, headless:true});
const results = {capturedAt: new Date().toISOString(), timezone:'Asia/Shanghai', baseURL, browser:browser.version(), screenshots:[], extraChecks:[]};
try {
  for (const [name,width,height] of [['desktop',1440,900],['laptop',1280,800],['mobile',390,844]]) {
    const context = await browser.newContext({viewport:{width,height}, deviceScaleFactor:1, isMobile:name==='mobile', hasTouch:name==='mobile', reducedMotion:'reduce'});
    const page = await context.newPage();
    const errors=[], failedRequests=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',msg=>{if(msg.type()==='error')errors.push(`${msg.text()} at ${msg.location().url}`);});
    page.on('requestfailed',req=>failedRequests.push({url:req.url(),failure:req.failure()}));
    page.on('response',res=>{if(res.status()>=400)failedRequests.push({url:res.url(),status:res.status()});});
    await page.goto(baseURL,{waitUntil:'networkidle'});
    await page.locator('.hardware-shell').evaluate(img=>img.decode());
    const metrics = await page.evaluate(g=>{
      const box=el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,bottom:r.bottom,right:r.right};};
      const machine=box(document.querySelector('.macintosh'));
      const raster=box(document.querySelector('.crt-raster'));
      const shell=box(document.querySelector('.hardware-shell'));
      const sx=machine.width/g.viewBox.width, sy=machine.height/g.viewBox.height;
      return {viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio},userAgent:navigator.userAgent,machine,raster,shell,scale:{x:sx,y:sy},body:{width:g.body.width*sx,height:g.body.height*sy,ratio:g.body.width*sx/(g.body.height*sy)},clip:getComputedStyle(document.querySelector('.crt-mask')).clipPath,overflow:document.documentElement.scrollWidth>innerWidth,runtimeCanvas:document.querySelectorAll('canvas').length,iframeCount:document.querySelectorAll('iframe').length,documentHeight:document.documentElement.scrollHeight};
    },geometry);
    assert.ok(Math.abs(metrics.scale.x-metrics.scale.y)<.0001,'Hardware scales isotropically');
    assert.ok(Math.abs(metrics.body.ratio-9.6/13.6)<.0001,'Physical envelope ratio');
    assert.ok(Math.abs(metrics.raster.width/metrics.raster.height-512/342)<.0002,'Native raster ratio');
    assert.ok(Math.abs(metrics.raster.x-(metrics.machine.x+geometry.raster.x*metrics.scale.x))<.1,'CRT x aligned');
    assert.ok(Math.abs(metrics.raster.y-(metrics.machine.y+geometry.raster.y*metrics.scale.y))<.1,'CRT y aligned');
    assert.ok(!metrics.overflow,'No horizontal page overflow');
    assert.ok(metrics.machine.bottom<height,'Complete machine fits viewport');
    assert.ok(metrics.clip.startsWith('url('),'CRT shared path clips DOM');
    assert.equal(metrics.runtimeCanvas,0);assert.equal(metrics.iframeCount,0);
    await page.screenshot({path:`${out}${name}-${width}x${height}.png`,fullPage:false,scale:'css'});
    await page.getByRole('button',{name:'显示校准网格'}).click();
    assert.equal(await page.getByRole('button',{name:'隐藏校准网格'}).getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('.crt-raster svg').getAttribute('viewBox'),'0 0 512 342');
    if(name==='desktop') {
      await page.screenshot({path:`${out}desktop-grid-1440x900.png`,fullPage:false,scale:'css'});
      await page.getByRole('link',{name:'实物照片对照'}).click();
      await page.waitForLoadState('networkidle');
      await page.locator('.comparison img').evaluateAll(imgs=>Promise.all(imgs.map(img=>img.decode())));
      await page.screenshot({path:`${out}reference-comparison-1440x900.png`,fullPage:false,scale:'css'});
      for(const url of ['/legacy/index.html','/blog.html','/blog/2026-03-21-desk-notes-opens.html','/TouXiang.png','/wechat.jpg','/rednote.jpg']) {
        const r=await page.request.get(baseURL+url);assert.equal(r.status(),200,`Preserved URL ${url}`);
      }
    }
    assert.deepEqual(errors,[],'No browser console errors');assert.deepEqual(failedRequests,[],'No failed resource requests');
    results.screenshots.push({name,filename:`${name}-${width}x${height}.png`,metrics,errors,failedRequests,gridToggle:'pass'});
    await context.close();
  }
  const context = await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  const page=await context.newPage();await page.goto(baseURL,{waitUntil:'networkidle'});
  await page.getByRole('button',{name:'显示校准网格'}).tap();
  assert.equal(await page.getByRole('button',{name:'隐藏校准网格'}).getAttribute('aria-pressed'),'true');
  await page.screenshot({path:`${out}mobile-grid-dpr2.png`,fullPage:false});
  results.extraChecks.push({check:'Mobile DPR 2 touch + reduced motion',status:'pass'});
  await page.goto(baseURL+'/review.html',{waitUntil:'networkidle'});
  await page.locator('.comparison img').evaluateAll(imgs=>Promise.all(imgs.map(img=>img.decode())));
  const reviewBounds=await page.locator('.macintosh').evaluate(el=>({box:el.getBoundingClientRect().toJSON(),image:el.querySelector('img').getBoundingClientRect().toJSON(),overflow:document.documentElement.scrollWidth>innerWidth}));
  assert.ok(Math.abs(reviewBounds.box.height-reviewBounds.image.height)<.1,'Mobile comparison CRT and shell scale together');
  assert.ok(!reviewBounds.overflow,'Mobile comparison fits width');
  await page.screenshot({path:`${out}mobile-reference-full.png`,fullPage:true,scale:'css'});
  results.extraChecks.push({check:'Mobile reference-page alignment',status:'pass',bounds:reviewBounds});
  await page.route('https://fonts.googleapis.com/**',route=>route.fulfill({status:200,contentType:'text/css',body:''}));
  await page.goto(baseURL+'/?open=about,contact',{waitUntil:'networkidle'});
  assert.ok(page.url().includes('/legacy/index.html?open=about,contact'),'Original deep links preserved');
  assert.equal(await page.locator('#about-toggle').getAttribute('aria-expanded'),'true');
  assert.equal(await page.locator('#contact-toggle').getAttribute('aria-expanded'),'true');
  results.extraChecks.push({check:'Original open query redirects and expands legacy panels',status:'pass',note:'Legacy remote font CSS stubbed for isolated behavior check; original archive files unchanged.'});
  await context.close();
  await writeFile(`${out}browser-report.json`,JSON.stringify(results,null,2)+'\n');
  console.log(JSON.stringify(results,null,2));
} finally {await browser.close();}
