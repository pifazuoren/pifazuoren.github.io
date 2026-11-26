import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { deskNotes, publishedNotes, noteBodyFromLegacy } from '../src/content/deskNotes.mjs';
import { isReadingRoute, readingPagesPlugin, readingRoutes } from './reading-pages.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));

test('development serves article pages but lets Vite load their raw source into the Finder', async () => {
  let handle;
  readingPagesPlugin(root).configureServer({ middlewares: { use(middleware) { handle = middleware; } } });
  const route = publishedNotes[0].href;
  let body = '';
  const response = { setHeader() {}, end(value) { body = value; } };
  await handle({ url: route }, response, () => assert.fail('article should be served'));
  assert.match(body, /<!doctype html>/i);
  let delegated = false;
  await handle({ url: route + '?import&raw' }, response, () => { delegated = true; });
  assert.ok(delegated, 'raw source must be transformed into a JavaScript module by Vite');
});

test('reading wrappers preserve every original prose block and correct Home on both old addresses', async () => {
  const routes = await readingRoutes(root);
  assert.equal(routes.size, 2 + 2 * deskNotes.length);
  for (const note of deskNotes) {
    const original = await readFile(join(root, 'public/legacy', note.file), 'utf8');
    const rawSource = await readFile(join(root, note.file), 'utf8');
    assert.equal(rawSource, original, 'browser and static readers use byte-identical original articles');
    const body = noteBodyFromLegacy(original);
    const originalProse = original.slice(original.indexOf('<p class="post-intro">'), original.indexOf('<div class="footer-links">')).trim();
    assert.equal(body, originalProse, 'all original prose, notes and template examples are retained in order');
    for (const route of [note.href, `/legacy${note.href}`]) {
      assert.ok(isReadingRoute(route));
      const html = routes.get(route);
      assert.ok(html.includes(body));
      assert.ok(html.includes(`<h1 id="note-title">${note.title}</h1>`));
      assert.ok(html.includes(`<time datetime="${note.date}">${note.date}</time>`));
      assert.match(html, /<a href="\/">Home<\/a>/);
      assert.ok(html.includes(`href="https://pifazuoren.github.io${note.href}"`));
      assert.doesNotMatch(html, /fonts\.googleapis|<script|href="\.\.\/index\.html"/);
    }
  }
});

test('main archives list real notes while the writing-template addresses remain available', async () => {
  const routes = await readingRoutes(root);
  for (const route of ['/blog.html', '/legacy/blog.html']) {
    const html = routes.get(route);
    assert.ok(html.includes('Desk Notes Opens'));
    assert.ok(html.includes(`${publishedNotes.length} ${publishedNotes.length === 1 ? 'entry' : 'entries'}`));
    assert.doesNotMatch(html, /Photo Roll Template|Short Thought Template/);
    assert.match(html, /https:\/\/aritang\.github\.io\/archives\//);
  }
  for (const note of deskNotes.filter(note => note.kind === 'template')) assert.match(routes.get(note.href), /Writing template/);
  assert.equal(isReadingRoute('/legacy/index.html'), false, 'the intentionally archived homepage is not rewritten');
});

test('all original archived files still match the audited SHA256 inventory', async () => {
  const inventory = JSON.parse(await readFile(join(root, 'docs/audit/legacy-inventory.json'), 'utf8'));
  for (const file of inventory.files) {
    const bytes = await readFile(join(root, 'public/legacy', file.path));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), file.sha256, file.path);
  }
});

test('unexpected source markup fails rather than silently publishing incomplete prose', () => {
  assert.throws(() => noteBodyFromLegacy('<article><p>Changed structure</p></article>'), /Unexpected legacy article structure/);
  assert.throws(() => noteBodyFromLegacy('<article><p class="post-intro">Text</p><script>alert(1)</script><div class="footer-links"></div></article>'), /Unexpected legacy article structure/);
});
