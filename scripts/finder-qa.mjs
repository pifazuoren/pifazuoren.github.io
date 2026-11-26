/**
 * Real-browser acceptance for the approved Finder continuation.
 * Start `npm run preview` separately, then run `node scripts/finder-qa.mjs`.
 * CHROME_PATH and QA_URL may override the local Chrome and preview URL.
 * This exercises user actions against the shipped UI; it does not import reducers.
 */
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const out = process.env.FINDER_QA_OUT || fileURLToPath(new URL('../docs/qa/finder/', import.meta.url));
const baseURL = process.env.QA_URL || 'http://127.0.0.1:4173';
const executablePath = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const report = { capturedAt: new Date().toISOString(), timezone: 'Asia/Shanghai', baseURL, status: 'running', browser: '', viewports: [], zoomScenarios: [], checks: [] };
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ executablePath, headless: true });
report.browser = browser.version();
let currentPage;

const desktop = page => page.getByTestId('finder-desktop');
const windowFor = (page, id) => page.getByTestId(`window-${id}`);
const iconFor = (page, id) => page.getByTestId(`icon-${id}`);
const contentFor = (page, id) => page.getByTestId(`content-${id}`);
const closeFor = (page, id) => page.getByTestId(`close-${id}`);
const titleFor = (page, id) => page.getByTestId(`titlebar-${id}`);
const near = (actual, expected, tolerance, label) => assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: ${actual} vs ${expected}`);

async function check(name, action) {
  await action();
  report.checks.push({ name, status: 'pass' });
  console.log(`PASS ${name}`);
}

async function settle(page) {
  await desktop(page).waitFor({ state: 'visible' });
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map(image => image.decode()));
    const frames = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await frames();
    // Wait for the real camera animation rather than hard-coding its duration.
    const cameraAnimations = document.getAnimations().filter(animation => {
      const target = animation.effect?.target;
      return target instanceof Element && target.closest('.homepage') && Number.isFinite(animation.effect.getComputedTiming().endTime);
    });
    await Promise.all(cameraAnimations.map(animation => animation.finished.catch(() => {})));
    await frames();
  });
}

async function shown(page, id) {
  await windowFor(page, id).waitFor({ state: 'visible' });
}

async function hidden(page, id) {
  await windowFor(page, id).waitFor({ state: 'hidden' });
}

async function openReadingNote(page) {
  const notes = contentFor(page, 'notes');
  if (!await notes.locator('.note-document').count()) {
    await notes.getByRole('link', { name: 'Desk Notes Opens', exact: true })[page.viewportSize().width < 600 ? 'tap' : 'click']();
  }
  await notes.locator('.note-document').waitFor();
}

async function metrics(page) {
  return desktop(page).evaluate(el => {
    const box = node => {
      const { x, y, width, height, right, bottom } = node.getBoundingClientRect();
      return { x, y, width, height, right, bottom };
    };
    const r = box(el);
    const raster = box(document.querySelector('[data-testid="crt-raster"]'));
    return {
      viewport: { width: innerWidth, height: innerHeight, dpr: devicePixelRatio },
      userAgent: navigator.userAgent,
      logical: { width: el.offsetWidth, height: el.offsetHeight },
      desktop: r,
      raster,
      scale: { x: r.width / 512, y: r.height / 342 },
      focused: !!document.querySelector('.focus-mode'),
      closeUp: !!document.querySelector('.close-up'),
      overflow: document.documentElement.scrollWidth > innerWidth,
      canvasCount: document.querySelectorAll('canvas').length,
      iframeCount: document.querySelectorAll('iframe').length,
    };
  });
}

async function assertGeometry(page) {
  const m = await metrics(page);
  assert.deepEqual(m.logical, { width: 512, height: 342 }, 'Finder keeps its native logical coordinate space');
  near(m.scale.x, m.scale.y, .0002, 'Finder scales uniformly');
  near(m.desktop.x, m.raster.x, .15, 'Desktop aligns with CRT x');
  near(m.desktop.y, m.raster.y, .15, 'Desktop aligns with CRT y');
  near(m.desktop.width, m.raster.width, .2, 'Desktop fills CRT width');
  near(m.desktop.height, m.raster.height, .2, 'Desktop fills CRT height');
  assert.ok(!m.overflow, 'No horizontal page overflow');
  assert.equal(m.canvasCount, 0, 'No runtime canvas');
  assert.equal(m.iframeCount, 0, 'No emulator iframe');
  return m;
}

async function assertMachineOnlyExterior(page) {
  const text = await page.evaluate(() => {
    const finder = document.querySelector('[data-testid="finder-desktop"]');
    const nodes = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const visible = [];
    while (nodes.nextNode()) {
      const node = nodes.currentNode;
      const parent = node.parentElement;
      if (!parent || finder?.contains(parent) || parent.closest('script,style,noscript,svg,[aria-hidden="true"],[hidden]')) continue;
      const value = node.textContent.trim();
      if (!value) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const rect = range.getBoundingClientRect();
      const style = getComputedStyle(parent);
      if (rect.width && rect.height && style.visibility !== 'hidden' && style.display !== 'none') visible.push(value);
    }
    return visible;
  });
  assert.deepEqual(text, [], 'All visible homepage text belongs inside the Finder screen');
  assert.equal(await page.locator('.page-header,.page-footer,.exhibit-copy,.review-controls,figcaption').count(), 0, 'Old exterior labels and controls are removed');
  const control = page.getByRole('button', { name: '放大屏幕', exact: true });
  assert.equal(await control.locator('svg').count(), 1, 'Focus control keeps its compact icon');
  const label = await control.locator('.screen-control-label').evaluate(el => ({ visible: getComputedStyle(el).visibility === 'visible', engaged: el.parentElement.matches(':hover,:focus-visible') }));
  assert.ok(!label.visible || label.engaged, 'Exterior control text is only shown on hover or keyboard focus');
  const machine = await page.getByTestId('macintosh').boundingBox();
  const viewport = page.viewportSize();
  assert.ok(machine.x >= 0 && machine.y >= 0 && machine.x + machine.width <= viewport.width + .5 && machine.y + machine.height <= viewport.height + .5, 'Complete machine fits the viewport');
}

const expectedDiskItems = ['about', 'research', 'projects', 'photography', 'contact', 'notes'];
const originalInterestsText = 'My hobbies include film photography and collecting medals from various countries.';

async function assertWelcomeCursor(page) {
  const cursor = page.getByTestId('finder-welcome');
  assert.ok(await cursor.isVisible(), 'A new visitor sees the small entry cursor');
  assert.equal(await cursor.getAttribute('aria-hidden'), 'true', 'The visual cursor is decorative');
  assert.equal((await cursor.textContent()).trim(), '', 'The entry cue has no visible words');
  const data = await cursor.evaluate(svg => {
    const disk = document.querySelector('[data-testid="icon-macintosh"]');
    const box = node => { const r = node.getBoundingClientRect(); return { x: r.x, y: r.y, right: r.right, bottom: r.bottom, width: r.width }; };
    const tip = new DOMPoint(0, 0).matrixTransform(svg.getScreenCTM());
    const tail = new DOMPoint(10, 22).matrixTransform(svg.getScreenCTM());
    return { bounds: box(svg), image: box(disk.querySelector('svg')), label: box(disk.querySelector('.finder-icon-label')),
      ink: box(svg.querySelector('path:last-child')), tip: { x: tip.x, y: tip.y }, tail: { x: tail.x, y: tail.y },
      pointerEvents: getComputedStyle(svg).pointerEvents, animation: getComputedStyle(svg).animationName,
      reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches, duration: getComputedStyle(svg).animationDuration,
      opacity: Number(getComputedStyle(svg).opacity), iterations: getComputedStyle(svg).animationIterationCount,
      hit: disk.contains(document.elementFromPoint(tip.x + 1, tip.y + 1)),
      description: document.getElementById(disk.getAttribute('aria-describedby'))?.textContent };
  });
  const crt = await desktop(page).boundingBox();
  assert.ok(data.bounds.x >= crt.x && data.bounds.y >= crt.y && data.bounds.right <= crt.x + crt.width && data.bounds.bottom <= crt.y + crt.height, 'Cursor stays inside the CRT');
  assert.ok(data.tip.x > data.image.x && data.tip.x < data.image.right && data.tip.y > data.image.y && data.tip.y < data.image.bottom, 'The upper-left tip rests on the Macintosh disk');
  assert.ok(data.tip.x < data.tail.x && data.tip.y < data.tail.y, 'The arrow points upper-left toward the disk, not away from it');
  assert.ok(data.ink.bottom <= data.label.y + .5, 'The black cursor clears the disk label');
  assert.ok(data.bounds.width >= 7.5, 'Cursor remains legible when the CRT shrinks');
  assert.equal(data.pointerEvents, 'none');
  assert.ok(data.hit, 'Clicks pass through the decorative cursor to the actual disk button');
  if (data.reducedMotion) {
    assert.equal(data.animation, 'none', 'Reduced motion disables the cursor blink');
    assert.equal(data.opacity, 1, 'Reduced motion keeps the cursor fully visible');
  } else {
    assert.equal(data.animation, 'finder-cursor-blink');
    assert.equal(data.duration, '1.4s');
    assert.equal(data.iterations, 'infinite');
  }
  assert.match(data.description, /Enter.*空格.*触屏/, 'The disk keeps an accessible opening instruction');
}

async function assertPlainRootStartup(page) {
  assert.equal(new URL(page.url()).pathname, '/', 'Startup is the plain root page');
  assert.equal(new URL(page.url()).search, '', 'Startup has no open-content parameters');
  assert.equal(await page.locator('.close-up,.focus-mode').count(), 0, 'Fresh plain-root visit shows the complete machine');
  assert.equal(await page.locator('[data-window-id]:not([hidden])').count(), 0, 'Fresh startup does not pre-open a window');
  await assertMachineOnlyExterior(page);
  await assertWelcomeCursor(page);
}

async function assertSixDiskItems(page) {
  await shown(page, 'macintosh');
  const items = contentFor(page, 'macintosh').locator('[data-testid^="icon-"]');
  const actual = await items.evaluateAll(nodes => nodes.map(node => node.dataset.testid.replace('icon-', '')).sort());
  assert.deepEqual(actual, [...expectedDiskItems].sort(), 'Macintosh contains exactly the six supported homepage items');
  assert.equal(await windowFor(page, 'macintosh').count(), 1, 'Opening the disk does not duplicate its window');
  for (const id of expectedDiskItems) assert.ok(await iconFor(page, id).isVisible(), `Disk item ${id} is visible`);
  assert.equal(await page.getByTestId('finder-welcome').count(), 0, 'First-visit hint leaves no permanent folder message');
  for (const [id, kind] of [['photography', 'film'], ['notes', 'notes']]) {
    const icon = iconFor(page, id).locator('svg');
    assert.equal(await icon.getAttribute('data-icon-kind'), kind, `${id} has its own original pixel icon`);
    assert.equal(await icon.getAttribute('viewBox'), '0 0 32 32', 'File icons share the same pixel grid');
  }
  assert.equal(await windowFor(page, 'macintosh').locator('.finder-window-info:visible').count(), 0, 'Macintosh has no visible status row');
  assert.doesNotMatch(await windowFor(page, 'macintosh').innerText(), /6 items|400K disk|轻点打开|双击打开\s*·\s*Enter/, 'Disk counts, capacity, and opening hints are not displayed');
}

async function assertCloseUp(page, originalMetrics, originalShell) {
  assert.equal(await page.locator('.close-up').count(), 1, 'Disk opening automatically enters chassis close-up');
  assert.equal(await page.locator('.focus-mode').count(), 0, 'Automatic close-up keeps the chassis presentation');
  const m = await assertGeometry(page);
  const shell = await page.locator('.hardware-shell').boundingBox();
  assert.ok(await page.locator('.hardware-shell').isVisible(), 'The SVG chassis remains visible around the enlarged screen');
  const displayRatio = m.desktop.width / originalMetrics.desktop.width;
  const shellRatio = shell.width / originalShell.width;
  assert.ok(displayRatio > 1.05, 'Automatic close-up makes the actual CRT larger');
  near(shellRatio, displayRatio, .01, 'The shell and CRT enlarge together');
  near(shell.width / shell.height, originalShell.width / originalShell.height, .001, 'Chassis proportions remain unchanged');
  assert.ok(m.desktop.x >= -.5 && m.desktop.y >= -.5 && m.desktop.right <= m.viewport.width + .5 && m.desktop.bottom <= m.viewport.height + .5, 'Entire usable Finder remains within the viewport');
  await assertSixDiskItems(page);
  return { ...m, shell, enlargement: displayRatio };
}

async function assertReturnedToFullMachine(page, originalMetrics, desktopHandle) {
  await page.locator('.close-up,.focus-mode').waitFor({ state: 'hidden' });
  await settle(page);
  const m = await assertGeometry(page);
  assert.equal(m.closeUp, false);
  assert.equal(m.focused, false);
  near(m.desktop.width, originalMetrics.desktop.width, .2, 'Returning restores the startup CRT size');
  near(m.desktop.x, originalMetrics.desktop.x, .5, 'Returning restores the startup CRT x');
  near(m.desktop.y, originalMetrics.desktop.y, .5, 'Returning restores the startup CRT y');
  await sameNode(desktop(page), desktopHandle, 'Returning keeps the same Finder node');
  await shown(page, 'macintosh');
  await assertMachineOnlyExterior(page);
  return m;
}

async function save(page, filename) {
  await settle(page);
  await page.screenshot({ path: join(out, filename), fullPage: false, scale: 'css' });
}

async function openMenu(page, name) {
  await page.getByRole('menuitem', { name, exact: true }).click();
  await page.getByRole('menu', { name: `${name} menu`, exact: true }).waitFor({ state: 'visible' });
}

async function frameBox(page, id) {
  const d = await desktop(page).boundingBox();
  const b = await windowFor(page, id).boundingBox();
  assert.ok(d && b, `Visible frame ${id}`);
  const sx = d.width / 512;
  const sy = d.height / 342;
  return { x: (b.x - d.x) / sx, y: (b.y - d.y) / sy, width: b.width / sx, height: b.height / sy, desktop: d, scale: sx };
}

async function dragBy(page, id, dx, dy) {
  const before = await frameBox(page, id);
  const title = await titleFor(page, id).boundingBox();
  const start = { x: title.x + title.width / 2, y: title.y + title.height / 2 };
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + dx * before.scale, start.y + dy * before.scale, { steps: 8 });
  await page.mouse.up();
  const after = await frameBox(page, id);
  near(after.x - before.x, dx, 1, 'Pointer x delta converted into logical pixels');
  near(after.y - before.y, dy, 1, 'Pointer y delta converted into logical pixels');
  return { before, after };
}

async function dragToOutside(page, id, direction) {
  const before = await frameBox(page, id);
  const title = await titleFor(page, id).boundingBox();
  const size = page.viewportSize();
  const target = direction === 'top-left'
    ? { x: Math.max(1, before.desktop.x - 40 * before.scale), y: Math.max(1, before.desktop.y - 40 * before.scale) }
    : { x: Math.min(size.width - 1, before.desktop.x + before.desktop.width + 80 * before.scale), y: Math.min(size.height - 1, before.desktop.y + before.desktop.height + 80 * before.scale) };
  await page.mouse.move(title.x + title.width / 2, title.y + title.height / 2);
  await page.mouse.down();
  await page.mouse.move(target.x, target.y, { steps: 12 });
  await page.mouse.up();
  const frame = await frameBox(page, id);
  assert.ok(frame.x >= -.1 && frame.y >= 19.9 && frame.x + frame.width <= 512.1 && frame.y + frame.height <= 342.1, 'Dragged window remains fully inside desktop below menu');
  if (direction === 'top-left') {
    near(frame.x, 0, .2, 'Left edge clamp');
    near(frame.y, 20, .2, 'Top edge preserves menu');
  } else {
    near(frame.x + frame.width, 512, .2, 'Right edge clamp');
    near(frame.y + frame.height, 342, .2, 'Bottom edge clamp');
  }
  return frame;
}

async function sameNode(locator, handle, label) {
  assert.ok(await locator.evaluate((node, original) => node === original, handle), label);
}

async function closeUpScrollRoundTrip(page, name, entry) {
  const touch = name === 'mobile';
  const cdp = touch ? await page.context().newCDPSession(page) : null;
  const originalDesktop = await desktop(page).elementHandle();
  const viewport = page.viewportSize();
  const read = () => page.locator('.homepage').evaluate(el => {
    const shell = document.querySelector('.hardware-shell').getBoundingClientRect();
    return {
      top: el.scrollTop, maximum: el.scrollHeight - el.clientHeight, left: el.scrollLeft,
      overflowX: getComputedStyle(el).overflowX, overflowY: getComputedStyle(el).overflowY,
      documentLeft: document.scrollingElement.scrollLeft,
      documentOverflow: document.documentElement.scrollWidth > innerWidth + 1,
      // Accepted SVG lower body/base: y=625…698 in the unchanged 520×730 viewBox.
      baseTop: shell.y + shell.height * 625 / 730,
      baseBottom: shell.y + shell.height * 698 / 730,
    };
  });
  const noHorizontal = state => {
    near(state.left, 0, .5, 'Close-up has no horizontal scroll displacement');
    near(state.documentLeft, 0, .5, 'Document has no horizontal scroll displacement');
    assert.equal(state.documentOverflow, false, 'Close-up does not widen the document');
    assert.ok(['hidden', 'clip'].includes(state.overflowX), 'Horizontal chassis overflow stays clipped');
  };
  const input = async (delta, point) => {
    if (cdp) await cdp.send('Input.synthesizeScrollGesture', {
      x: point.x, y: point.y, yDistance: -delta, speed: 600,
      gestureSourceType: 'touch', preventFling: true,
    });
    else {
      await page.mouse.move(point.x, point.y);
      await page.mouse.wheel(0, delta);
    }
  };
  const scrollToEdge = async direction => {
    for (let attempt = 0; attempt < 12; attempt++) {
      const before = await read();
      const remaining = direction > 0 ? before.maximum - before.top : before.top;
      if (remaining <= 1) break;
      // Stay outside the CRT; these are native inputs, never JS scrollTop writes.
      const raster = await page.getByTestId('crt-raster').boundingBox();
      const point = { x: Math.max(4, Math.min(24, raster.x / 2)), y: direction > 0 ? viewport.height - 60 : 60 };
      assert.equal(await page.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)?.closest('[data-testid="finder-desktop"]'), point), false, 'Chassis gesture starts outside Finder');
      await input(direction * Math.min(touch ? 240 : 480, Math.max(80, remaining + 20)), point);
      await page.waitForFunction(top => Math.abs(document.querySelector('.homepage').scrollTop - top) > .5, before.top);
      await settle(page);
    }
    const state = await read();
    near(state.top, direction > 0 ? state.maximum : 0, 1, 'Native input reaches the chassis scroll edge');
    noHorizontal(state);
    return state;
  };
  try {
    await check(`${name}: native ${touch ? 'touch' : 'wheel'} scroll reveals the base and returns to the CRT`, async () => {
      const initial = await read();
      assert.ok(['auto', 'scroll'].includes(initial.overflowY), 'Close-up uses a native vertical scroll container');
      assert.ok(initial.maximum - initial.top > 20, 'Enlarged chassis has reachable content below its initial view');
      noHorizontal(initial);
      near(entry.closeUp.desktop.y + entry.closeUp.desktop.height / 2, viewport.height * .52, 1, 'Initial close-up keeps the CRT centered at 52% viewport height');
      const base = await scrollToEdge(1);
      assert.ok(base.baseTop >= -.5 && base.baseBottom <= viewport.height + .5, 'The entire lower body and base are visible after scrolling');
      await save(page, `${name}-close-up-base-${viewport.width}x${viewport.height}.png`);
      const top = await scrollToEdge(-1);
      await assertCloseUp(page, entry.hardware, entry.originalShell);
      entry.nativeScroll = { input: touch ? 'CDP trusted touch' : 'mouse wheel', initial, base, top };
    });
    await check(`${name}: Notes scrolls before the surrounding chassis while it has room`, async () => {
      await iconFor(page, 'notes')[touch ? 'tap' : 'dblclick']();
      await shown(page, 'notes');
      await openReadingNote(page);
      await settle(page);
      const content = contentFor(page, 'notes');
      const before = await content.evaluate(el => ({ top: el.scrollTop, maximum: el.scrollHeight - el.clientHeight }));
      assert.ok(before.maximum - before.top > 60, 'Notes has inner scroll room');
      const outer = await read();
      const box = await content.boundingBox();
      await input(Math.min(80, box.height / 2), { x: box.x + box.width / 2, y: box.y + box.height - 16 });
      await page.waitForFunction(top => document.querySelector('[data-testid="content-notes"]').scrollTop > top + .5, before.top);
      await settle(page);
      const after = await read();
      near(after.top, outer.top, 1, 'Nested Notes consumes scrolling before the chassis');
      noHorizontal(after);
      entry.nativeScroll.notes = { before, afterTop: await content.evaluate(el => el.scrollTop), outerBefore: outer.top, outerAfter: after.top };
      await closeFor(page, 'notes')[touch ? 'tap' : 'click']();
      await hidden(page, 'notes');
    });
    await check(`${name}: return from a scrolled chassis fits the overview and reopening restores the initial view`, async () => {
      await scrollToEdge(1);
      const control = page.getByRole('button', { name: '返回机身', exact: true });
      const box = await control.boundingBox();
      assert.ok(box.y >= 0 && box.y + box.height <= viewport.height, 'Return control stays within the viewport after scrolling');
      await control[touch ? 'tap' : 'click']();
      await assertReturnedToFullMachine(page, entry.hardware, originalDesktop);
      await activateDisk(page, touch ? 'tap' : 'click');
      await settle(page);
      const reopened = await assertCloseUp(page, entry.hardware, entry.originalShell);
      const scroll = await read();
      near(scroll.top, entry.nativeScroll.initial.top, 1, 'Reopening resets the native scroll anchor');
      near(reopened.desktop.y, entry.closeUp.desktop.y, 1, 'Reopening restores the initial CRT framing');
      await sameNode(desktop(page), originalDesktop, 'Scrolling and reopening retain the same Finder DOM');
      entry.nativeScroll.reopened = scroll;
    });
  } finally {
    await cdp?.detach();
  }
}

async function desktopBehavior(page, entry) {
  await check('Desktop double-click opens Macintosh and genuine About content', async () => {
    await iconFor(page, 'macintosh').dblclick();
    await shown(page, 'macintosh');
    await settle(page);
    assert.equal(await windowFor(page, 'macintosh').getAttribute('aria-label'), 'Macintosh');
    entry.closeUp = await assertCloseUp(page, entry.hardware, entry.originalShell);
    await save(page, 'desktop-close-up-1440x900.png');
    await iconFor(page, 'about').dblclick();
    await shown(page, 'about');
    assert.ok((await contentFor(page, 'about').innerText()).includes('I come from Pudong, Shanghai.'));
    assert.ok((await contentFor(page, 'about').innerText()).includes(originalInterestsText), 'About preserves the original interests paragraph');
  });
  await check('Activating an exposed older titlebar raises it; closing restores the remaining window', async () => {
    const title = await titleFor(page, 'macintosh').boundingBox();
    const m = await metrics(page);
    // The upper three logical pixels stay exposed behind the staggered About window.
    const point = { x: title.x + title.width / 2, y: title.y + 3 * m.scale.y };
    const hit = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('[data-testid]')?.getAttribute('data-testid'), point);
    assert.equal(hit, 'titlebar-macintosh', 'The exposed titlebar is hit at its rendered coordinates');
    await page.mouse.click(point.x, point.y);
    assert.equal(await windowFor(page, 'macintosh').getAttribute('data-active'), 'true', 'Clicking the exposed Macintosh titlebar activates it');
    const z = await page.locator('[data-window-id="macintosh"],[data-window-id="about"]').evaluateAll(nodes => Object.fromEntries(nodes.map(node => [node.dataset.windowId, Number(getComputedStyle(node).zIndex)])));
    assert.ok(z.macintosh > z.about, 'Active Macintosh window is above About');
    await closeFor(page, 'macintosh').click();
    await hidden(page, 'macintosh');
    assert.equal(await windowFor(page, 'about').getAttribute('data-active'), 'true');
    await closeFor(page, 'about').click();
    await hidden(page, 'about');
    await page.waitForFunction(() => document.activeElement?.matches('[data-testid="icon-macintosh"]'));
    assert.equal(await page.locator('[data-window-id]:not([hidden])').count(), 0, 'Last window is closed');
    assert.ok(await iconFor(page, 'macintosh').isVisible(), 'Closing the last window focuses a visible desktop icon');
  });
  await check('File Open/Close and keyboard Enter perform real window actions', async () => {
    await iconFor(page, 'macintosh').dblclick();
    await shown(page, 'macintosh');
    await settle(page);
    await iconFor(page, 'about').click();
    await hidden(page, 'about');
    await openMenu(page, 'File');
    await page.getByRole('menu', { name: 'File menu' }).getByRole('menuitem', { name: 'Open', exact: true }).click();
    await shown(page, 'about');
    await openMenu(page, 'File');
    await page.getByRole('menu', { name: 'File menu' }).getByRole('menuitem', { name: 'Close', exact: true }).click();
    await hidden(page, 'about');
    await iconFor(page, 'about').focus();
    await iconFor(page, 'about').press('Enter');
    await shown(page, 'about');
  });
  await check('Unsupported Edit commands are natively disabled', async () => {
    await openMenu(page, 'Edit');
    const items = page.getByRole('menu', { name: 'Edit menu' }).getByRole('menuitem');
    assert.ok(await items.count() >= 4);
    assert.ok((await items.evaluateAll(nodes => nodes.map(node => node.disabled))).every(Boolean));
    await page.keyboard.press('Escape');
    await page.getByRole('menu', { name: 'Edit menu' }).waitFor({ state: 'hidden' });
  });

  // Preserve this screenshot's historical meaning: full chassis with About open.
  if (await page.locator('.close-up').count()) {
    await page.getByRole('button', { name: '返回机身', exact: true }).click();
    await settle(page);
  }
  await save(page, 'desktop-machine-about-1440x900.png');
  const desktopHandle = await desktop(page).elementHandle();
  const aboutHandle = await windowFor(page, 'about').elementHandle();
  await page.getByRole('button', { name: '放大屏幕', exact: true }).click();
  await page.locator('.focus-mode').waitFor();
  await settle(page);
  await sameNode(desktop(page), desktopHandle, 'Entering focus keeps the original desktop DOM node');
  await sameNode(windowFor(page, 'about'), aboutHandle, 'Entering focus keeps the open About window node');
  entry.focus = await assertGeometry(page);
  await save(page, 'desktop-focus-1440x900.png');
  await closeFor(page, 'about').click();
  await iconFor(page, 'notes').dblclick();
  await shown(page, 'notes');
  await openReadingNote(page);
  const notesHandle = await contentFor(page, 'notes').elementHandle();

  await check('Focus/return preserves the same window and document reading position', async () => {
    const scrollable = await contentFor(page, 'notes').evaluate(el => ({ maximum: el.scrollHeight - el.clientHeight, top: el.scrollTop }));
    assert.ok(scrollable.maximum >= 40, 'Real Desk Notes content scrolls');
    await contentFor(page, 'notes').hover();
    await page.mouse.wheel(0, Math.min(80, scrollable.maximum));
    await page.waitForFunction(before => document.querySelector('[data-testid="content-notes"]').scrollTop > before, scrollable.top);
    const scrollTop = await contentFor(page, 'notes').evaluate(el => el.scrollTop);
    await page.getByRole('button', { name: '返回机身', exact: true }).click();
    await page.locator('.focus-mode').waitFor({ state: 'hidden' });
    await settle(page);
    await sameNode(desktop(page), desktopHandle, 'Returning to hardware keeps the desktop node');
    await sameNode(contentFor(page, 'notes'), notesHandle, 'Returning to hardware keeps the document node');
    near(await contentFor(page, 'notes').evaluate(el => el.scrollTop), scrollTop, 1, 'Hardware mode preserves scroll position');
    await page.getByRole('button', { name: '放大屏幕', exact: true }).click();
    await settle(page);
    near(await contentFor(page, 'notes').evaluate(el => el.scrollTop), scrollTop, 1, 'Re-entering focus preserves scroll position');
    entry.preservedScrollTop = scrollTop;
    await page.getByRole('button', { name: '返回机身', exact: true }).click();
    await settle(page);
  });
  await check('Hardware pointer scaling and all four window boundaries', async () => {
    entry.hardwareDrag = await dragBy(page, 'notes', 12, 10);
    entry.topLeftClamp = await dragToOutside(page, 'notes', 'top-left');
    entry.bottomRightClamp = await dragToOutside(page, 'notes', 'bottom-right');
  });
  await check('Focus pointer scaling, live resize, and Escape return preserve the desktop', async () => {
    await page.getByRole('button', { name: '放大屏幕', exact: true }).click();
    await settle(page);
    entry.focusDrag = await dragBy(page, 'notes', -15, -10);
    const before = await frameBox(page, 'notes');
    await page.setViewportSize({ width: 1000, height: 760 });
    await settle(page);
    const after = await frameBox(page, 'notes');
    near(after.x, before.x, .2, 'Viewport resize preserves logical window x');
    near(after.y, before.y, .2, 'Viewport resize preserves logical window y');
    await sameNode(desktop(page), desktopHandle, 'Resize keeps the desktop node');
    await page.setViewportSize({ width: 1440, height: 900 });
    await settle(page);
    await page.keyboard.press('Escape');
    await page.locator('.focus-mode').waitFor({ state: 'hidden' });
    await sameNode(desktop(page), desktopHandle, 'Escape returns to the same hardware desktop');
    await assertGeometry(page);
  });
}

async function mobileReadingRoundTrip(page) {
  await iconFor(page, 'notes').tap();
  await shown(page, 'notes');
  await openReadingNote(page);
  await settle(page);
  const content = contentFor(page, 'notes');
  const handle = await content.elementHandle();
  const reading = () => content.evaluate(el => {
    const maximum = Math.max(0, el.scrollHeight - el.clientHeight);
    return { top: el.scrollTop, maximum, progress: maximum ? el.scrollTop / maximum : 0 };
  });
  const positions = [];
  for (const [name, progress] of [['bottom', 1], ['middle', .45]]) {
    // Establish a real scroll position, then exercise both actual touch controls.
    // No state hook or reducer is imported: assertions observe the rendered document.
    assert.ok((await reading()).maximum > 40, 'Mobile focus Notes has genuine overflow');
    await content.evaluate((el, fraction) => { el.scrollTop = (el.scrollHeight - el.clientHeight) * fraction; }, progress);
    await settle(page);
    const before = await reading();
    near(before.progress, progress, .01, `Mobile Notes ${name} starting position`);
    await page.getByRole('button', { name: '返回机身', exact: true }).tap();
    await page.locator('.focus-mode').waitFor({ state: 'hidden' });
    await settle(page);
    await sameNode(content, handle, `Mobile Notes ${name} keeps document node in hardware`);
    const hardware = await reading();
    assert.ok(hardware.maximum > 0, 'Notes remains scrollable at hardware type size');
    near(hardware.progress, before.progress, .02, `Mobile Notes ${name} reading progress after font reflow`);
    await page.getByRole('button', { name: '放大屏幕', exact: true }).tap();
    await page.locator('.focus-mode').waitFor();
    await settle(page);
    await sameNode(content, handle, `Mobile Notes ${name} keeps document node on focus return`);
    const restored = await reading();
    near(restored.progress, before.progress, .02, `Mobile Notes ${name} reading progress on focus return`);
    // Browser scrollTop quantizes in the smaller intermediate layout; allow one
    // such pixel transferred back into the original layout, not a reset/clamp.
    const roundingTolerance = Math.max(2, Math.ceil(before.maximum / hardware.maximum));
    near(restored.top, before.top, roundingTolerance, `Mobile Notes ${name} original-layout scrollTop`);
    positions.push({ name, before, hardware, restored, roundingTolerance });
  }
  await closeFor(page, 'notes').tap();
  await hidden(page, 'notes');
  await closeFor(page, 'macintosh').tap();
  await hidden(page, 'macintosh');
  await page.waitForFunction(() => document.activeElement?.matches('[data-testid="icon-macintosh"]'));
  assert.equal(await page.locator('[data-window-id]:not([hidden])').count(), 0, 'Touch closes the final window');
  assert.ok(await iconFor(page, 'macintosh').isVisible(), 'Touch close returns keyboard focus to visible Macintosh icon');
  report.checks.push({ name: 'Mobile Notes bottom/middle reading survives focus → hardware → focus; final close restores desktop focus', status: 'pass', positions });
}

async function smallerViewportBehavior(page, name, width, height, entry) {
  const touch = name === 'mobile';
  if (touch) await iconFor(page, 'macintosh').tap();
  else await iconFor(page, 'macintosh').dblclick();
  await shown(page, 'macintosh');
  await settle(page);
  entry.closeUp = await assertCloseUp(page, entry.hardware, entry.originalShell);
  await save(page, `${name}-close-up-${width}x${height}.png`);
  if (touch) {
    await page.getByRole('menuitem', { name: 'File', exact: true }).tap();
    await page.getByRole('menu', { name: 'File menu', exact: true }).waitFor();
    await page.getByRole('menuitem', { name: 'View', exact: true }).tap();
    await page.getByRole('menu', { name: 'View menu', exact: true }).waitFor();
    await page.keyboard.press('Escape');
  }
  const desktopHandle = await desktop(page).elementHandle();
  await page.getByRole('button', { name: '放大屏幕', exact: true })[touch ? 'tap' : 'click']();
  await page.locator('.focus-mode').waitFor();
  await settle(page);
  await sameNode(desktop(page), desktopHandle, `${name} focus preserves desktop node`);
  if (touch) await iconFor(page, 'about').tap();
  else { await iconFor(page, 'about').focus(); await iconFor(page, 'about').press('Enter'); }
  await shown(page, 'about');
  const m = await assertGeometry(page);
  await save(page, `${name}-focus-${width}x${height}.png`);
  if (touch) await closeFor(page, 'about').tap();
  else await closeFor(page, 'about').click();
  await hidden(page, 'about');
  if (touch) await mobileReadingRoundTrip(page);
  if (touch) await page.getByRole('button', { name: '返回机身', exact: true }).tap();
  else await page.keyboard.press('Escape');
  await page.locator('.focus-mode').waitFor({ state: 'hidden' });
  await sameNode(desktop(page), desktopHandle, `${name} return preserves desktop node`);
  report.checks.push({ name: `${name}: ${touch ? 'single-touch' : 'keyboard'} open, close and focus return`, status: 'pass' });
  return m;
}

async function activateDisk(page, method) {
  const disk = iconFor(page, 'macintosh');
  if (method === 'Enter') { await disk.focus(); await disk.press('Enter'); }
  else await disk[method]();
  await shown(page, 'macintosh');
  await page.locator('.close-up').waitFor();
}

async function zoomInputAndMotionRegression() {
  for (const motion of ['no-preference', 'reduce']) {
    for (const method of ['click', 'dblclick', 'Enter', 'tap']) {
      const touch = method === 'tap';
      const viewport = touch ? { width: 390, height: 844 } : { width: 1440, height: 900 };
      const context = await browser.newContext({ viewport, deviceScaleFactor: 1, isMobile: touch, hasTouch: touch, reducedMotion: motion });
      const page = await context.newPage();
      currentPage = page;
      page.setDefaultTimeout(10000);
      const errors = [], failedRequests = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
      page.on('requestfailed', request => failedRequests.push({ url: request.url(), failure: request.failure() }));
      page.on('response', response => { if (response.status() >= 400) failedRequests.push({ url: response.url(), status: response.status() }); });
      const scenario = { method, motion, viewport, errors, failedRequests };
      report.zoomScenarios.push(scenario);
      await page.goto(baseURL, { waitUntil: 'networkidle' });
      await settle(page);
      await assertPlainRootStartup(page);
      if (method === 'click' || touch) {
        scenario.cursorOpacity = await page.getByTestId('finder-welcome').evaluate((svg, reduced) => new Promise(resolve => {
          const values = [], start = performance.now();
          const sample = now => {
            const opacity = Number(getComputedStyle(svg).opacity);
            if (values.at(-1) !== opacity) values.push(opacity);
            if (now - start >= (reduced ? 1500 : 3000) || (!reduced && values.join(',').includes('1,0,1'))) resolve(values);
            else requestAnimationFrame(sample);
          };
          requestAnimationFrame(sample);
        }), motion === 'reduce');
        if (motion === 'reduce') assert.deepEqual(scenario.cursorOpacity, [1], 'Reduced-motion opacity stays visible across a full normal blink period');
        else {
          assert.ok(scenario.cursorOpacity.every(value => value === 0 || value === 1), 'Blink opacity changes in discrete steps');
          assert.ok(scenario.cursorOpacity.join(',').includes('1,0,1'), 'Real rendered opacity completes visible → hidden → visible');
        }
      }
      const initial = await assertGeometry(page);
      const initialShell = await page.locator('.hardware-shell').boundingBox();
      const originalDesktop = await desktop(page).elementHandle();
      await activateDisk(page, method);
      scenario.animations = await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve(document.getAnimations()
        .filter(animation => animation.playState === 'running' && animation.effect?.target instanceof Element && animation.effect.target.closest('.homepage'))
        .map(animation => ({ duration: animation.effect.getTiming().duration, playbackRate: animation.playbackRate }))))));
      if (motion === 'reduce') assert.equal(scenario.animations.length, 0, 'Reduced motion enters close-up without animation');
      else assert.ok(scenario.animations.some(animation => Number(animation.duration) > 0), 'Normal motion uses a real camera transition');
      await settle(page);
      await sameNode(desktop(page), originalDesktop, `${method}/${motion} keeps the original Finder node`);
      scenario.closeUp = await assertCloseUp(page, initial, initialShell);
      if (motion === 'no-preference' && (method === 'click' || touch)) {
        await save(page, `${touch ? 'mobile' : 'desktop'}-close-up-normal-motion-${viewport.width}x${viewport.height}.png`);
      }
      if (method === 'click') {
        await openMenu(page, 'Edit');
        await page.keyboard.press('Escape');
        await page.getByRole('menu', { name: 'Edit menu' }).waitFor({ state: 'hidden' });
        assert.equal(await page.locator('.close-up').count(), 1, 'First Escape closes a menu without leaving close-up');
        await page.keyboard.press('Escape');
        await assertReturnedToFullMachine(page, initial, originalDesktop);
        await activateDisk(page, 'click');
        await settle(page);
        await page.getByRole('button', { name: '放大屏幕', exact: true }).click();
        await page.locator('.focus-mode').waitFor();
        await settle(page);
        assert.equal(await page.locator('.close-up').count(), 0, 'Manual focus and chassis close-up are mutually exclusive');
        await sameNode(desktop(page), originalDesktop, 'Manual focus from close-up retains Finder state');
        await assertSixDiskItems(page);
        await assertGeometry(page);
        await page.keyboard.press('Escape');
        await assertReturnedToFullMachine(page, initial, originalDesktop);
        await activateDisk(page, 'click');
        await settle(page);
      }
      if (method === 'Enter') await page.keyboard.press('Escape');
      else await page.getByRole('button', { name: '返回机身', exact: true })[touch ? 'tap' : 'click']();
      scenario.returned = await assertReturnedToFullMachine(page, initial, originalDesktop);
      await page.reload({ waitUntil: 'networkidle' });
      assert.equal(await page.getByTestId('finder-welcome').count(), 0, 'After opening the disk, a returning visitor sees no blinking cursor');
      assert.deepEqual(errors, [], `${method}/${motion} has no console errors`);
      assert.deepEqual(failedRequests, [], `${method}/${motion} has no failed resources`);
      report.checks.push({ name: `Automatic chassis close-up: ${method}, motion=${motion}, six items, persistent Finder, return`, status: 'pass' });
      console.log(`PASS automatic close-up ${method}, motion=${motion}`);
      await context.close();
      currentPage = undefined;
    }
  }
}

try {
  await check('First-visit Mac cursor, transient enlargement label, and Space opening', async () => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    const page = await context.newPage(); currentPage = page;
    await page.goto(baseURL, { waitUntil: 'networkidle' }); await settle(page);
    const hint = page.getByTestId('finder-welcome');
    await assertWelcomeCursor(page);
    const zoom = page.getByRole('button', { name: '放大屏幕', exact: true });
    assert.equal(await zoom.locator('.screen-control-label').evaluate(el => getComputedStyle(el).visibility), 'hidden');
    await zoom.hover();
    assert.equal(await zoom.locator('.screen-control-label').evaluate(el => getComputedStyle(el).visibility), 'visible');
    await page.mouse.move(0, 0); await page.keyboard.press('Tab');
    assert.ok(await zoom.evaluate(el => el.matches(':focus-visible')));
    assert.equal(await zoom.locator('.screen-control-label').evaluate(el => getComputedStyle(el).visibility), 'visible');
    await iconFor(page, 'macintosh').focus(); await iconFor(page, 'macintosh').press('Space');
    await shown(page, 'macintosh'); await settle(page); await assertSixDiskItems(page);
    assert.equal(await zoom.locator('.screen-control-label').evaluate(el => getComputedStyle(el).visibility), 'hidden', 'Label hides when hover and keyboard focus leave');
    await openMenu(page, 'View');
    await page.getByRole('menuitemradio', { name: 'by Name', exact: true }).click();
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('data-menu')), 'View', 'Changing file view restores menu focus');
    await page.goto(baseURL, { waitUntil: 'networkidle' }); await settle(page);
    assert.equal(await hint.count(), 0, 'Returning visitors no longer see the entry clue');
    await page.evaluate(() => localStorage.removeItem('macintosh-finder-entered'));
    await page.goto(`${baseURL}/?open=unknown`, { waitUntil: 'networkidle' }); await settle(page);
    assert.ok(await hint.isVisible(), 'An invalid deep link still offers the entry clue');
    await page.goto(`${baseURL}/?open=about`, { waitUntil: 'networkidle' }); await settle(page);
    assert.equal(await hint.count(), 0, 'A valid direct link opens without a tutorial');
    await page.goto(baseURL, { waitUntil: 'networkidle' }); await settle(page);
    assert.equal(await hint.count(), 0, 'A direct-link visitor is remembered when returning home');
    await context.close(); currentPage = undefined;
  });
  for (const [name, width, height] of [['desktop', 1440, 900], ['laptop', 1280, 800], ['mobile', 390, 844]]) {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, isMobile: name === 'mobile', hasTouch: name === 'mobile', reducedMotion: 'reduce' });
    const page = await context.newPage();
    currentPage = page;
    page.setDefaultTimeout(10000);
    const errors = [], failedRequests = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(`${message.text()} at ${message.location().url}`); });
    page.on('requestfailed', request => failedRequests.push({ url: request.url(), failure: request.failure() }));
    page.on('response', response => { if (response.status() >= 400) failedRequests.push({ url: response.url(), status: response.status() }); });
    const entry = { name, viewport: { width, height }, errors, failedRequests };
    report.viewports.push(entry);
    await page.goto(baseURL, { waitUntil: 'networkidle' });
    await settle(page);
    entry.hardware = await assertGeometry(page);
    entry.originalShell = await page.locator('.hardware-shell').boundingBox();
    await assertPlainRootStartup(page);
    await save(page, `${name}-machine-${width}x${height}.png`);
    if (name === 'desktop') await desktopBehavior(page, entry);
    else entry.focus = await smallerViewportBehavior(page, name, width, height, entry);

    if (name === 'desktop') {
      await check('Old open parameters and blog alias open the corresponding Finder content', async () => {
        for (const [query, ids] of [['about,contact', ['about', 'contact']], ['notes,wechat,rednote', ['notes', 'wechat', 'rednote']], ['blog,interests', ['notes', 'about']]]) {
          await page.goto(`${baseURL}/?open=${query}`, { waitUntil: 'networkidle' });
          await settle(page);
          assert.equal(new URL(page.url()).pathname, '/', 'Old bookmarks stay in the new homepage');
          for (const id of ids) await shown(page, id);
          if (query.includes('interests')) {
            await hidden(page, 'interests');
            assert.ok((await contentFor(page, 'about').innerText()).includes(originalInterestsText), 'Legacy interests link opens its preserved paragraph in About');
          }
          if (ids.includes('contact')) {
            assert.equal(await contentFor(page, 'contact').locator('a[href="https://github.com/pifazuoren"]').count(), 1);
            assert.equal(await contentFor(page, 'contact').locator('a[href="mailto:lalegebo@gmail.com"]').count(), 1);
          }
        }
      });
    }
    if (name === 'desktop' || name === 'mobile') {
      await page.goto(baseURL, { waitUntil: 'networkidle' });
      await activateDisk(page, name === 'mobile' ? 'tap' : 'click');
      await settle(page);
      await closeUpScrollRoundTrip(page, name, entry);
    }
    assert.deepEqual(errors, [], `${name} has no browser console errors`);
    assert.deepEqual(failedRequests, [], `${name} has no failed page resources`);
    await context.close();
    currentPage = undefined;
  }
  await zoomInputAndMotionRegression();
  report.status = 'passed';
} catch (error) {
  report.status = 'failed';
  report.failure = { message: error.message, stack: error.stack };
  if (currentPage && !currentPage.isClosed()) {
    await currentPage.screenshot({ path: join(out, 'failure.png'), fullPage: false, scale: 'css' }).catch(() => {});
  }
  process.exitCode = 1;
  console.error(error);
} finally {
  await writeFile(join(out, 'browser-report.json'), JSON.stringify(report, null, 2) + '\n');
  await browser.close();
  console.log(`Finder QA ${report.status}: ${join(out, 'browser-report.json')}`);
}
