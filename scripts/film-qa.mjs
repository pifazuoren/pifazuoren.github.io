/** Real Chrome acceptance against separately built production and Film demo previews. */
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = join(root, 'docs/qa/film');
const productionURL = process.env.FILM_PRODUCTION_URL || 'http://127.0.0.1:4173';
const demoURL = process.env.FILM_DEMO_URL || 'http://127.0.0.1:4174';
const productionDir = resolve(root, process.env.FILM_PRODUCTION_DIR || 'dist');
const demoDir = resolve(root, process.env.FILM_DEMO_DIR || 'dist-film-demo');
const report = { capturedAt: new Date().toISOString(), command: 'node scripts/film-qa.mjs', productionURL, demoURL,
  productionDir, demoDir, status: 'running', browser: '', checks: [], screenshots: [], network: [], limitations: [
    'Demo images are explicitly labeled illustrations, not the user’s scans. Real scan color and photographic quality await user-supplied originals.',
    'Lifecycle teardown uses DOM clicks on existing background controls while inert, explicitly exercising external state changes rather than claiming an available user interaction.',
  ] };
await mkdir(out, { recursive: true });
let browser, currentPage;
const photoWindow = page => page.getByTestId('window-photography');
const content = page => page.getByTestId('content-photography');
const viewer = page => page.getByRole('dialog', { name: 'Film viewer', exact: true });
const currentImage = page => viewer(page).locator('.yarl__slide_current img.yarl__slide_image').first();
const photoButton = (page, photo) => page.getByTestId(`film-photo-${photo.id}`);
const button = (page, name) => viewer(page).getByRole('button', { name, exact: true });
const near = (a, b, tolerance, message) => assert.ok(Math.abs(a - b) <= tolerance, `${message}: ${a} vs ${b}`);
const variants = photo => [photo.colorThumbnail, photo.monochromeThumbnail, photo.display, ...photo.responsive];

async function settle(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    const frames = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await frames();
    await Promise.all(document.getAnimations().filter(a => Number.isFinite(a.effect?.getComputedTiming().endTime)).map(a => a.finished.catch(() => {})));
    await frames();
  });
}

async function screenshot(page, name) {
  await settle(page);
  await page.screenshot({ path: join(out, name), fullPage: false, scale: 'css' });
  report.screenshots.push(name);
}

async function check(ids, name, action) {
  const evidence = await action();
  report.checks.push({ ids, name, status: 'passed', ...(evidence ? { evidence } : {}) });
  console.log(`PASS ${ids.join('/')} ${name}`);
}

async function group(name, action) {
  try { await action(); }
  catch (error) {
    report.checks.push({ ids: [], name, status: 'failed', message: error.message, stack: error.stack });
    console.error(`FAIL ${name}: ${error.message}`);
    if (currentPage && !currentPage.isClosed()) await screenshot(currentPage, `failure-${name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.png`).catch(() => {});
  }
}

async function contextCase(name, width, height, action) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1,
    isMobile: width < 600, hasTouch: width < 600, reducedMotion: 'reduce' });
  const page = await context.newPage();
  currentPage = page;
  page.setDefaultTimeout(10000);
  const network = { name, errors: [], failed: [], deliberateFailures: [], ignoredCancellations: [], imageRequests: [] };
  const expected = new Set();
  page.on('request', request => { if (request.resourceType() === 'image') network.imageRequests.push(request.url()); });
  page.on('pageerror', error => network.errors.push(error.message));
  page.on('console', message => {
    if (message.type() !== 'error') return;
    if (expected.has(message.location().url) && /Failed to load resource/.test(message.text())) return;
    network.errors.push({ message: message.text(), location: message.location() });
  });
  const failed = (url, reason) => {
    const item = { url, reason };
    if (expected.has(url)) network.deliberateFailures.push(item);
    else if (reason === 'net::ERR_ABORTED') network.ignoredCancellations.push(item);
    else network.failed.push(item);
  };
  page.on('requestfailed', request => failed(request.url(), request.failure()?.errorText));
  page.on('response', response => { if (response.status() >= 400) failed(response.url(), response.status()); });
  report.network.push(network);
  try {
    await action(page, expected, network);
    assert.deepEqual(network.errors, [], `${name}: no blocking console errors`);
    assert.deepEqual(network.failed, [], `${name}: no unexpected failed resources`);
  } catch (error) {
    await screenshot(page, `failure-${name}.png`).catch(() => {});
    throw error;
  } finally {
    await context.close();
    currentPage = undefined;
  }
}

async function openPhotography(page, base = demoURL) {
  await page.goto(`${base}/?open=photography`, { waitUntil: 'networkidle' });
  await photoWindow(page).waitFor({ state: 'visible' });
  await page.getByTestId('film-archive').waitFor();
  await settle(page);
  assert.equal(new URL(page.url()).pathname, '/', 'Photography bookmark retains the root route');
}

async function mode(page, value) {
  if (value === 'close-up') {
    await page.getByTestId('icon-macintosh').click();
    await page.locator('.close-up').waitFor();
    await page.getByTestId('close-macintosh').click();
  } else if (value === 'focus') {
    await page.getByRole('button', { name: '放大屏幕', exact: true }).click();
    await page.locator('.focus-mode').waitFor();
  }
  await settle(page);
}

async function layout(page) {
  const data = await content(page).evaluate(el => {
    const finder = document.querySelector('[data-testid="finder-desktop"]');
    const box = finder.getBoundingClientRect();
    const frame = el.getBoundingClientRect();
    const controls = [...el.querySelectorAll('button')].filter(button => button.getBoundingClientRect().height > 0);
    return { viewport: { width: innerWidth, height: innerHeight }, logical: { width: finder.offsetWidth, height: finder.offsetHeight },
      scaleX: box.width / 512, scaleY: box.height / 342, documentOverflow: document.documentElement.scrollWidth - innerWidth,
      overflow: el.scrollWidth - el.clientWidth, cutControls: controls.filter(button => { const b = button.getBoundingClientRect(); return b.left < frame.left - 1 || b.right > frame.right + 1; }).map(button => button.getAttribute('aria-label') || button.textContent),
      mode: document.querySelector('.focus-mode') ? 'focus' : document.querySelector('.close-up') ? 'close-up' : 'overview' };
  });
  assert.deepEqual(data.logical, { width: 512, height: 342 });
  near(data.scaleX, data.scaleY, .0002, 'Finder remains uniformly scaled');
  assert.ok(data.documentOverflow <= 1, 'No horizontal page overflow');
  assert.ok(data.overflow <= 1, 'Photography does not overflow its Finder window horizontally');
  assert.deepEqual(data.cutControls, [], 'Archive controls fit the content width');
  return data;
}

async function openRoll(page, roll) {
  await page.getByTestId(`film-roll-${roll.id}`).click();
  await page.getByTestId('film-contact-sheet').waitFor();
  assert.equal(await page.locator('[data-testid^="film-photo-"]').count(), roll.photos.length, 'Index count matches manifest');
}

async function openPhoto(page, photo) {
  await photoButton(page, photo).click();
  await viewer(page).waitFor();
  await expectPhoto(page, photo);
}

async function expectPhoto(page, photo) {
  const image = currentImage(page);
  await image.waitFor();
  await page.waitForFunction(({ alt }) => {
    const image = document.querySelector('.yarl__slide_current img.yarl__slide_image');
    return image?.alt === alt && image.complete && image.naturalWidth > 0;
  }, { alt: photo.alt });
  // YARL's navigation interval remains 220 ms even when CSS motion is reduced.
  await page.waitForTimeout(240);
  const data = await image.evaluate(el => {
    const bounds = el.getBoundingClientRect();
    const ancestors = []; let node = el;
    while (node) { const style = getComputedStyle(node); ancestors.push({ tag: node.tagName, filter: style.filter, backdropFilter: style.backdropFilter }); node = node.parentElement; }
    return { src: el.currentSrc, alt: el.alt, width: el.naturalWidth, height: el.naturalHeight,
      bounds: { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height }, objectFit: getComputedStyle(el).objectFit, ancestors,
      insideCRT: !!el.closest('.crt-mask,.crt-raster,.finder-scale') };
  });
  const variant = variants(photo).find(v => new URL(data.src).pathname === `/${v.path}`);
  assert.ok(variant && variant.path !== photo.monochromeThumbnail.path, 'Viewer uses a published color variant route');
  const pixels = await page.evaluate(async url => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Image route failed: ${response.status}`);
    const bitmap = await createImageBitmap(await response.blob());
    const dimensions = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return dimensions;
  }, data.src);
  assert.deepEqual(pixels, { width: variant.width, height: variant.height }, 'Actual decoded route dimensions match manifest (independent of srcset density correction)');
  data.pixelDimensions = pixels;
  assert.equal(data.insideCRT, false, 'Viewer is outside the CRT transform and clipping tree');
  assert.ok(data.ancestors.every(node => node.filter === 'none' && node.backdropFilter === 'none'), 'Color viewer has no inherited image filter');
  const text = await viewer(page).innerText();
  if (photo.title) assert.ok(text.includes(photo.title), 'Current title matches photo');
  if (photo.caption) assert.ok(text.includes(photo.caption), 'Current caption matches photo');
  if (photo.frameNo) assert.ok(text.includes(photo.frameNo), 'Current frame label matches photo');
  return data;
}

async function closeViewer(page, escape = false) {
  if (escape) await page.keyboard.press('Escape');
  else await button(page, 'Close viewer').click();
  await viewer(page).waitFor({ state: 'hidden' });
  await settle(page);
  assert.ok(await photoWindow(page).isVisible(), 'Closing viewer retains Photography');
  const state = await page.evaluate(() => ({ inert: document.querySelectorAll('[inert]').length, body: document.body.style.overflow, html: document.documentElement.style.overflow }));
  assert.equal(state.inert, 0, 'Background inert state is removed');
  assert.notEqual(state.body, 'hidden', 'Body scroll lock is removed');
  assert.notEqual(state.html, 'hidden', 'HTML scroll lock is removed');
}

async function controlBounds(page) {
  const viewport = page.viewportSize();
  for (const name of ['Close viewer', 'Previous photo', 'Next photo']) {
    const box = await button(page, name).boundingBox();
    assert.ok(box && box.x >= -.5 && box.y >= -.5 && box.x + box.width <= viewport.width + .5 && box.y + box.height <= viewport.height + .5, `${name} remains within the viewport`);
    assert.ok(box.width >= 40 && box.height >= 40, `${name} offers a usable touch target`);
  }
}

async function swipe(page, from, to) {
  const cdp = await page.context().newCDPSession(page);
  try {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...from, id: 1 }] });
    for (let step = 1; step <= 12; step++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from.x + (to.x - from.x) * step / 12, y: from.y + (to.y - from.y) * step / 12, id: 1 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } finally { await cdp.detach(); }
}

async function filesAt(directory, prefix = '') {
  const files = [];
  for (const entry of await readdir(join(directory, prefix), { withFileTypes: true })) {
    const path = join(prefix, entry.name);
    if (entry.isDirectory()) files.push(...await filesAt(directory, path));
    else files.push(path);
  }
  return files;
}

let production, demo, longRoll, singleRoll;
try {
  await check(['D05', 'D07'], 'Production and demo build artifacts remain separate', async () => {
    production = JSON.parse(await readFile(join(productionDir, 'film/catalog.json'), 'utf8'));
    demo = JSON.parse(await readFile(join(demoDir, 'film/catalog.json'), 'utf8'));
    assert.equal(production.schemaVersion, 1);
    assert.ok(production.rolls.every(roll => roll.provenance === 'user-film' && roll.photos.length > 0));
    assert.equal(demo.rolls.length, 2, 'Separate demo provides exactly two fixture rolls');
    assert.ok(demo.rolls.every(roll => roll.provenance === 'demo-illustration'));
    longRoll = demo.rolls.find(roll => roll.photos.length > 5);
    singleRoll = demo.rolls.find(roll => roll.photos.length === 1);
    assert.ok(longRoll && singleRoll, 'Demo covers long index and single-photo boundaries');
    const files = await filesAt(productionDir);
    const demoPaths = new Set(demo.rolls.flatMap(roll => roll.photos.flatMap(photo => variants(photo).map(variant => variant.path))));
    assert.deepEqual(files.filter(path => demoPaths.has(path) || /(^|\/)(private-film|film-source|film-public|scans)(\/|$)|\.(tiff?|dng|nef|cr2|arw|psd)$/i.test(path)), [], 'Demo derivatives, import templates, and source scans are absent from production');
    const published = new Set(production.rolls.flatMap(roll => roll.photos.flatMap(photo => variants(photo).map(variant => variant.path))));
    assert.deepEqual(new Set(files.filter(path => path.startsWith('film/') && path !== 'film/catalog.json')), published,
      'Production contains exactly the referenced film derivatives');
    return { productionRolls: production.rolls.length, demoRolls: demo.rolls.map(roll => ({ id: roll.id, photos: roll.photos.length })), productionFiles: files.length };
  });
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
  report.browser = browser.version();

  for (const [width, height] of [[1440, 900], [390, 844], [320, 640]]) {
    for (const view of ['overview', 'close-up', 'focus']) {
      for (const [target, base] of [['production', productionURL], ['demo', demoURL]]) {
        const name = `${target}-${width}-${view}`;
        await group(name, () => contextCase(name, width, height, async page => {
          await openPhotography(page, base);
          await mode(page, view);
          if (target === 'production') {
            if (production.rolls.length === 0) await page.getByTestId('film-empty').waitFor();
            else await page.getByTestId(`film-roll-${production.rolls[0].id}`).waitFor();
          }
          else {
            assert.match(await page.getByTestId('film-archive').innerText(), /示例|demo|illustration/i, 'Demo is visibly disclosed');
            if (width === 1440 && view === 'focus') await screenshot(page, 'catalog-1440.png');
            await openRoll(page, longRoll);
          }
          await check(['A10', 'LAYOUT'], name, async () => {
            const result = await layout(page);
            if (target === 'demo' && view !== 'overview') {
              const img = page.locator('.film-thumbnail').first();
              await img.evaluate(el => el.decode());
              result.firstImageVisibleHeight = await img.evaluate(el => {
                const frame = el.closest('.finder-window-content').getBoundingClientRect();
                const rect = el.getBoundingClientRect();
                return Math.min(rect.bottom, frame.bottom, innerHeight) - Math.max(rect.top, frame.top, 0);
              });
              assert.ok(result.firstImageVisibleHeight > 24, 'A visible part of the first image appears without scrolling');
              if (width < 600) {
                const back = await page.getByRole('button', { name: /All rolls$/ }).boundingBox();
                assert.ok(back.height >= 43.5, 'Scaled Finder back button has a 44px touch target');
              }
            }
            return result;
          });
          if (target === 'demo' || view === 'overview') await screenshot(page, `${name}.png`);
          if (target === 'demo' && view === 'focus') {
            await openPhoto(page, longRoll.photos[0]);
            await controlBounds(page);
            await screenshot(page, `viewer-${width}.png`);
            await closeViewer(page, true);
          }
        }));
      }
    }
  }

  await group('desktop-core', () => contextCase('desktop-core', 1440, 900, async (page, _expected, network) => {
    await check(['A01'], 'Finder Photography entry opens catalog, roll, and original color photo', async () => {
      await page.goto(demoURL, { waitUntil: 'networkidle' });
      await page.getByTestId('icon-macintosh').click();
      await settle(page);
      await page.getByTestId('icon-photography').dblclick();
      await page.getByTestId('film-archive').waitFor();
      await mode(page, 'focus');
      await openRoll(page, longRoll);
      assert.equal(network.imageRequests.filter(url => /\/film\/generated\/.*-color-/.test(url)).length, 0, 'Catalog and index do not preload full color photos');
      await openPhoto(page, longRoll.photos[0]);
      await button(page, 'Next photo').click();
      await expectPhoto(page, longRoll.photos[1]);
      await closeViewer(page);
    });
    await check(['A02', 'A04'], 'Middle-index origin survives multiple next photos and Escape', async () => {
      const chassisTop = await page.locator('.homepage').evaluate(el => el.scrollTop);
      await content(page).hover();
      await page.mouse.wheel(0, 180);
      await page.waitForFunction(() => document.querySelector('[data-testid="content-photography"]').scrollTop > 0);
      near(await page.locator('.homepage').evaluate(el => el.scrollTop), chassisTop, 1, 'Index wheel scrolling does not move the chassis');
      const origin = longRoll.photos[Math.floor(longRoll.photos.length / 2)];
      await photoButton(page, origin).scrollIntoViewIfNeeded();
      const before = await content(page).evaluate(el => ({ top: el.scrollTop, maximum: el.scrollHeight - el.clientHeight }));
      assert.ok(before.top > 0 && before.maximum > 40, 'Index is genuinely scrolled');
      await screenshot(page, 'contact-sheet-midroll.png');
      await openPhoto(page, origin);
      const start = longRoll.photos.indexOf(origin);
      await page.keyboard.press('ArrowRight');
      await expectPhoto(page, longRoll.photos[start + 1]);
      await page.keyboard.press('ArrowRight');
      await expectPhoto(page, longRoll.photos[start + 2]);
      assert.notEqual(await page.locator('#root').getAttribute('inert'), null, 'Viewer makes the actual app background inert');
      await closeViewer(page, true);
      assert.ok(await page.locator('.focus-mode').count(), 'Escape does not also leave focus mode');
      near(await content(page).evaluate(el => el.scrollTop), before.top, 1, 'Original index scroll position is restored');
      assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('data-testid')), `film-photo-${origin.id}`, 'Focus returns to the entry photo, not the last viewed photo');
      return before;
    });
    await check(['A03'], 'First, last, and single-photo boundaries do not wrap', async () => {
      await openPhoto(page, longRoll.photos[0]);
      assert.ok(await button(page, 'Previous photo').isDisabled());
      await page.keyboard.press('ArrowLeft');
      await expectPhoto(page, longRoll.photos[0]);
      await closeViewer(page);
      await openPhoto(page, longRoll.photos.at(-1));
      assert.ok(await button(page, 'Next photo').isDisabled());
      await page.keyboard.press('ArrowRight');
      await expectPhoto(page, longRoll.photos.at(-1));
      await closeViewer(page);
      await page.getByRole('button', { name: /All rolls$/ }).click();
      await openRoll(page, singleRoll);
      await openPhoto(page, singleRoll.photos[0]);
      assert.ok(await button(page, 'Previous photo').isDisabled());
      assert.ok(await button(page, 'Next photo').isDisabled());
      await closeViewer(page);
      await page.getByRole('button', { name: /All rolls$/ }).click();
      await openRoll(page, longRoll);
    });
    await check(['A05', 'REGRESSION'], 'Closed viewer releases Finder menus and other-window keyboard movement', async () => {
      await page.getByRole('menuitem', { name: 'Apple', exact: true }).click();
      await page.getByRole('menu', { name: 'Apple menu' }).getByRole('menuitem', { name: 'About Me…', exact: true }).click();
      const title = page.getByTestId('titlebar-about');
      await title.focus();
      const before = await page.getByTestId('window-about').evaluate(el => parseFloat(el.style.left));
      await page.keyboard.press('ArrowRight');
      near(await page.getByTestId('window-about').evaluate(el => parseFloat(el.style.left)), before + 4, .1, 'About consumes its own keyboard move');
      assert.equal(await viewer(page).count(), 0, 'Arrow keys do not reopen or advance a stale viewer');
      await page.getByTestId('close-about').click();
      await page.getByRole('menuitem', { name: 'Edit', exact: true }).click();
      assert.ok((await page.getByRole('menu', { name: 'Edit menu' }).getByRole('menuitem').evaluateAll(nodes => nodes.map(node => node.disabled))).every(Boolean));
      await page.keyboard.press('Escape');
    });
    await check(['A07'], 'Window drag stays distinct from index/photo interaction', async () => {
      const title = await page.getByTestId('titlebar-photography').boundingBox();
      const before = await photoWindow(page).evaluate(el => ({ x: parseFloat(el.style.left), y: parseFloat(el.style.top) }));
      const scale = (await page.getByTestId('finder-desktop').boundingBox()).width / 512;
      await page.mouse.move(title.x + title.width / 2, title.y + title.height / 2);
      await page.mouse.down(); await page.mouse.move(title.x + title.width / 2 + 6 * scale, title.y + title.height / 2 + 4 * scale, { steps: 6 }); await page.mouse.up();
      const moved = await photoWindow(page).evaluate(el => ({ x: parseFloat(el.style.left), y: parseFloat(el.style.top) }));
      assert.ok(moved.x !== before.x || moved.y !== before.y, 'Photography titlebar still moves the window');
      await openPhoto(page, longRoll.photos[0]); await closeViewer(page);
      assert.deepEqual(await photoWindow(page).evaluate(el => ({ x: parseFloat(el.style.left), y: parseFloat(el.style.top) })), moved, 'Opening and closing photos does not drag the Finder window');
      return { before, moved };
    });
    await check(['A08', 'A09'], 'Landscape, portrait, panorama, and long captions retain composition and color', async () => {
      const ratios = photo => photo.display.width / photo.display.height;
      const samples = [longRoll.photos.find(photo => ratios(photo) > 1 && ratios(photo) < 2.2), longRoll.photos.find(photo => ratios(photo) < 1), longRoll.photos.find(photo => ratios(photo) > 2.2)];
      assert.ok(samples.every(Boolean), 'Demo includes all three image orientations');
      const evidence = [];
      const pixelEvidence = await page.evaluate(async paths => {
        const result = [];
        for (const path of paths) {
          const image = await createImageBitmap(await (await fetch(`/${path}`)).blob());
          const canvas = new OffscreenCanvas(image.width, image.height);
          const context = canvas.getContext('2d'); context.drawImage(image, 0, 0);
          const pixels = context.getImageData(0, 0, image.width, image.height).data;
          let binary = true, hasColor = false; const levels = new Set();
          for (let i = 0; i < pixels.length; i += 4) {
            const [r, g, b] = [pixels[i], pixels[i + 1], pixels[i + 2]];
            if (r !== g || g !== b) hasColor = true;
            if (r !== g || g !== b || (r !== 0 && r !== 255)) binary = false;
            levels.add(r);
          }
          result.push({ path, binary, hasColor, levels: levels.size }); image.close();
        }
        return result;
      }, [samples[0].monochromeThumbnail.path, samples[0].display.path]);
      assert.ok(pixelEvidence[0].binary && pixelEvidence[0].levels === 2, 'Preview pixels are strictly black and white');
      assert.ok(pixelEvidence[1].hasColor, 'Demo display derivative retains color pixels');
      for (const photo of samples) {
        const thumbnail = photoButton(page, photo).locator('img');
        assert.ok((await thumbnail.getAttribute('src')).endsWith(photo.monochromeThumbnail.path), 'Index uses precomputed monochrome derivative');
        await openPhoto(page, photo);
        const data = await expectPhoto(page, photo);
        near(data.bounds.width / data.bounds.height, ratios(photo), .02, 'Photo is not stretched or cropped');
        assert.ok(data.bounds.x >= -.5 && data.bounds.y >= -.5 && data.bounds.x + data.bounds.width <= 1440.5 && data.bounds.y + data.bounds.height <= 900.5, 'Fit image remains within viewport');
        await controlBounds(page);
        await screenshot(page, `orientation-${photo.id}.png`);
        evidence.push({ id: photo.id, ...data });
        await closeViewer(page);
      }
      return { photos: evidence, pixelEvidence };
    });
    await check(['A06'], 'Owner close and mode changes dispose viewer, listeners, and scroll locks', async () => {
      await openPhoto(page, longRoll.photos[0]);
      await page.getByTestId('close-photography').evaluate(el => el.click());
      await photoWindow(page).waitFor({ state: 'hidden' });
      await viewer(page).waitFor({ state: 'hidden' });
      assert.equal(await page.locator('[inert]').count(), 0);
      await page.getByTestId('icon-photography').dblclick();
      await photoWindow(page).waitFor();
      assert.equal(await viewer(page).count(), 0, 'Reopening Photography does not reopen the viewer');
      await openPhoto(page, longRoll.photos[0]);
      await page.locator('.screen-control:not(.camera-return)').evaluate(el => el.click());
      await viewer(page).waitFor({ state: 'hidden' });
      assert.equal(await page.locator('.focus-mode,.close-up,[inert]').count(), 0, 'Mode transition cleans the modal');
      await mode(page, 'focus');
      assert.equal(await viewer(page).count(), 0, 'Returning to focus does not reopen the viewer');
      await content(page).hover(); await page.mouse.wheel(0, 200);
      await page.waitForFunction(() => document.querySelector('[data-testid="content-photography"]').scrollTop > 0);
      return { trigger: 'DOM click on existing inert background controls for external lifecycle coverage' };
    });
  }));

  await group('mobile-gestures', () => contextCase('mobile-gestures', 390, 844, async page => {
    await openPhotography(page); await mode(page, 'focus'); await openRoll(page, longRoll);
    await check(['A07'], 'Trusted touch swipe and zoom/pan target the color photo', async () => {
      const originalFrame = await photoWindow(page).evaluate(el => ({ x: el.style.left, y: el.style.top }));
      await openPhoto(page, longRoll.photos[0]);
      await swipe(page, { x: 310, y: 390 }, { x: 70, y: 390 });
      await expectPhoto(page, longRoll.photos[1]);
      const before = await currentImage(page).boundingBox();
      await button(page, 'Zoom in').click();
      await page.waitForFunction(width => document.querySelector('.yarl__slide_current img.yarl__slide_image').getBoundingClientRect().width > width * 1.1, before.width);
      const zoomed = await currentImage(page).boundingBox();
      await swipe(page, { x: 170, y: 390 }, { x: 260, y: 420 });
      await expectPhoto(page, longRoll.photos[1]);
      const panned = await currentImage(page).boundingBox();
      assert.ok(Math.abs(panned.x - zoomed.x) > 1 || Math.abs(panned.y - zoomed.y) > 1, 'Zoomed image pans with touch');
      assert.deepEqual(await photoWindow(page).evaluate(el => ({ x: el.style.left, y: el.style.top })), originalFrame);
      await controlBounds(page);
      await screenshot(page, 'mobile-zoom-pan.png');
      await button(page, 'Next photo').click();
      const next = await expectPhoto(page, longRoll.photos[2]);
      assert.ok(next.bounds.width <= 390.5 && next.bounds.height <= 844.5, 'Next photo resets zoom to fit');
      await closeViewer(page);
      return { before, zoomed, panned };
    });
  }));

  await group('caption-scroll', () => contextCase('caption-scroll', 320, 640, async page => {
    const catalog = structuredClone(demo);
    const roll = catalog.rolls.find(item => item.id === longRoll.id);
    const photo = roll.photos[0];
    photo.caption = 'Long caption for the scroll check. '.repeat(42);
    await page.route(`${demoURL}/film/catalog.json`, route => route.fulfill({ json: catalog }));
    await openPhotography(page); await mode(page, 'focus'); await openRoll(page, roll);
    await check(['A07', 'A09'], 'A long caption scrolls independently and resets on navigation', async () => {
      await openPhoto(page, photo);
      const notes = viewer(page).getByRole('region', { name: 'Photo information' });
      assert.ok(await notes.evaluate(el => el.scrollHeight > el.clientHeight));
      await notes.hover();
      await page.mouse.wheel(0, 160);
      await page.waitForFunction(() => document.querySelector('.film-viewer__notes').scrollTop > 0);
      assert.equal(Number(await viewer(page).getAttribute('data-zoom')), 1, 'Caption scrolling does not zoom the photograph');
      await controlBounds(page);
      await button(page, 'Next photo').click();
      await expectPhoto(page, roll.photos[1]);
      assert.equal(await notes.evaluate(el => el.scrollTop), 0);
      await closeViewer(page, true);
    });
  }));

  await group('withdrawn-roll', () => contextCase('withdrawn-roll', 390, 844, async (page, expected) => {
    await openPhotography(page); await mode(page, 'focus'); await openRoll(page, longRoll);
    await check(['A02', 'A06'], 'Reopening Photography reconciles a withdrawn roll with the refreshed catalog', async () => {
      await page.getByTestId('close-photography').click();
      const url = `${demoURL}/film/catalog.json`;
      expected.add(url);
      await page.route(url, route => route.abort());
      await page.getByTestId('icon-macintosh').tap();
      await page.getByTestId('icon-photography').tap();
      await page.getByTestId('film-catalog-error').waitFor();
      await page.unroute(url);
      await page.route(url, route => route.fulfill({ json: { schemaVersion: 1, rolls: [singleRoll] } }));
      await page.getByRole('button', { name: 'Retry archive' }).tap();
      await page.getByTestId(`film-roll-${singleRoll.id}`).waitFor();
      assert.equal(await page.getByTestId(`film-roll-${longRoll.id}`).count(), 0);
      assert.equal(await viewer(page).count(), 0);
    });
  }));

  await group('image-failures', () => contextCase('image-failures', 390, 844, async (page, expected) => {
    const photo = longRoll.photos[0];
    const thumbnailURL = `${demoURL}/${photo.monochromeThumbnail.path}`;
    expected.add(thumbnailURL); await page.route(thumbnailURL, route => route.abort());
    await openPhotography(page); await mode(page, 'focus'); await openRoll(page, longRoll);
    await check(['A10'], 'Failed thumbnail retains a labeled entry and opens its color photo', async () => {
      await photoButton(page, photo).scrollIntoViewIfNeeded();
      await page.waitForFunction(id => /preview|预览|unavailable|失败/i.test(document.querySelector(`[data-testid="film-photo-${id}"]`)?.innerText || ''), photo.id);
      assert.match(await photoButton(page, photo).innerText(), /preview|预览|unavailable|失败/i, 'Thumbnail failure has a comprehensible placeholder');
      await screenshot(page, 'thumbnail-failure-390.png');
      await openPhoto(page, photo); await closeViewer(page);
    });
    await check(['A10'], 'Failed color image offers Retry and an always-available Close', async () => {
      const colorURLs = [...new Set(variants(photo).filter(v => v.path !== photo.monochromeThumbnail.path).map(v => `${demoURL}/${v.path}`))];
      for (const url of colorURLs) { expected.add(url); await page.route(url, route => route.abort()); }
      // New navigation prevents a previously decoded image from masking the injected failure.
      await openPhotography(page); await mode(page, 'focus'); await openRoll(page, longRoll);
      await photoButton(page, photo).click(); await viewer(page).waitFor();
      await button(page, 'Retry photo').waitFor(); await controlBounds(page);
      await screenshot(page, 'color-failure-390.png');
      for (const url of colorURLs) await page.unroute(url);
      await button(page, 'Retry photo').click();
      await expectPhoto(page, photo); await closeViewer(page);
    });
  }));

  await group('catalog-failure', () => contextCase('catalog-failure', 320, 640, async (page, expected) => {
    const url = `${productionURL}/film/catalog.json`;
    expected.add(url); await page.route(url, route => route.abort());
    await openPhotography(page, productionURL); await mode(page, 'focus');
    await check(['A10'], 'Manifest failure recovers through Retry archive to the truthful empty state', async () => {
      await page.getByTestId('film-catalog-error').waitFor();
      await screenshot(page, 'catalog-failure-320.png');
      await page.unroute(url);
      if (production.rolls.length) {
        await page.route(url, route => route.fulfill({ json: { schemaVersion: 1, rolls: [] } }));
      }
      await page.getByRole('button', { name: 'Retry archive', exact: true }).click();
      await page.getByTestId('film-empty').waitFor();
      await page.getByTestId('close-photography').click();
      await photoWindow(page).waitFor({ state: 'hidden' });
    });
  }));
} catch (error) {
  report.checks.push({ ids: [], name: 'QA setup', status: 'failed', message: error.message, stack: error.stack });
  console.error(error);
} finally {
  await browser?.close();
  report.coveredAcceptance = [...new Set(report.checks.filter(check => check.status === 'passed').flatMap(check => check.ids))].sort();
  report.unexecutedAcceptance = Array.from({ length: 10 }, (_, i) => `A${String(i + 1).padStart(2, '0')}`).filter(id => !report.coveredAcceptance.includes(id));
  report.status = report.checks.some(check => check.status === 'failed') || report.unexecutedAcceptance.length ? 'failed' : 'passed';
  await writeFile(join(out, 'browser-report.json'), JSON.stringify(report, null, 2) + '\n');
  if (report.status !== 'passed' || report.unexecutedAcceptance.length) process.exitCode = 1;
  console.log(`Film QA ${report.status}: ${join(out, 'browser-report.json')}`);
}
