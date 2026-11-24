/** Real-browser music regression; run after building and starting the production preview. */
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

const baseURL = process.env.MUSIC_QA_URL || 'http://127.0.0.1:4173';
const out = process.env.MUSIC_QA_OUT || '/tmp/macintosh-music-qa';
const trackPath = '/audio/gymnopedie-no-1.mp3';
const report = { capturedAt: new Date().toISOString(), command: 'node scripts/music-qa.mjs', baseURL,
  status: 'running', browser: '', checks: [], cases: [], screenshots: [],
  limitations: ['Chrome media decoding, playback state, and the advancing media clock are verified. This is not an audible listening or recording-quality test.'] };
await mkdir(out, { recursive: true });
let browser;
const audio = page => page.getByTestId('site-music');
const toggle = page => page.getByTestId('music-toggle');
const menu = page => page.getByRole('menu', { name: 'Special menu', exact: true });
const textFor = action => `${action} Gymnopédie No. 1`;
const near = (a, b, tolerance, label) => assert.ok(Math.abs(a - b) <= tolerance, `${label}: ${a} vs ${b}`);

async function check(name, action) {
  const evidence = await action();
  report.checks.push({ name, status: 'passed', ...(evidence ? { evidence } : {}) });
  console.log(`PASS ${name}`);
}

async function settle(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await Promise.all(document.getAnimations().filter(a => Number.isFinite(a.effect?.getComputedTiming().endTime)).map(a => a.finished.catch(() => {})));
  });
}

async function snapshot(page, name) {
  await settle(page);
  await page.screenshot({ path: `${out}/${name}`, fullPage: false, scale: 'css' });
  report.screenshots.push(name);
}

async function press(page, locator) {
  if (page.viewportSize().width < 600) await locator.tap();
  else await locator.click();
}

async function openSpecial(page) {
  await press(page, page.getByRole('menuitem', { name: 'Special', exact: true }));
  await menu(page).waitFor();
}

async function state(page) {
  return audio(page).evaluate(el => ({ state: el.dataset.state, paused: el.paused, time: el.currentTime,
    src: el.getAttribute('src'), currentSrc: el.currentSrc, preload: el.preload, loop: el.loop,
    autoplay: el.autoplay, volume: el.volume, muted: el.muted, readyState: el.readyState,
    duration: Number.isFinite(el.duration) ? el.duration : null, error: el.error?.code ?? null }));
}

async function waitState(page, wanted) {
  await page.waitForFunction(wanted => document.querySelector('[data-testid="site-music"]')?.dataset.state === wanted, wanted);
}

async function assertPlaying(page, previousTime = 0) {
  await waitState(page, 'playing');
  await page.waitForFunction(time => {
    const el = document.querySelector('[data-testid="site-music"]');
    return el && !el.paused && el.readyState >= 2 && el.currentTime > time + .2;
  }, previousTime);
  const s = await state(page);
  assert.equal(new URL(s.currentSrc).pathname, trackPath);
  assert.equal(s.error, null);
  assert.ok(s.volume > 0 && s.volume <= 1 && !s.muted, 'Player has an audible configured volume');
  assert.equal(s.loop, true, 'Background track loops');
  assert.equal(await audio(page).count(), 1, 'Only one persistent audio player exists');
  return s;
}

async function uninterrupted(page, before, label) {
  const now = await state(page);
  assert.equal(now.paused, false, `${label}: playback remains running`);
  assert.equal(now.currentSrc, before.currentSrc, `${label}: same media source`);
  assert.ok(now.time >= before.time - .03, `${label}: media clock does not rewind`);
  return now;
}

async function assertSilent(page, requests) {
  await settle(page);
  await page.waitForTimeout(300);
  const s = await state(page);
  assert.equal(s.state, 'idle'); assert.equal(s.paused, true); assert.equal(s.time, 0);
  assert.equal(s.autoplay, false); assert.equal(s.preload, 'none');
  assert.ok(!s.src, 'No source is assigned before the user opts in');
  assert.deepEqual(requests, [], 'Silent startup makes no audio request');
  return s;
}

async function caseFor(name, width, height, action) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1,
    hasTouch: width < 600, isMobile: width < 600, reducedMotion: 'reduce' });
  const page = await context.newPage(); page.setDefaultTimeout(12000);
  const entry = { name, width, height, audioRequests: [], errors: [], failed: [], expectedFailures: [] };
  const faults = new Set(); report.cases.push(entry);
  context.on('request', request => {
    if (request.resourceType() === 'media' || /\.(?:mp3|ogg|wav|m4a)(?:\?|$)/i.test(request.url())) entry.audioRequests.push(request.url());
  });
  const failure = (url, reason) => {
    if (reason === 'net::ERR_ABORTED') return;
    (faults.has(new URL(url).pathname) ? entry.expectedFailures : entry.failed).push({ url, reason });
  };
  context.on('requestfailed', request => failure(request.url(), request.failure()?.errorText));
  context.on('response', response => { if (response.status() >= 400) failure(response.url(), response.status()); });
  context.on('page', tab => {
    tab.on('pageerror', error => entry.errors.push(error.message));
    tab.on('console', message => {
      if (message.type() !== 'error') return;
      const url = message.location().url;
      if (url && faults.has(new URL(url).pathname) && /Failed to load resource/.test(message.text())) return;
      entry.errors.push({ text: message.text(), location: message.location() });
    });
  });
  // The first page precedes the context listener above.
  page.on('pageerror', error => entry.errors.push(error.message));
  page.on('console', message => {
    if (message.type() !== 'error') return;
    const url = message.location().url;
    if (url && faults.has(new URL(url).pathname) && /Failed to load resource/.test(message.text())) return;
    entry.errors.push({ text: message.text(), location: message.location() });
  });
  try {
    await action(page, entry, faults);
    assert.deepEqual(entry.errors, [], `${name}: no JavaScript or unexpected console errors`);
    assert.deepEqual(entry.failed, [], `${name}: all uninjected resource requests succeed`);
  } catch (error) {
    report.checks.push({ name, status: 'failed', message: error.message, stack: error.stack });
    console.error(`FAIL ${name}: ${error.message}`);
    await snapshot(page, `failure-${name}.png`).catch(() => {});
  } finally { await context.close(); }
}

async function inspectCredits(page, name) {
  await openSpecial(page);
  const credits = menu(page).getByRole('menuitem', { name: 'Music credits…', exact: true });
  assert.equal(new URL(await credits.getAttribute('href'), page.url()).pathname, '/audio/credits.html');
  assert.equal(await credits.getAttribute('target'), '_blank');
  if (page.viewportSize().width >= 600) {
    await toggle(page).focus(); await page.keyboard.press('ArrowDown');
    assert.ok(await credits.evaluate(el => el === document.activeElement), 'Arrow navigation reaches the credits link');
  }
  const pending = page.waitForEvent('popup');
  if (page.viewportSize().width >= 600) await page.keyboard.press('Enter');
  else await press(page, credits);
  const popup = await pending; await popup.waitForLoadState('networkidle');
  const text = await popup.locator('body').innerText();
  assert.match(text, /Gymnop[ée]die/i); assert.match(text, /Satie/i);
  assert.ok(text.trim().length > 100, 'Credits contain meaningful track and attribution information');
  assert.equal(new URL(popup.url()).pathname, '/audio/credits.html');
  await snapshot(popup, `credits-${name}.png`); await popup.close();
  return { url: new URL('/audio/credits.html', baseURL).href, title: text.split('\n').find(Boolean) };
}

try {
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true, ignoreDefaultArgs: ['--hide-scrollbars'] });
  report.browser = browser.version();
  await caseFor('desktop', 1440, 900, async (page, entry) => {
    await page.goto(baseURL, { waitUntil: 'networkidle' });
    await check('Desktop startup is silent and makes no audio request', () => assertSilent(page, entry.audioRequests));
    await check('Special explicitly starts the real track; Pause and keyboard Resume preserve position', async () => {
      await openSpecial(page); assert.equal((await toggle(page).innerText()).trim(), textFor('Play'));
      await press(page, toggle(page));
      const playing = await assertPlaying(page);
      await openSpecial(page); assert.equal((await toggle(page).innerText()).trim(), textFor('Pause'));
      await snapshot(page, 'desktop-special-playing.png'); await toggle(page).click(); await waitState(page, 'paused');
      const paused = await state(page); await page.waitForTimeout(350);
      near((await state(page)).time, paused.time, .04, 'Paused clock stays fixed');
      await page.getByRole('menuitem', { name: 'Special', exact: true }).focus();
      await page.keyboard.press('ArrowDown');
      await menu(page).waitFor(); assert.equal((await toggle(page).innerText()).trim(), textFor('Resume'));
      assert.equal(await page.evaluate(() => document.activeElement?.dataset.testid), 'music-toggle');
      await page.keyboard.press('Enter');
      const resumed = await assertPlaying(page, paused.time);
      return { playing, paused, resumed };
    });
    await check('Window actions, camera modes, and Finder shortcuts retain the same playing audio', async () => {
      const original = await audio(page).elementHandle(); const before = await state(page);
      await page.getByTestId('icon-macintosh').click(); await page.locator('.close-up').waitFor(); await settle(page);
      await uninterrupted(page, before, 'Opening Macintosh close-up');
      await page.getByTestId('icon-about').dblclick(); await page.getByTestId('window-about').waitFor();
      await uninterrupted(page, before, 'Opening About');
      await page.getByTestId('titlebar-about').focus();
      const x = await page.getByTestId('window-about').evaluate(el => parseFloat(el.style.left));
      await page.keyboard.press('ArrowRight');
      near(await page.getByTestId('window-about').evaluate(el => parseFloat(el.style.left)), x + 4, .1, 'Finder titlebar keyboard movement still works');
      await page.keyboard.press('Control+w'); await page.getByTestId('window-about').waitFor({ state: 'hidden' });
      await page.getByTestId('icon-notes').dblclick(); await page.getByTestId('window-notes').waitFor();
      await page.getByRole('button', { name: '放大屏幕', exact: true }).click(); await page.locator('.focus-mode').waitFor();
      await uninterrupted(page, before, 'Entering focus mode');
      await openSpecial(page); await page.keyboard.press('Escape');
      await menu(page).waitFor({ state: 'hidden' });
      assert.equal(await page.locator('.focus-mode').count(), 1, 'First Escape only closes Special');
      await page.keyboard.press('Escape'); await page.locator('.focus-mode').waitFor({ state: 'hidden' });
      await uninterrupted(page, before, 'Returning to the chassis');
      assert.ok(await audio(page).evaluate((node, original) => node === original, original), 'Mode switches retain the actual audio element');
      const after = await assertPlaying(page, before.time);
      await page.getByRole('menuitem', { name: 'File', exact: true }).click();
      await page.getByRole('menu', { name: 'File menu' }).getByRole('menuitem', { name: 'Close', exact: true }).click();
      await page.getByTestId('window-notes').waitFor({ state: 'hidden' });
      return { before, after };
    });
    await check('Music credits open safely in another tab while playback continues', async () => {
      const before = await state(page); const credits = await inspectCredits(page, 'desktop');
      await assertPlaying(page, before.time); return credits;
    });
    await check('Refreshing after opt-in returns to silent startup without fetching the track', async () => {
      const previous = entry.audioRequests.length;
      await page.reload({ waitUntil: 'networkidle' });
      return assertSilent(page, entry.audioRequests.slice(previous));
    });
  });

  for (const width of [390, 320]) await caseFor(`touch-${width}`, width, width === 390 ? 844 : 640, async (page, entry) => {
    await page.goto(baseURL, { waitUntil: 'networkidle' });
    await check(`${width}px touch startup remains silent`, () => assertSilent(page, entry.audioRequests));
    await check(`${width}px real touch controls play, pause, and resume across focus mode`, async () => {
      await openSpecial(page); await toggle(page).tap(); await assertPlaying(page);
      await page.getByTestId('icon-macintosh').tap(); await page.locator('.close-up').waitFor(); await settle(page);
      await page.getByRole('button', { name: '放大屏幕', exact: true }).tap(); await page.locator('.focus-mode').waitFor();
      await openSpecial(page); assert.equal((await toggle(page).innerText()).trim(), textFor('Pause'));
      await snapshot(page, `touch-special-${width}.png`); await toggle(page).tap(); await waitState(page, 'paused');
      const paused = await state(page);
      await openSpecial(page); assert.equal((await toggle(page).innerText()).trim(), textFor('Resume'));
      await toggle(page).tap(); const resumed = await assertPlaying(page, paused.time);
      await page.getByRole('button', { name: '返回机身', exact: true }).tap(); await page.locator('.focus-mode').waitFor({ state: 'hidden' });
      await assertPlaying(page, resumed.time);
      return { paused, resumed };
    });
  });

  await caseFor('load-failure', 1440, 900, async (page, entry, faults) => {
    faults.add(trackPath);
    await page.route(`**${trackPath}`, route => route.abort());
    await page.goto(baseURL, { waitUntil: 'networkidle' });
    await check('A failed track remains recoverable through the same Special menu', async () => {
      await assertSilent(page, entry.audioRequests);
      await openSpecial(page); await toggle(page).click(); await waitState(page, 'error');
      await openSpecial(page); assert.equal((await toggle(page).innerText()).trim(), textFor('Retry'));
      assert.ok((await menu(page).innerText()).includes('Music unavailable.'));
      await snapshot(page, 'music-load-failure.png');
      await page.unroute(`**${trackPath}`); await toggle(page).click();
      const recovered = await assertPlaying(page);
      assert.ok(entry.expectedFailures.length > 0, 'A genuine media request failure was injected');
      return recovered;
    });
  });
} catch (error) {
  report.checks.push({ name: 'QA setup', status: 'failed', message: error.message, stack: error.stack });
  console.error(error);
} finally {
  await browser?.close();
  report.status = report.checks.some(item => item.status === 'failed') ? 'failed' : 'passed';
  await writeFile(`${out}/browser-report.json`, JSON.stringify(report, null, 2) + '\n');
  if (report.status === 'failed') process.exitCode = 1;
  console.log(`Music QA ${report.status}: ${out}/browser-report.json`);
}
