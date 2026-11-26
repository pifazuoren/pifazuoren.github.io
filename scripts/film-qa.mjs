/** Real Chrome acceptance against separately built production and Film demo previews. */
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = resolve(root, process.env.FILM_QA_OUT || 'docs/qa/film-design');
const productionURL = process.env.FILM_PRODUCTION_URL || 'http://127.0.0.1:4173';
const demoURL = process.env.FILM_DEMO_URL || 'http://127.0.0.1:4174';
const productionDir = resolve(root, process.env.FILM_PRODUCTION_DIR || 'dist');
const demoDir = resolve(root, process.env.FILM_DEMO_DIR || 'dist-film-demo');
const coverCatalog = JSON.parse(await readFile(join(root, 'src/film/stock-covers.generated.json'), 'utf8'));
const expectedCovers = coverCatalog.covers;
const report = { capturedAt: new Date().toISOString(), command: 'node scripts/film-qa.mjs', phase: 'Film Archive two-column design', outputDirectory: out, productionURL, demoURL,
  productionDir, demoDir, status: 'running', browser: '', checks: [], screenshots: [], network: [], limitations: [
    'The production checks use published scans when available. The separate multi-roll demo exercises navigation and metadata edge cases with illustrations.',
    'Lifecycle teardown uses DOM clicks on existing background controls while inert, explicitly exercising external state changes rather than claiming an available user interaction.',
  ] };
await mkdir(out, { recursive: true });
let browser, currentPage;
const photoWindow = page => page.getByTestId('window-photography');
const content = page => page.getByTestId('content-photography');
const rollList = page => page.getByTestId('film-roll-list');
const detail = page => page.getByTestId('film-roll-detail');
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

async function openThroughDesktop(page, base = demoURL) {
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.getByTestId('icon-macintosh').click();
  await page.locator('.close-up').waitFor();
  await settle(page);
  const icon = page.getByTestId('icon-photography');
  if (page.viewportSize().width < 600) await activate(page, icon);
  else await icon.dblclick();
  await photoWindow(page).waitFor();
  await page.getByTestId('film-archive').waitFor();
  await settle(page);
}

async function mode(page, value) {
  if (value === 'close-up') {
    await page.getByTestId('icon-macintosh').focus();
    await page.getByTestId('icon-macintosh').press('Enter');
    await page.locator('.close-up').waitFor();
    await page.getByTestId('close-macintosh').click();
  } else if (value === 'focus') {
    await page.getByRole('button', { name: '放大屏幕', exact: true }).click();
    await page.locator('.focus-mode').waitFor();
  }
  await settle(page);
}

async function showList(page) {
  if (!await rollList(page).isVisible()) {
    await activate(page, page.getByRole('button', { name: /^(All rolls|Film stocks)$/ }));
  }
}

async function revealEmptyArchive(page) {
  await page.getByTestId('film-empty').waitFor({ state: 'attached' });
  if (!await page.getByTestId('film-empty').isVisible()) {
    const stock = rollList(page).locator('button[aria-label^="Select film stock:"]').first();
    if (await stock.count()) await activate(page, stock);
    else await activate(page, page.getByRole('button', { name: 'Film stocks', exact: true }));
  }
  await page.getByTestId('film-empty').waitFor();
}

async function scrollPair(page) {
  return page.evaluate(() => Object.fromEntries(['film-roll-list', 'film-roll-detail'].map(id => {
    const el = document.querySelector(`[data-testid="${id}"]`);
    return [id, { top: el.scrollTop, maximum: el.scrollHeight - el.clientHeight, left: el.scrollLeft }];
  })));
}

async function wheelPanel(page, locator, delta) {
  const before = await locator.evaluate(el => el.scrollTop);
  await locator.hover();
  await page.mouse.wheel(0, delta);
  await locator.evaluate((el, top) => new Promise((resolve, reject) => {
    let attempts = 0;
    const frame = () => {
      if (Math.abs(el.scrollTop - top) > .5) resolve();
      else if (++attempts > 120) reject(new Error('Native panel wheel did not scroll'));
      else requestAnimationFrame(frame);
    };
    frame();
  }), before);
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

async function filmstripRows(page) {
  const data = await page.getByTestId('film-contact-sheet').evaluate(sheet => {
    const box = sheet.getBoundingClientRect(), style = getComputedStyle(sheet);
    const scale = document.querySelector('[data-testid="finder-desktop"]').getBoundingClientRect().width / 512;
    const cells = [...sheet.querySelectorAll('.film-photo')].map(node => {
      const rect = node.getBoundingClientRect(), style = getComputedStyle(node);
      const bands = ['::before', '::after'].map(pseudo => {
        const band = getComputedStyle(node, pseudo);
        return { width: parseFloat(band.width) * scale, height: parseFloat(band.height) * scale, content: band.content,
          position: band.position, pattern: [band.backgroundImage, band.backgroundSize, band.backgroundRepeat].join('|') };
      });
      return { top: rect.top, bottom: rect.bottom, left: rect.left - box.left, right: rect.right - box.left,
        width: rect.width, background: style.backgroundColor, flow: `${style.display}/${style.flexDirection}`, bands };
    });
    return { width: box.width, background: style.backgroundColor, columnGap: parseFloat(style.columnGap) || 0, cells,
      sheetBands: ['::before', '::after'].map(pseudo => getComputedStyle(sheet, pseudo).content) };
  });
  assert.ok(data.cells.length, 'Filmstrip contains photo frames');
  assert.equal(data.background, 'rgb(255, 255, 255)', 'Row gaps and unused final-row columns stay white');
  assert.equal(data.columnGap, 0, 'Frames join without a column gap');
  assert.ok(data.sheetBands.every(value => value === 'none' || value === 'normal'), 'No sheet-wide bands extend beyond the last frame');
  const rows = [];
  for (const cell of data.cells) {
    if (!rows.length || Math.abs(rows.at(-1).top - cell.top) > .5) rows.push({ top: cell.top, bottom: cell.bottom, frames: 0, width: 0 });
    const row = rows.at(-1);
    near(cell.left, row.width, .5, 'Each row starts at the edge and adjacent frames are continuous');
    near(cell.bottom, row.bottom, .5, 'Frames share the upper and lower row edges');
    near(cell.width, data.cells[0].width, .1, 'Equal frame widths preserve the same perforation pitch');
    assert.equal(cell.background, 'rgb(0, 0, 0)');
    assert.equal(cell.flow, 'flex/column');
    for (const band of cell.bands) {
      assert.ok(band.height > 0 && !['none', 'normal'].includes(band.content), 'Every frame has both perforation bands');
      assert.equal(band.position, 'static', 'Upper and lower bands participate in frame layout');
      near(band.width, cell.width, .5, 'Both bands span their frame width');
      assert.match(band.pattern, /linear-gradient.*repeat-x/);
      assert.equal(band.pattern, data.cells[0].bands[0].pattern, 'Both bands use the same pattern and pitch on every frame');
    }
    row.width = cell.right; row.frames++;
  }
  rows.forEach((row, index) => {
    row.unusedWidth = data.width - row.width;
    if (index < rows.length - 1) { near(row.unusedWidth, 0, .5, 'Nonfinal rows fill the strip'); assert.ok(rows[index + 1].top > row.bottom, 'Each layout row has a separate white gap'); }
  });
  return { photos: data.cells.length, rows };
}

async function openRoll(page, roll) {
  if (!await page.getByTestId(`film-roll-${roll.id}`).isVisible()) {
    await activate(page, page.getByRole('button', { name: 'All rolls', exact: true }));
  }
  await activate(page, page.getByTestId(`film-roll-${roll.id}`));
  await page.getByTestId('film-contact-sheet').waitFor();
  assert.equal(await page.locator('button[data-testid^="film-photo-"]').count(), roll.photos.length, 'Index count matches manifest');
  assert.equal(await page.getByTestId(`film-roll-${roll.id}`).getAttribute('aria-pressed'), 'true', 'Chosen roll is explicitly selected');
}

async function activate(page, locator) {
  await locator.scrollIntoViewIfNeeded();
  const bounds = await locator.boundingBox();
  const point = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
  assert.ok(await locator.evaluate((el, point) => el.contains(document.elementFromPoint(point.x, point.y)), point), 'The visible control is the real hit target');
  if (page.viewportSize().width < 600) await page.touchscreen.tap(point.x, point.y);
  else await locator.click();
  return { ...bounds, point };
}

async function openPhoto(page, photo) {
  await activate(page, photoButton(page, photo));
  await viewer(page).waitFor();
  await expectPhoto(page, photo);
}

async function expectPhoto(page, photo) {
  const image = currentImage(page);
  await image.waitFor();
  await page.waitForFunction(({ alt, id }) => {
    const image = document.querySelector('.yarl__slide_current img.yarl__slide_image');
    return document.querySelector('[data-testid="film-viewer"]')?.dataset.photoId === id && image?.alt === alt && image.complete && image.naturalWidth > 0;
  }, { alt: photo.alt, id: photo.id });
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

async function installScrollFixture(page, catalog, sourceRoll, lastRoll) {
  const copies = [];
  const routes = new Map();
  for (let index = 0; index < 8; index++) {
    const roll = structuredClone(sourceRoll);
    const oldId = roll.id;
    roll.id = `qa-roll-${index + 1}`; roll.title = `Browser QA roll ${index + 1}`; roll.archiveNo = `QA-${index + 1}`;
    roll.photos = roll.photos.map(photo => {
      const oldPhotoId = photo.id;
      photo.id = `qa-photo-${index + 1}`;
      for (const variant of variants(photo)) {
        const original = variant.path;
        variant.path = original.replace(`/${oldId}/${oldPhotoId}/`, `/${roll.id}/${photo.id}/`);
        routes.set(variant.path, original);
      }
      return photo;
    });
    if (roll.coverPhotoId) roll.coverPhotoId = roll.photos[0].id;
    copies.push(roll);
  }
  for (const [path, original] of routes) await page.route(`${demoURL}/${path}`, async route => route.fulfill({
    contentType: original.endsWith('.png') ? 'image/png' : 'image/webp', body: await readFile(join(demoDir, original)),
  }));
  const fixture = { ...catalog, rolls: [sourceRoll, ...copies, lastRoll] };
  await page.route(`${demoURL}/film/catalog.json`, route => route.fulfill({ json: fixture }));
  return fixture;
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
    return { productionRolls: production.rolls.length, productionPhotos: production.rolls.reduce((count, roll) => count + roll.photos.length, 0),
      generatedStockCovers: expectedCovers.length, demoRolls: demo.rolls.map(roll => ({ id: roll.id, photos: roll.photos.length })), productionFiles: files.length };
  });
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true,
    ignoreDefaultArgs: ['--hide-scrollbars'] });
  report.browser = browser.version();

  for (const [width, height] of [[1440, 900], [390, 844], [320, 640]]) {
    for (const view of ['overview', 'close-up', 'focus']) {
      for (const [target, base] of [['production', productionURL], ['demo', demoURL]]) {
        const name = `${target}-${width}-${view}`;
        await group(name, () => contextCase(name, width, height, async page => {
          if (view === 'close-up') await openThroughDesktop(page, base);
          else { await openPhotography(page, base); await mode(page, view); }
          if (target === 'production') {
            if (production.rolls.length === 0) {
              await page.getByTestId('film-empty').waitFor({ state: 'attached' });
              if (!await page.getByTestId('film-empty').isVisible()) {
                if (view === 'overview') await screenshot(page, `production-stock-entry-${width}.png`);
              }
              await revealEmptyArchive(page);
            }
            else await openRoll(page, production.rolls[0]);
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
              result.thumbnailRendering = await img.evaluate(el => getComputedStyle(el).imageRendering);
              result.firstImageVisibleHeight = await img.evaluate(el => {
                const frame = el.closest('[data-testid="film-roll-detail"]').getBoundingClientRect();
                const rect = el.getBoundingClientRect();
                return Math.min(rect.bottom, frame.bottom, innerHeight) - Math.max(rect.top, frame.top, 0);
              });
              assert.ok(result.firstImageVisibleHeight > 24, 'A visible part of the first image appears without scrolling');
              if (width < 600) {
                const back = await page.getByRole('button', { name: /All rolls$/ }).boundingBox();
                assert.ok(back.height >= 43.5, 'Scaled Finder back button has a 44px touch target');
              }
            }
            if (await page.getByTestId('film-contact-sheet').count()) {
              result.filmstrip = await filmstripRows(page);
              const activeRoll = target === 'production' ? production.rolls[0] : longRoll;
              assert.equal(await page.getByTestId('film-notes').count(), activeRoll.note?.trim() ? 1 : 0,
                'Only actual roll notes have a Notes section');
            }
            return result;
          });
          await screenshot(page, `${name}.png`);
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

  await group('stock-design', () => contextCase('stock-design', 1440, 900, async (page, _expected, network) => {
    const isolatedEmptyCatalog = production.rolls.length > 0;
    if (isolatedEmptyCatalog) await page.route(`${productionURL}/film/catalog.json`, route => route.fulfill({ json: { schemaVersion: 1, rolls: [] } }));
    await openPhotography(page, productionURL); await mode(page, 'focus'); await showList(page);
    await check(['DESIGN'], 'Real stock covers, selection, and independent catalog scrolling remain truthful', async () => {
      const covers = rollList(page).getByTestId('film-stock-cover');
      assert.equal(await covers.count(), expectedCovers.length, 'Empty archive presents every entry from the generated packaging map');
      assert.equal(await page.locator('button[data-testid^="film-photo-"]').count(), 0);
      assert.match(await page.getByTestId('film-photo-count').innerText(), /0/);
      const before = await scrollPair(page);
      if (before['film-roll-list'].maximum > before['film-roll-list'].top + 1) await wheelPanel(page, rollList(page), 260);
      const moved = await scrollPair(page);
      if (before['film-roll-list'].maximum > before['film-roll-list'].top + 1) assert.ok(moved['film-roll-list'].top > before['film-roll-list'].top);
      near(moved['film-roll-detail'].top, before['film-roll-detail'].top, 1, 'Left wheel leaves right detail in place');
      const routes = [];
      for (let index = 0; index < await covers.count(); index++) {
        const image = covers.nth(index);
        await image.scrollIntoViewIfNeeded();
        await image.evaluate(el => el.decode());
        const value = await image.evaluate(el => ({ stock: el.dataset.stock, url: el.currentSrc, width: el.naturalWidth, height: el.naturalHeight, filter: getComputedStyle(el).filter }));
        assert.ok(new URL(value.url).pathname.startsWith('/film-stock-covers/'), 'Cover is a real packaged image request');
        const expectedCover = expectedCovers.find(cover => cover.stock === value.stock);
        assert.ok(expectedCover, 'Rendered stock occurs in generated packaging map');
        assert.equal(decodeURI(new URL(value.url).pathname), `/${expectedCover.path}`, 'Rendered stock loads its own mapped cover path');
        assert.deepEqual([value.width, value.height], [expectedCover.width, expectedCover.height], 'Cover dimensions match the generated map');
        assert.equal(value.filter, 'none', 'Cover colors are preserved');
        routes.push(value);
      }
      assert.deepEqual(new Set(routes.map(cover => cover.stock)), new Set(expectedCovers.map(cover => cover.stock)), 'All mapped stock names are represented exactly');
      if (!expectedCovers.length) {
        await revealEmptyArchive(page);
        return { actualPublishedRolls: production.rolls.length, isolatedEmptyCatalog, coverLibrary: 'empty', before, moved, covers: [] };
      }
      const choice = rollList(page).locator('button[aria-label^="Select film stock:"]').last();
      // A wrapped stock label can make its button taller than its cover. Measure from the actual click target.
      await choice.scrollIntoViewIfNeeded();
      const scroll = await rollList(page).evaluate(el => el.scrollTop);
      await activate(page, choice);
      assert.equal(await choice.getAttribute('aria-pressed'), 'true');
      assert.equal(await rollList(page).locator('button[aria-pressed="true"]').count(), 1);
      const selected = await choice.evaluate(el => ({ background: getComputedStyle(el).backgroundColor, color: getComputedStyle(el).color }));
      assert.equal(selected.background, 'rgb(0, 0, 0)', 'Selected stock row has a black background');
      assert.equal(selected.color, 'rgb(255, 255, 255)', 'Selected stock row has white text');
      near(await rollList(page).evaluate(el => el.scrollTop), scroll, 1, 'Selection preserves the list scroll');
      assert.equal(await detail(page).getByTestId('film-stock-cover').count(), 0, 'No duplicate box image in the detail panel');
      assert.ok(routes.every(item => network.imageRequests.includes(item.url)), 'All mapped covers were requested by the real browser');
      await screenshot(page, isolatedEmptyCatalog ? 'fixture-stock-list-scrolled.png' : 'production-stock-list-scrolled.png');
      return { actualPublishedRolls: production.rolls.length, isolatedEmptyCatalog, before, moved, selected, covers: routes };
    });
  }));

  await group('two-scroll-positions', () => contextCase('two-scroll-positions', 1440, 900, async page => {
    await installScrollFixture(page, demo, singleRoll, longRoll);
    await openPhotography(page); await mode(page, 'focus');
    await openRoll(page, longRoll);
    await check(['A02', 'DESIGN'], 'Both nonzero panel positions survive the viewer, and each roll retains its detail position', async () => {
      await wheelPanel(page, detail(page), 160);
      const origin = longRoll.photos[Math.floor(longRoll.photos.length / 2)];
      await photoButton(page, origin).scrollIntoViewIfNeeded();
      const before = await scrollPair(page);
      assert.ok(before['film-roll-list'].top > 0 && before['film-roll-detail'].top > 0, 'Both independent panels are actually scrolled');
      await openPhoto(page, origin); await button(page, 'Next photo').click();
      await expectPhoto(page, longRoll.photos[longRoll.photos.indexOf(origin) + 1]);
      await closeViewer(page);
      const restored = await scrollPair(page);
      for (const id of ['film-roll-list', 'film-roll-detail']) near(restored[id].top, before[id].top, 1, `${id} position restored`);
      assert.equal(await page.evaluate(() => document.activeElement?.dataset.testid), `film-photo-${origin.id}`);
      await openRoll(page, singleRoll); await openRoll(page, longRoll);
      near(await detail(page).evaluate(el => el.scrollTop), before['film-roll-detail'].top, 1, 'Switching rolls restores the original roll detail position');
      return { fixture: 'Isolated intercepted test catalog; production and demo build files are unchanged', before, restored };
    });
  }));

  await group('photography-polish', () => contextCase('photography-polish', 1440, 900, async page => {
    const roll = production.rolls[0] ?? longRoll;
    await openPhotography(page, production.rolls.length ? productionURL : demoURL);
    await mode(page, 'focus'); await openRoll(page, roll);
    await check(['DESIGN', 'A08', 'A09'], 'Large and compact frames preserve composition, while empty descriptions release image space', async () => {
      const row = page.getByTestId(`film-roll-${roll.id}`);
      const sidebarShare = await rollList(page).evaluate(el =>
        el.getBoundingClientRect().width / el.parentElement.getBoundingClientRect().width);
      near(sidebarShare, .25, .01, 'The roll directory occupies a quarter of the two-pane archive');
      const mainLabel = [roll.archiveNo ? `#${roll.archiveNo.replace(/^#/, '')}` : undefined, roll.title].filter(Boolean).join(' ');
      assert.equal(await row.locator('.film-roll__copy strong').innerText(), mainLabel, 'The roll title is the primary list identity');
      assert.equal(await row.locator('.film-roll__copy > span').innerText(), [roll.film?.stock, `${roll.photos.length} 张`].filter(Boolean).join(' · '),
        'List metadata shows stock and the real published image count');
      const sheet = page.getByTestId('film-contact-sheet');
      await page.waitForFunction(() => document.querySelector('[data-testid="film-contact-sheet"]').dataset.columns === '4');
      const frameMetrics = () => sheet.locator('.film-photo').first().evaluate(el => {
        const picture = el.querySelector('.film-photo__image');
        return { logicalHeight: picture.offsetHeight, width: picture.getBoundingClientRect().width,
          height: picture.getBoundingClientRect().height, labelSize: parseFloat(getComputedStyle(el.querySelector('.film-photo__label')).fontSize) };
      });
      const large = await frameMetrics();
      assert.ok(large.logicalHeight >= 64, 'Large frames materially exceed the previous 31px image height');
      assert.ok(large.labelSize < large.logicalHeight / 4, 'Scan labels remain subordinate to the image');
      for (const photo of roll.photos.slice(0, 4)) {
        const img = photoButton(page, photo).locator('img');
        await img.evaluate(el => el.decode());
        const ratio = await img.evaluate(el => { const box = el.getBoundingClientRect(); return box.width / box.height; });
        near(ratio, photo.monochromeThumbnail.width / photo.monochromeThumbnail.height, .02, 'Preview keeps the complete portrait or landscape aspect ratio');
      }
      await filmstripRows(page); await screenshot(page, 'photography-large-four-columns.png');
      await page.getByRole('button', { name: 'Compact thumbnails', exact: true }).click();
      await page.waitForFunction(() => document.querySelector('[data-testid="film-contact-sheet"]').dataset.columns === '6');
      const compact = await frameMetrics();
      assert.ok(compact.logicalHeight > 31 && compact.height < large.height, 'Compact frames stay readable while offering a denser index');
      await filmstripRows(page); await screenshot(page, 'photography-compact-six-columns.png');
      await page.getByRole('button', { name: 'Large thumbnails', exact: true }).click();
      const photo = roll.photos.find(item => !item.title?.trim() && !item.caption?.trim() && !item.shotAt);
      let minimalViewer;
      if (photo && roll.provenance === 'user-film') {
        await openPhoto(page, photo);
        assert.equal(await viewer(page).getByRole('region', { name: 'Photo information' }).count(), 0, 'No empty description region remains');
        minimalViewer = await viewer(page).locator('.film-viewer__footer').evaluate(el => ({ height: el.getBoundingClientRect().height }));
        assert.ok(minimalViewer.height <= 72, 'A captionless photo keeps only the compact navigation footer');
        await controlBounds(page); await screenshot(page, 'photography-viewer-without-caption.png');
        await closeViewer(page);
      }
      return { roll: roll.id, large, compact, minimalViewer };
    });
  }));

  await group('date-and-stock-fallback', () => contextCase('date-and-stock-fallback', 1440, 900, async page => {
    const fixture = structuredClone(demo);
    const roll = fixture.rolls[0];
    roll.film = { ...roll.film, stock: 'Unlisted QA test stock' };
    roll.shootingPeriod = { start: { value: '2026-06', precision: 'month' }, end: { value: '2026-07', precision: 'month' } };
    await page.route(`${demoURL}/film/catalog.json`, route => route.fulfill({ json: fixture }));
    await openPhotography(page); await mode(page, 'focus'); await openRoll(page, roll);
    await check(['DESIGN'], 'Unknown packaging falls back honestly and recorded dates keep their precision', async () => {
      const row = page.getByTestId(`film-roll-${roll.id}`);
      assert.equal(await row.getByTestId('film-stock-cover-generic').count(), 1);
      assert.equal(await row.getByTestId('film-stock-cover').count(), 0);
      assert.ok((await row.innerText()).includes(roll.title));
      assert.ok((await row.innerText()).includes(`${roll.photos.length} 张`));
      assert.ok((await detail(page).innerText()).includes('2026-06–2026-07'));
      assert.doesNotMatch(await detail(page).innerText(), /2026-0[67]-\d\d/, 'Month precision does not invent a day');
      return { fixture: 'Isolated route mock only', period: roll.shootingPeriod, unknownStock: roll.film.stock };
    });
  }));

  for (const width of [390, 320]) await group(`mobile-design-${width}`, () => contextCase(`mobile-design-${width}`, width, width === 390 ? 844 : 640, async page => {
    await openPhotography(page); await mode(page, 'focus'); await openRoll(page, longRoll);
    await check(['DESIGN', 'A07'], `${width}px native taps hit catalog and photo controls`, async () => {
      const toggle = page.getByRole('button', { name: 'All rolls', exact: true });
      const toggleHit = await activate(page, toggle);
      assert.ok(await rollList(page).isVisible());
      const rollHit = await activate(page, page.getByTestId(`film-roll-${singleRoll.id}`));
      assert.equal(await page.getByTestId(`film-roll-${singleRoll.id}`).getAttribute('aria-pressed'), 'true');
      await openRoll(page, longRoll);
      const photoHit = await activate(page, photoButton(page, longRoll.photos[0]));
      await expectPhoto(page, longRoll.photos[0]); await closeViewer(page);
      assert.ok(toggleHit.height >= 40 && rollHit.height >= 40 && photoHit.height >= 40, 'Actual scaled touch targets remain usable');
      await screenshot(page, `mobile-after-touch-${width}.png`);
      return { toggleHit, rollHit, photoHit };
    });
  }));

  await group('reference-composition', () => contextCase('reference-composition', 1440, 1086, async page => {
    await openThroughDesktop(page); await openRoll(page, longRoll);
    await check(['DESIGN', 'A08'], 'Unmodified near view shows the filmstrip and Notes after closing the color viewer', async () => {
      const perforations = await filmstripRows(page);
      assert.equal(await detail(page).getByTestId('film-stock-cover').count(), 0, 'Selected packaging is not duplicated beside the photos');
      assert.match(await page.getByTestId('film-photo-count').innerText(), new RegExp(String(longRoll.photos.length)));
      const notes = page.getByTestId('film-notes');
      assert.ok((await notes.innerText()).includes(longRoll.note), 'Full original Notes text remains available');
      await openPhoto(page, longRoll.photos.at(-1)); await closeViewer(page);
      await detail(page).evaluate(el => { el.scrollTop = 0; });
      await screenshot(page, 'reference-close-up-full-1440x1086.png');
      const shell = await page.locator('.hardware-shell').boundingBox();
      const clip = { x: Math.max(0, shell.x + shell.width * 5 / 520), y: Math.max(0, shell.y + shell.height * 22 / 730),
        width: shell.width * 510 / 520, height: shell.height * 383 / 730 };
      clip.width = Math.min(clip.width, 1440 - clip.x); clip.height = Math.min(clip.height, 1086 - clip.y);
      await page.screenshot({ path: join(out, 'reference-close-up-frame.png'), clip, scale: 'css' });
      report.screenshots.push('reference-close-up-frame.png');
      await detail(page).evaluate(el => {
        const notes = el.querySelector('[data-testid="film-notes"]');
        const port = el.getBoundingClientRect(); const box = notes.getBoundingClientRect();
        const scale = port.height / el.clientHeight;
        el.scrollTop += (box.top - port.top - port.height * .55) / scale;
      });
      await screenshot(page, 'close-up-notes-reading.png');
      return { source: 'Real demo build; no routed fixture or DOM styling changes', clip, perforations };
    });
  }));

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
      await detail(page).hover();
      await page.mouse.wheel(0, 180);
      await page.waitForFunction(() => document.querySelector('[data-testid="film-roll-detail"]').scrollTop > 0);
      near(await page.locator('.homepage').evaluate(el => el.scrollTop), chassisTop, 1, 'Index wheel scrolling does not move the chassis');
      const origin = longRoll.photos[Math.floor(longRoll.photos.length / 2)];
      await photoButton(page, origin).scrollIntoViewIfNeeded();
      const before = await detail(page).evaluate(el => ({ top: el.scrollTop, maximum: el.scrollHeight - el.clientHeight }));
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
      near(await detail(page).evaluate(el => el.scrollTop), before.top, 1, 'Original index scroll position is restored');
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
      await detail(page).hover(); await page.mouse.wheel(0, 200);
      await page.waitForFunction(() => document.querySelector('[data-testid="film-roll-detail"]').scrollTop > 0);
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
      const wheelTop = await notes.evaluate(el => el.scrollTop);
      const area = await notes.boundingBox();
      await swipe(page, { x: area.x + area.width / 2, y: area.y + area.height - 8 }, { x: area.x + area.width / 2, y: area.y + 8 });
      await page.waitForFunction(top => document.querySelector('.film-viewer__notes').scrollTop > top, wheelTop);
      const touchTop = await notes.evaluate(el => el.scrollTop);
      await notes.focus(); await page.keyboard.press('PageDown');
      await page.waitForFunction(top => document.querySelector('.film-viewer__notes').scrollTop > top, touchTop);
      assert.equal(await viewer(page).getAttribute('data-photo-id'), photo.id, 'Caption input does not change the current photo');
      assert.equal(Number(await viewer(page).getAttribute('data-zoom')), 1, 'Caption scrolling does not zoom the photograph');
      await controlBounds(page);
      await button(page, 'Next photo').click();
      await expectPhoto(page, roll.photos[1]);
      assert.equal(await notes.evaluate(el => el.scrollTop), 0);
      await notes.focus(); await page.keyboard.press('ArrowRight');
      await expectPhoto(page, roll.photos[2]);
      assert.ok(await notes.evaluate(el => document.activeElement === el), 'Keyboard navigation from Notes preserves focus in the new description');
      assert.equal(await notes.evaluate(el => el.scrollTop), 0, 'Keyboard navigation also starts the new description at its top');
      await closeViewer(page, true);
    });
  }));

  await group('share-links', () => contextCase('share-links', 1440, 900, async page => {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: demoURL });
    await openPhotography(page); await mode(page, 'focus'); await openRoll(page, longRoll);
    const rollLink = page.getByRole('link', { name: 'Copy roll link' });
    await rollLink.click();
    const sharedRoll = await page.evaluate(() => navigator.clipboard.readText());
    assert.equal(new URL(sharedRoll).searchParams.get('roll'), longRoll.id);
    assert.equal(new URL(sharedRoll).searchParams.has('photo'), false);

    const last = longRoll.photos.at(-1);
    await openPhoto(page, last);
    await viewer(page).getByRole('link', { name: 'Copy photo link' }).click();
    const sharedPhoto = await page.evaluate(() => navigator.clipboard.readText());
    assert.equal(sharedPhoto, page.url());
    assert.equal(new URL(sharedPhoto).searchParams.get('photo'), last.id);
    await page.goto(sharedPhoto);
    await expectPhoto(page, last);
    await button(page, 'Previous photo').click();
    await expectPhoto(page, longRoll.photos.at(-2));
    assert.equal(new URL(page.url()).searchParams.get('photo'), longRoll.photos.at(-2).id);
    await closeViewer(page);
    assert.equal(page.url(), sharedRoll);
    assert.ok(await photoButton(page, last).evaluate(el => el === document.activeElement));
    await page.reload();
    await photoButton(page, last).waitFor({ state: 'attached' });
    assert.equal(await viewer(page).count(), 0);
    await page.goto(sharedRoll + '&photo=removed-scan');
    await page.waitForFunction(() => !new URL(location.href).searchParams.has('photo'));
    assert.equal(await viewer(page).count(), 0);
    await page.getByText('This shared scan is unavailable.', { exact: true }).waitFor();
    await page.getByTestId('close-photography').click();
    await page.waitForFunction(() => !new URL(location.href).searchParams.has('roll'));
    await check(['A06'], 'Copied roll and photo links reopen the correct frame, return to the strip, and survive missing scans', () => ({}));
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
      await page.getByTestId(`film-roll-${singleRoll.id}`).waitFor({ state: 'attached' });
      await openRoll(page, singleRoll);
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
      await revealEmptyArchive(page);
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
