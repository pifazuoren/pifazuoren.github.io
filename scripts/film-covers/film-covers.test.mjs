import test from 'node:test';
import assert from 'node:assert/strict';
import { copyFile, mkdtemp, mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { importFilmCovers, refreshCoverUsage, validateFilmCovers } from './pipeline.mjs';
import { inferCoverIdentity } from './discovery.mjs';
import { coverDefinitions, sourcePolicy } from './definitions.mjs';
import { createStockCoverIndex, normalizeFilmStock } from './match.mjs';
import { sha256 } from '../film/io.mjs';

async function snapshot(directory) {
  const result = {};
  async function walk(current) {
    for (const entry of await readdir(current, { withFileTypes: true })) {
      const file = path.join(current, entry.name);
      if (entry.isDirectory()) await walk(file);
      else result[path.relative(directory, file)] = { sha256: sha256(await readFile(file)), mtime: (await stat(file, { bigint: true })).mtimeNs.toString() };
    }
  }
  await walk(directory); return result;
}

test('known stock aliases match exactly; source filename typo is not a film identity', () => {
  const index = createStockCoverIndex(coverDefinitions);
  for (const name of ['Kodak Gold 200', ' KODAK—GOLD ２００ ', 'Gold-200', '柯达金200']) assert.equal(index.get(normalizeFilmStock(name)).id, 'kodak-gold-200');
  for (const name of ['Fujifilm Pro 400H', 'Fuji Pro400H', '富士 Pro400H']) assert.equal(index.get(normalizeFilmStock(name)).id, 'fuji-pro400h');
  assert.equal(index.get(normalizeFilmStock('CineStill 400D')).file, 'cinestill-400t.jpg');
  for (const name of ['CineStill 400T', '400', 'Kodak Gold 400', 'random Portra 400 text', undefined]) assert.equal(index.get(normalizeFilmStock(name)), undefined);
  assert.throws(() => createStockCoverIndex([{ stock: 'A', aliases: ['same'] }, { stock: 'B', aliases: [' SAME '] }]), /Ambiguous/);
  assert.deepEqual(coverDefinitions.slice(0, 6).map(item => item.id), ['kodak-gold-200', 'kodak-portra-400', 'kodak-ektar-100', 'fuji-pro400h', 'cinestill-800t', 'fomapan-400']);
});

test('cover pipeline preserves sources, caches bytes, strips metadata, isolates failures and honors explicit restrictions', async t => {
  const parent = await mkdtemp(path.join(tmpdir(), 'macintosh-cover-test-')); const root = path.join(parent, 'site'); const sourceDirectory = path.join(parent, 'originals');
  t.after(() => rm(parent, { recursive: true, force: true }));
  await mkdir(sourceDirectory); await mkdir(root);
  await sharp({ create: { width: 720, height: 720, channels: 3, background: '#d1b900' } }).withMetadata().jpeg().toFile(path.join(sourceDirectory, 'yellow.jpg'));
  await sharp({ create: { width: 240, height: 360, channels: 3, background: '#1b8e42' } }).withMetadata({ orientation: 6 }).jpeg().toFile(path.join(sourceDirectory, 'green.jpg'));
  const definitions = [
    { id: 'yellow', stock: 'Yellow Test 100', file: 'yellow.jpg', alt: 'Yellow synthetic packaging fixture', aliases: ['Yellow 100'] },
    { id: 'green', stock: 'Green Test 200', file: 'green.jpg', alt: 'Green synthetic packaging fixture', aliases: ['Green 200'] },
  ];
  const originals = await snapshot(sourceDirectory);
  const options = { root, sourceDirectory, definitions, policy: sourcePolicy };
  const first = await importFilmCovers(options);
  assert.equal(first.generated, 2); assert.equal(first.covers, 2);
  assert.deepEqual(await snapshot(sourceDirectory), originals);
  const manifest = JSON.parse(await readFile(path.join(root, 'src/film/stock-covers.generated.json')));
  assert.deepEqual(manifest.covers.map(item => [item.width, item.height]), [[384, 384], [360, 240]], 'orientation and contain resize are applied without enlargement');
  for (const cover of manifest.covers) {
    const metadata = await sharp(path.join(root, 'public', cover.path)).metadata();
    assert.ok(metadata.icc && !metadata.exif && !metadata.iptc && !metadata.xmp); assert.equal(metadata.space, 'srgb');
  }
  const before = await snapshot(root);
  const second = await importFilmCovers(options);
  assert.equal(second.reused, 2); assert.equal(second.generated, 0); assert.deepEqual(await snapshot(root), before);
  assert.equal((await validateFilmCovers({ root })).covers, 2);

  await rename(path.join(sourceDirectory, 'yellow.jpg'), path.join(sourceDirectory, 'yellow.hidden'));
  const missing = await importFilmCovers(options);
  assert.equal(missing.covers, 1); assert.equal(missing.removed, 1);
  assert.deepEqual(missing.report.missingSourceFiles, ['yellow.jpg']);
  assert.equal((await validateFilmCovers({ root })).covers, 1);
  await rename(path.join(sourceDirectory, 'yellow.hidden'), path.join(sourceDirectory, 'yellow.jpg'));
  await importFilmCovers(options);
  const restored = await snapshot(root);
  const originalGreen = await readFile(path.join(sourceDirectory, 'green.jpg'));
  await writeFile(path.join(sourceDirectory, 'green.jpg'), 'broken image');
  await assert.rejects(importFilmCovers(options), /unsupported image format/i); assert.deepEqual(await snapshot(root), restored);
  await writeFile(path.join(sourceDirectory, 'green.jpg'), originalGreen);

  for (const condition of ['LOCAL-ONLY. Do not distribute.', '仅限本地使用，禁止分发。']) {
    await writeFile(path.join(sourceDirectory, 'LICENSE.txt'), condition);
    const restricted = await importFilmCovers(options);
    assert.equal(restricted.covers, 0); assert.equal(restricted.report.restrictedSourceImages.length, 2);
    assert.equal((await validateFilmCovers({ root })).covers, 0);
  }
  await writeFile(path.join(sourceDirectory, 'LICENSE.txt'), 'These fixtures are supplied by the test suite.');
  const documented = await importFilmCovers(options);
  assert.equal(documented.covers, 2); assert.equal(documented.report.sourceNotes.length, 1);
  assert.equal(documented.report.sourceNotes[0].restriction, null);
  const documentedAudit = JSON.parse(await readFile(path.join(root, 'docs/film-covers/source-audit.json')));
  assert.equal(documentedAudit.sourceNotes[0].text, 'These fixtures are supplied by the test suite.');
  await rm(path.join(sourceDirectory, 'LICENSE.txt'));

  await writeFile(path.join(root, 'public/keep.txt'), 'unrelated website resource');
  const oldCover = path.join(root, 'public', manifest.covers[0].path);
  await sharp({ create: { width: 720, height: 720, channels: 3, background: '#c0b010' } }).jpeg().toFile(path.join(sourceDirectory, 'yellow.jpg'));
  const changed = await importFilmCovers(options); assert.equal(changed.generated, 1); assert.equal(changed.reused, 1); assert.equal(changed.removed, 1);
  await assert.rejects(readFile(oldCover), { code: 'ENOENT' });
  assert.equal(await readFile(path.join(root, 'public/keep.txt'), 'utf8'), 'unrelated website resource');
  await writeFile(path.join(root, 'public/film-stock-covers/keep.txt'), 'do not delete');
  await assert.rejects(importFilmCovers(options), /Unexpected cover-directory entry/);
  assert.equal(await readFile(path.join(root, 'public/film-stock-covers/keep.txt'), 'utf8'), 'do not delete');
});

test('recursive discovery imports clear names, scopes restrictions, reports conflicts and supports source-free usage refresh', async t => {
  const parent = await mkdtemp(path.join(tmpdir(), 'macintosh-cover-discovery-')); const root = path.join(parent, 'site'); const sourceDirectory = path.join(parent, 'originals');
  t.after(() => rm(parent, { recursive: true, force: true }));
  await mkdir(sourceDirectory); await mkdir(root);
  async function fixture(file, color = '#a1c070') {
    const destination = path.join(sourceDirectory, file); await mkdir(path.dirname(destination), { recursive: true });
    await sharp({ create: { width: 80, height: 80, channels: 3, background: color } }).toFile(destination);
  }
  await fixture('new/ilford-hp5-400.png');
  await fixture('ilford/fp4-125.webp');
  await fixture('custombrand-colour-250.jpeg');
  await fixture('.hidden/kodak-hidden-100.jpg');
  await fixture('scan-001.jpg');
  await fixture('private/kodak-vision3-500t.jpg');
  await fixture('harman-phoenix-200.jpg');
  await sharp({ create: { width: 80, height: 80, channels: 3, background: '#f01010' } })
    .withExif({ IFD0: { Copyright: 'Do not distribute.' } }).jpeg().toFile(path.join(sourceDirectory, 'rollei-rpx-400.jpg'));
  await fixture('kodak-teststock-100.jpg', '#a10000');
  await fixture('duplicate/kodak-teststock-100.jpg', '#00b100');
  await copyFile(path.join(sourceDirectory, 'new/ilford-hp5-400.png'), path.join(sourceDirectory, 'duplicate/ilford-hp5-400.png'));
  await writeFile(path.join(sourceDirectory, 'private/README.md'), 'Local-only: do not distribute these private examples.');
  await writeFile(path.join(sourceDirectory, 'harman-phoenix-200.jpg.license.txt'), '仅限本地使用。');
  await writeFile(path.join(sourceDirectory, 'README.md'), 'Supplied packaging examples. No distribution restrictions. Original source: https://example.test/artwork');
  await writeFile(path.join(sourceDirectory, 'notes.bin'), 'not an image');
  const originals = await snapshot(sourceDirectory);
  const options = { root, sourceDirectory, definitions: [], policy: sourcePolicy };
  const result = await importFilmCovers(options);
  assert.equal(result.covers, 3);
  assert.deepEqual(result.report.inferredCovers.map(item => item.stock).sort(), ['Custombrand Colour 250', 'Ilford FP4 125', 'Ilford HP5 400']);
  assert.deepEqual(result.report.unmappedSourceImages.map(item => item.file), ['scan-001.jpg']);
  assert.equal(result.report.conflicts.length, 1); assert.equal(result.report.conflicts[0].stock, 'Kodak Teststock 100');
  assert.deepEqual(result.report.conflicts[0].files.sort(), ['duplicate/kodak-teststock-100.jpg', 'kodak-teststock-100.jpg']);
  assert.equal(result.report.duplicateSourceImages.length, 1);
  assert.equal(result.report.restrictedSourceImages.length, 3);
  assert.deepEqual(result.report.restrictedSourceImages.map(item => item.file).sort(), ['harman-phoenix-200.jpg', 'private/kodak-vision3-500t.jpg', 'rollei-rpx-400.jpg']);
  assert.deepEqual(result.report.ignoredSourceFiles.map(item => item.file), ['.hidden', 'notes.bin']);
  assert.equal(result.report.sourceNotes.length, 3);
  assert.deepEqual(await snapshot(sourceDirectory), originals);
  assert.equal((await validateFilmCovers({ root })).covers, 3);
  const unchanged = await snapshot(root);
  assert.equal((await importFilmCovers(options)).reused, 3);
  assert.deepEqual(await snapshot(root), unchanged);

  await mkdir(path.join(root, 'public/film'), { recursive: true });
  await writeFile(path.join(root, 'public/film/catalog.json'), JSON.stringify({ rolls: [
    { id: 'known', film: { stock: 'ILFORD HP5 400' } }, { id: 'unknown', film: { stock: 'Unidentified stock' } }, { id: 'unspecified' },
  ] }));
  await rename(sourceDirectory, sourceDirectory + '-offline');
  const refreshed = await refreshCoverUsage({ root });
  assert.deepEqual(refreshed.matchedCoverIds, ['ilford-hp5-400']);
  assert.deepEqual(refreshed.matchedRolls, [{ mode: 'production', rollId: 'known', stock: 'ILFORD HP5 400', coverId: 'ilford-hp5-400' }]);
  assert.deepEqual(refreshed.unmatchedStocks, [{ mode: 'production', rollId: 'unknown', stock: 'Unidentified stock' }]);
  assert.deepEqual(refreshed.stocksNotSpecified, [{ mode: 'production', rollId: 'unspecified' }]);
  assert.equal(refreshed.conflicts.length, 1, 'usage refresh retains source audit findings');
  assert.equal((await refreshCoverUsage({ root })).changed, false);
  await mkdir(sourceDirectory);
  const removed = await importFilmCovers(options);
  assert.equal(removed.covers, 0); assert.equal(removed.removed, 3);
  assert.equal((await validateFilmCovers({ root })).covers, 0);
  assert.deepEqual(createStockCoverIndex([]).get(normalizeFilmStock('Ilford HP5 400')), undefined);
});

test('filename identity remains conservative and records unknown-brand inference', () => {
  assert.equal(inferCoverIdentity('brands/ilford/hp5-400.png').cover.stock, 'Ilford HP5 400');
  assert.equal(inferCoverIdentity('new/ADOX-CMS-20-II.jpeg').cover.stock, 'Adox Cms 20 Ii');
  assert.match(inferCoverIdentity('acme-colour-200.jpg').reason, /not independently verified/);
  for (const file of ['scan-001.jpg', 'ilford/scan-001.jpg', 'kodak-photo-001.jpg', 'kodak-400.jpg', 'unknown-stock-200.jpg', 'acme-something.jpg', 'photo.jpg', 'brand?.jpg']) {
    assert.equal(inferCoverIdentity(file).cover, undefined, file);
  }
});
