import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, readdir, rm, stat, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { importFilm } from './importer.mjs';
import { validateFilm } from './validator.mjs';
import { imageVariants, publicPhotoMetadata, publicRollMetadata, validateCatalogData } from './schema.mjs';
import { jsonText, sha256 } from './io.mjs';

async function colorFixture(file, width, height, orientation = 1) {
  const pixels = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const offset = (y * width + x) * 3;
    pixels[offset] = Math.round(x / (width - 1) * 255);
    pixels[offset + 1] = Math.round(y / (height - 1) * 255);
    pixels[offset + 2] = x < width / 2 ? 20 : 235;
  }
  await mkdir(path.dirname(file), { recursive: true });
  await sharp(pixels, { raw: { width, height, channels: 3 } }).withMetadata({ orientation }).jpeg({ quality: 95 }).toFile(file);
}
const photo = (id, file, order, extra = {}) => ({ id, file, order, alt: `Synthetic test pattern ${id}`, publication: 'published', ...extra });
const roll = (id, photos, extra = {}) => ({ id, title: `Test roll ${id}`, publication: 'published', provenance: 'user-film', photos, ...extra });
async function filesUnder(directory) {
  const result = [];
  for (const item of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, item.name);
    if (item.isDirectory()) result.push(...await filesUnder(file)); else result.push(file);
  }
  return result.sort();
}
async function snapshot(directory) {
  return Object.fromEntries(await Promise.all((await filesUnder(directory)).map(async file => [path.relative(directory, file), { hash: sha256(await readFile(file)), mtime: (await stat(file, { bigint: true })).mtimeNs.toString() }])));
}

test('D01–D08: real image import, deterministic reuse, privacy, failure preservation, cleanup', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'macintosh-film-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const sourceDirectory = path.join(root, 'private-film');
  const sourcePath = path.join(sourceDirectory, 'rolls.json');
  const publicRoot = path.join(root, 'public');
  await mkdir(path.join(publicRoot, 'film'), { recursive: true });
  await writeFile(path.join(publicRoot, 'film/catalog.json'), jsonText({ schemaVersion: 1, rolls: [] }));
  await colorFixture(path.join(sourceDirectory, 'first/scan.jpg'), 1800, 1200);
  await colorFixture(path.join(sourceDirectory, 'second/scan.jpg'), 180, 120);
  await colorFixture(path.join(sourceDirectory, 'portrait.jpg'), 360, 240, 6);
  await colorFixture(path.join(sourceDirectory, 'panorama.jpg'), 1500, 300);
  const input = { schemaVersion: 1, rolls: [
    roll('roll-a', [
      photo('frame-landscape', 'first/scan.jpg', 20, { frameNo: '12A', scanNo: '0038', shotAt: { value: '2026-10', precision: 'month' }, scannedAt: { value: '2026-11-24', precision: 'day' } }),
      photo('frame-portrait', 'portrait.jpg', 10, { frameNo: '03' }),
      photo('frame-panorama', 'panorama.jpg', 30, { scanNo: '0040' }),
      photo('private-frame', 'unavailable-draft.jpg', 40, { publication: 'draft', caption: 'PRIVATE DRAFT DESCRIPTION' }),
    ], { archiveNo: '024', labDate: '2026-11-24', note: 'Public test note', shootingPeriod: { start: { value: '2026', precision: 'year' }, end: { value: '2026-11', precision: 'month' }, label: 'Approximate period' }, film: { stock: 'Test fixture', exposures: 36, boxIso: 100, exposureIndex: 200 } }),
    roll('roll-b', [photo('small-image', 'second/scan.jpg', 5)], { labDate: '11-03' }),
    roll('private-roll', [photo('private-roll-frame', 'missing-private.jpg', 1)], { publication: 'draft', note: 'PRIVATE ROLL NOTE' }),
    roll('empty-roll', [photo('only-draft', 'missing-draft.jpg', 1, { publication: 'draft' })]),
    roll('demo-roll', [photo('demo-image', 'second/scan.jpg', 1)], { provenance: 'demo-illustration' }),
  ] };
  await writeFile(sourcePath, jsonText(input));
  const originalInputs = await snapshot(sourceDirectory);
  let catalog;

  await t.test('D02/D03/D04/D05/D08: independent paths, EXIF orientation, fixed BW, public allowlist, true sizes', async () => {
    const result = await importFilm({ root });
    assert.equal(result.photos, 4); assert.equal(result.rolls, 2); assert.equal(result.generated, 4);
    catalog = JSON.parse(await readFile(path.join(publicRoot, 'film/catalog.json')));
    assert.deepEqual(catalog.rolls[0].photos.map(item => item.id), ['frame-portrait', 'frame-landscape', 'frame-panorama']);
    assert.equal(catalog.rolls[0].coverPhotoId, 'frame-portrait');
    assert.equal(catalog.rolls[0].archiveNo, '024');
    assert.equal(catalog.rolls[0].labDate, '2026-11-24');
    assert.equal(catalog.rolls[1].labDate, '11-03', 'an unknown lab-date year stays unknown after import');
    assert.equal(catalog.rolls[0].film.exposures, 36);
    assert.equal(catalog.rolls[0].photos.length, 3);
    assert.equal(catalog.rolls[0].photos[0].frameNo, '03');
    assert.equal(catalog.rolls[0].photos[1].frameNo, '12A');
    assert.equal(catalog.rolls[0].photos[1].scanNo, '0038', 'scan number and real frame number remain separate');
    assert.equal(catalog.rolls[0].photos[2].scanNo, '0040');
    assert.equal(catalog.rolls[0].photos[2].frameNo, undefined, 'scan number is not promoted to a film frame number');
    assert.equal(catalog.rolls[1].photos[0].scanNo, undefined, 'missing scan number is not inferred from its filename');
    const portrait = catalog.rolls[0].photos[0];
    assert.deepEqual([portrait.display.width, portrait.display.height], [240, 360]);
    assert.equal(catalog.rolls[1].photos[0].responsive.length, 1, 'small scan has no enlarged/duplicate responsive variants');
    assert.notEqual(catalog.rolls[0].photos[1].display.path, catalog.rolls[1].photos[0].display.path, 'same original filename cannot collide across rolls');
    const serialized = JSON.stringify(catalog);
    for (const forbidden of ['PRIVATE', 'demo-illustration', 'publication', 'scannedAt', '"file"', sourceDirectory]) assert.ok(!serialized.includes(forbidden), forbidden);
    assert.deepEqual(await snapshot(sourceDirectory), originalInputs, 'original images and source manifest are read-only');
    for (const item of catalog.rolls.flatMap(item => item.photos)) {
      assert.equal(new Set(item.responsive.map(variant => variant.width)).size, item.responsive.length);
      for (const variant of imageVariants(item)) {
        const actual = await sharp(path.join(publicRoot, variant.path)).metadata();
        assert.deepEqual([actual.width, actual.height], [variant.width, variant.height]);
        assert.ok(!actual.exif && !actual.xmp && !actual.iptc);
        assert.ok(variant.width <= (item.id === 'frame-portrait' ? 240 : item.id === 'small-image' ? 180 : 1800));
      }
      const { data, info } = await sharp(path.join(publicRoot, item.monochromeThumbnail.path)).toColourspace('srgb').removeAlpha().raw().toBuffer({ resolveWithObject: true });
      const values = new Set();
      for (let index = 0; index < data.length; index += info.channels) {
        assert.equal(data[index], data[index + 1]); assert.equal(data[index], data[index + 2]); values.add(data[index]);
      }
      assert.deepEqual([...values].sort((a, b) => a - b), [0, 255]);
      const color = await sharp(path.join(publicRoot, item.display.path)).removeAlpha().raw().toBuffer();
      assert.ok(color.some((value, index) => index % 3 === 0 && Math.abs(value - color[index + 1]) > 30), 'color branch remains colored');
    }
    assert.equal((await validateFilm({ root })).photos, 4);
  });

  await t.test('D01: repeated input and text-only edits do not rewrite image bytes or mtimes', async () => {
    const before = await snapshot(publicRoot);
    const again = await importFilm({ root });
    assert.equal(again.reused, 4); assert.equal(again.generated, 0); assert.equal(again.catalogChanged, false);
    assert.deepEqual(await snapshot(publicRoot), before);
    const changed = structuredClone(input); changed.rolls[0].title = 'Edited title'; changed.rolls[0].note = 'Edited note'; changed.rolls[0].photos[0].caption = 'Edited public caption';
    await writeFile(sourcePath, jsonText(changed));
    const edited = await importFilm({ root });
    assert.equal(edited.reused, 4); assert.equal(edited.generated, 0); assert.equal(edited.catalogChanged, true);
    const after = await snapshot(publicRoot);
    for (const [file, value] of Object.entries(before)) if (file !== 'film/catalog.json') assert.deepEqual(after[file], value);
    await writeFile(sourcePath, jsonText(input)); await importFilm({ root });
  });

  await t.test('D06: malformed data, missing/corrupt scans and unsafe paths preserve prior complete result', async () => {
    const before = await snapshot(publicRoot);
    const cases = [
      [data => { data.rolls[1].photos[0].id = 'frame-portrait'; }, /roll\[roll-b\].*duplicate photo ID/],
      [data => { data.rolls[0].photos[0].file = 'missing.jpg'; }, /frame-landscape.*ENOENT/],
      [data => { data.rolls[0].photos[0].file = '../outside.jpg'; }, /frame-landscape.*relative POSIX path/],
      [data => { data.rolls[0].photos[0].file = '/tmp/outside.jpg'; }, /frame-landscape.*relative POSIX path/],
      [data => { data.rolls[0].photos[0].shotAt = { value: '2026-02-30', precision: 'day' }; }, /frame-landscape.*invalid calendar date/],
      [data => { data.rolls[0].photos[0].order = 10; }, /duplicate order/],
      [data => { data.rolls[0].coverPhotoId = 'private-frame'; }, /coverPhotoId/],
      [data => { data.rolls[0].photos[0].file = 'corrupt.jpg'; }, /frame-landscape.*unsupported image format/i],
    ];
    await writeFile(path.join(sourceDirectory, 'corrupt.jpg'), 'This is not an image');
    for (const [mutate, expected] of cases) {
      const changed = structuredClone(input); mutate(changed); await writeFile(sourcePath, jsonText(changed));
      await assert.rejects(importFilm({ root }), expected); assert.deepEqual(await snapshot(publicRoot), before);
    }
    await writeFile(sourcePath, jsonText(input));
    const outside = path.join(root, 'outside.jpg'); await writeFile(outside, 'outside');
    await symlink(outside, path.join(sourceDirectory, 'escape.jpg'));
    const escaped = structuredClone(input); escaped.rolls[0].photos[0].file = 'escape.jpg'; await writeFile(sourcePath, jsonText(escaped));
    await assert.rejects(importFilm({ root }), /symlink escapes/); assert.deepEqual(await snapshot(publicRoot), before);
    await writeFile(sourcePath, jsonText(input));
    await writeFile(path.join(publicRoot, 'bad-source.json'), jsonText(input));
    await assert.rejects(importFilm({ root, sourcePath: path.join(publicRoot, 'bad-source.json') }), /public asset directory/);
    await rm(path.join(publicRoot, 'bad-source.json'));
  });

  await t.test('D07: isolated demo import cannot change the production catalog or expose source scans', async () => {
    const before = await snapshot(publicRoot);
    const result = await importFilm({ root, demo: true, sourcePath });
    assert.equal(result.rolls, 1); assert.equal(result.photos, 1);
    const demo = JSON.parse(await readFile(path.join(root, 'dev/film-public/film/catalog.json')));
    assert.equal(demo.rolls[0].provenance, 'demo-illustration');
    assert.deepEqual(await snapshot(publicRoot), before);
    assert.equal((await validateFilm({ root, demo: true })).photos, 1);
    assert.ok((await filesUnder(publicRoot)).every(file => !file.endsWith('.jpg')));
  });

  await t.test('validator detects actual wrong dimensions, metadata fields and non-BW pixels', async () => {
    const file = path.join(publicRoot, 'film/catalog.json'); const original = await readFile(file);
    const invalid = JSON.parse(original);
    const wrongPath = invalid.rolls[0].photos[0].display.path;
    for (const variant of imageVariants(invalid.rolls[0].photos[0])) if (variant.path === wrongPath) variant.width += 10;
    await writeFile(file, jsonText(invalid)); await assert.rejects(validateFilm({ root }), /dimension mismatch|inconsistent dimensions|aspect ratio/);
    const leaked = JSON.parse(original); leaked.rolls[0].photos[0].file = '/private/scan.jpg';
    await writeFile(file, jsonText(leaked)); await assert.rejects(validateFilm({ root }), /field is not allowed/);
    await writeFile(file, original);
    const monochrome = catalog.rolls[0].photos[0].monochromeThumbnail;
    const monoFile = path.join(publicRoot, monochrome.path); const monoOriginal = await readFile(monoFile);
    await sharp({ create: { width: monochrome.width, height: monochrome.height, channels: 3, background: '#777777' } }).png().toFile(monoFile);
    await assert.rejects(validateFilm({ root }), /fixed black or white/);
    await writeFile(monoFile, monoOriginal); await validateFilm({ root });
  });

  await t.test('withdrawal removes only unreferenced module-owned derivatives; empty production is valid', async () => {
    await writeFile(path.join(publicRoot, 'keep.txt'), 'unrelated site resource');
    await writeFile(path.join(publicRoot, 'film/generated/keep.txt'), 'not an owned generator filename');
    const reduced = structuredClone(input); reduced.rolls[0].photos[1].publication = 'draft';
    await writeFile(sourcePath, jsonText(reduced));
    const removed = await importFilm({ root }); assert.ok(removed.removedAssets > 0); assert.equal(removed.photos, 3);
    await writeFile(sourcePath, jsonText({ schemaVersion: 1, rolls: [] }));
    const empty = await importFilm({ root }); assert.equal(empty.photos, 0); assert.equal(empty.rolls, 0);
    assert.deepEqual(JSON.parse(await readFile(path.join(publicRoot, 'film/catalog.json'))), { schemaVersion: 1, rolls: [] });
    assert.equal((await readFile(path.join(publicRoot, 'keep.txt'), 'utf8')), 'unrelated site resource');
    assert.equal((await readFile(path.join(publicRoot, 'film/generated/keep.txt'), 'utf8')), 'not an owned generator filename');
    await assert.rejects(validateFilm({ root }), /Unexpected public film file/);
    await validateFilm({ root, strictFiles: false });
  });
});

test('date precision/ranges and source field validation do not infer unknown data', () => {
  const data = { schemaVersion: 1, rolls: [roll('dates', [photo('one', 'one.jpg', 1)])] };
  data.rolls[0].shootingPeriod = { start: { value: '2026-11-24', precision: 'day' }, end: { value: '2026', precision: 'year' } };
  assert.doesNotThrow(() => validateCatalogData(data, { source: true }));
  data.rolls[0].shootingPeriod.end = { value: '2025', precision: 'year' };
  assert.throws(() => validateCatalogData(data, { source: true }), /start occurs after end/);
  data.rolls[0].shootingPeriod = { start: { value: '2024-02-29', precision: 'day' } };
  assert.doesNotThrow(() => validateCatalogData(data, { source: true }));
  data.rolls[0].photos[0].alt = '';
  assert.throws(() => validateCatalogData(data, { source: true }), /photo\[one\].alt/);
  data.rolls[0].photos[0].alt = 'Test';
  data.rolls[0].photos[0].shotAt = { value: '2026', precision: 'constructor' };
  assert.throws(() => validateCatalogData(data, { source: true }), /photo\[one\].shotAt: date must match/);
});

test('extremely thin panoramas and portrait strips remain valid after integer rounding', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'macintosh-film-thin-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const sourceDirectory = path.join(root, 'private-film');
  await colorFixture(path.join(sourceDirectory, 'wide.jpg'), 10000, 10);
  await colorFixture(path.join(sourceDirectory, 'tall.jpg'), 10, 10000);
  await writeFile(path.join(sourceDirectory, 'rolls.json'), jsonText({ schemaVersion: 1, rolls: [roll('thin', [photo('wide', 'wide.jpg', 1), photo('tall', 'tall.jpg', 2)])] }));
  assert.equal((await importFilm({ root })).photos, 2);
  assert.equal((await validateFilm({ root })).photos, 2);
});

test('archive numbers identify rolls independently of stock, photo count and sort order', () => {
  const source = { schemaVersion: 1, rolls: [
    roll('roll-a', [], { archiveNo: '024', film: { stock: 'Gold 200', exposures: 36 } }),
    roll('roll-b', [], { archiveNo: '025', film: { stock: 'Gold 200' } }),
  ] };
  assert.doesNotThrow(() => validateCatalogData(source, { source: true }));
  source.rolls[1].archiveNo = '#024';
  assert.throws(() => validateCatalogData(source, { source: true }), /duplicate archive number/);
  delete source.rolls[1].archiveNo;
  source.rolls[1].film.exposures = 1.5;
  assert.throws(() => validateCatalogData(source, { source: true }), /nominal roll capacity/);
});

test('scan numbers are optional explicit strings and preserve leading zeros independently of frame numbers', () => {
  const item = photo('scan', 'RGB_0038.jpeg', 20, { scanNo: '0038', frameNo: '12A' });
  const source = { schemaVersion: 1, rolls: [roll('scans', [item])] };
  assert.doesNotThrow(() => validateCatalogData(source, { source: true }));
  assert.deepEqual(publicPhotoMetadata(item), { id: 'scan', scanNo: '0038', frameNo: '12A', order: 20, alt: 'Synthetic test pattern scan' });
  delete item.frameNo;
  assert.doesNotThrow(() => validateCatalogData(source, { source: true }));
  assert.equal(publicPhotoMetadata(item).frameNo, undefined);
  delete item.scanNo;
  assert.doesNotThrow(() => validateCatalogData(source, { source: true }));
  assert.equal(publicPhotoMetadata(item).scanNo, undefined);
  for (const invalid of [38, '', '  ', null]) {
    item.scanNo = invalid;
    assert.throws(() => validateCatalogData(source, { source: true }), /photo\[scan\].scanNo: expected a non-empty string/);
  }
});

test('roll lab dates retain supplied precision and validate real dates in source and public catalogs', () => {
  const scan = photo('scan', 'scan.jpg', 1, { scannedAt: { value: '2026-11-24', precision: 'day' } });
  const sourceRoll = roll('lab', [scan]);
  const source = { schemaVersion: 1, rolls: [sourceRoll] };
  const color = { path: 'film/generated/lab/scan/0123456789abcdef0123-color-100x100.webp', width: 100, height: 100 };
  const mono = { ...color, path: 'film/generated/lab/scan/0123456789abcdef0123-mono-100x100.png' };
  const publicCatalog = () => ({ schemaVersion: 1, rolls: [{ ...publicRollMetadata(sourceRoll), photos: [{
    ...publicPhotoMetadata(scan), colorThumbnail: color, monochromeThumbnail: mono, display: color, responsive: [color],
  }] }] });
  assert.doesNotThrow(() => validateCatalogData(source, { source: true }));
  assert.equal(publicRollMetadata(sourceRoll).labDate, undefined, 'no lab date is inferred from photo scannedAt');
  for (const valid of ['11-03', '02-29', '2026-12-02', '2024-02-29', '2000-02-29']) {
    sourceRoll.labDate = valid;
    assert.doesNotThrow(() => validateCatalogData(source, { source: true }), valid);
    const published = publicCatalog();
    assert.equal(published.rolls[0].labDate, valid);
    assert.equal(published.rolls[0].photos[0].scannedAt, undefined);
    assert.doesNotThrow(() => validateCatalogData(published), valid);
  }
  for (const invalid of ['', null, 1103, '11-3', '2026-11', ' 11-03', '11-03 ', '00-03', '13-01', '11-00', '04-31', '02-30', '2026-02-29', '1900-02-29', '0000-01-01']) {
    sourceRoll.labDate = invalid;
    assert.throws(() => validateCatalogData(source, { source: true }), /roll\[lab\].labDate:/, String(invalid));
    assert.throws(() => validateCatalogData(publicCatalog()), /roll\[lab\].labDate:/, String(invalid));
  }
});
