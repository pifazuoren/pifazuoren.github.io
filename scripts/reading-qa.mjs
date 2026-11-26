import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { publishedNotes } from '../src/content/deskNotes.mjs';

const baseURL = process.env.QA_URL || 'http://127.0.0.1:4173';
const output = process.env.READING_QA_OUT || '/tmp/macintosh-reading-qa';
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
await mkdir(output, { recursive: true });
try {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    const context = await browser.newContext({ viewport, reducedMotion: 'reduce', hasTouch: viewport.width < 500, isMobile: viewport.width < 500 });
    const page = await context.newPage();
    const errors = []; page.on('pageerror', error => errors.push(error.message));
    await page.goto(`${baseURL}/?open=notes`);
    await page.getByRole('button', { name: '放大屏幕', exact: true }).click();
    const notes = page.getByTestId('content-notes');
    await notes.getByText(`${publishedNotes.length} ${publishedNotes.length === 1 ? 'entry' : 'entries'}`, { exact: true }).waitFor();
    assert.doesNotMatch(await notes.innerText(), /Photo Roll Template|Short Thought Template/);
    const entry = notes.getByRole('link', { name: 'Desk Notes Opens', exact: true });
    await entry.click();
    await notes.getByRole('heading', { name: 'Desk Notes Opens', exact: true }).waitFor();
    assert.equal(context.pages().length, 1, 'normal entry click reads in the same Finder window');
    assert.ok((await notes.innerText()).includes('One post can be just a paragraph and one image.'));
    assert.equal(await notes.evaluate(el => el.scrollTop), 0, 'article opens at its beginning');
    assert.ok(await notes.getByRole('heading', { name: 'Desk Notes Opens' }).evaluate(el => document.activeElement === el), 'article heading receives keyboard focus');
    await page.screenshot({ path: join(output, `notes-${viewport.width}.png`) });
    const popupPromise = context.waitForEvent('page');
    await notes.getByRole('link', { name: 'Open reading page ↗', exact: true }).click();
    const popup = await popupPromise; await popup.waitForLoadState('domcontentloaded');
    assert.ok(new URL(popup.url()).pathname === '/blog/2026-03-21-desk-notes-opens.html');
    await popup.getByRole('heading', { name: 'Desk Notes Opens' }).waitFor();
    await popup.close();
    await notes.getByRole('button', { name: '← Desk Notes', exact: true }).click();
    await notes.getByText('1 entry', { exact: true }).waitFor();
    assert.ok(await entry.evaluate(el => document.activeElement === el), 'return restores focus to the opened entry');
    await entry.press('Enter');
    await notes.getByRole('heading', { name: 'Desk Notes Opens' }).waitFor();

    for (const prefix of ['', '/legacy']) {
      await page.goto(`${baseURL}${prefix}/blog/2026-03-21-desk-notes-opens.html`);
      await page.getByRole('heading', { name: 'Desk Notes Opens' }).waitFor();
      assert.equal(await page.getByRole('link', { name: 'Home', exact: true }).getAttribute('href'), '/');
      assert.equal(await page.locator('script').count(), 0, 'static reader requires no app bundle');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'reader has no horizontal overflow');
      if (!prefix) await page.screenshot({ path: join(output, `reading-page-${viewport.width}.png`), fullPage: true });
      await page.getByRole('link', { name: 'Home', exact: true }).click();
      await page.getByTestId('finder-desktop').waitFor();
      assert.equal(new URL(page.url()).pathname, '/', 'old article Home returns to the current site');
    }
    await page.goto(`${baseURL}/blog.html`);
    assert.doesNotMatch(await page.locator('main').innerText(), /Photo Roll Template|Short Thought Template/);
    await page.goto(`${baseURL}/blog/2026-03-20-short-thought-template.html`);
    await page.getByRole('heading', { name: 'Short Thought Template' }).waitFor();
    await page.goto(`${baseURL}/?open=notes&note=2026-03-21-desk-notes-opens`);
    await page.getByTestId('content-notes').getByRole('heading', { name: 'Desk Notes Opens' }).waitFor();

    await page.goto(`${baseURL}/?open=research`);
    for (const name of ['Questions', 'Current work', 'Public records']) await page.getByTestId('content-research').getByRole('heading', { name, exact: true }).waitFor();
    await page.goto(`${baseURL}/?open=projects`);
    await page.getByRole('button', { name: '放大屏幕', exact: true }).click();
    await page.getByTestId('content-projects').getByRole('heading', { name: 'A Macintosh for a personal archive' }).waitFor();
    const enclosure = page.getByTestId('content-projects').locator('img').first();
    await enclosure.scrollIntoViewIfNeeded();
    assert.ok(await enclosure.evaluate(async image => { await image.decode(); return image.naturalWidth === 1440; }), 'project uses the real original Phase 1 screenshot');
    const card = page.locator('img[src="/share/macintosh-film-archive.jpg"]');
    await card.scrollIntoViewIfNeeded();
    assert.deepEqual(await card.evaluate(async image => {
      await image.decode();
      return [image.naturalWidth, image.naturalHeight];
    }), [1200, 630], 'project and social previews use the photographed interface');
    assert.deepEqual(errors, []);
    console.log(`PASS ${viewport.width}: same-window notes, Back/focus, standalone share page, legacy Home, templates, Research, Projects.`);
    await context.close();
  }
} finally { await browser.close(); }
console.log(`Reading screenshots: ${output}`);
