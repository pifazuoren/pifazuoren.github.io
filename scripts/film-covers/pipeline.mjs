import sharp from 'sharp';
import { mkdir, readFile, readdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { jsonText, noSymlinks, optionalBytes, repositoryRoot, sha256, writeIfChanged } from '../film/io.mjs';
import { coverDefinitions, sourcePolicy } from './definitions.mjs';
import { createStockCoverIndex, normalizeFilmStock } from './match.mjs';
import { discoverCoverSources, distributionRestriction } from './discovery.mjs';
import visualReview from './visual-review.json' with { type: 'json' };

export const coverProcessing = { revision: 1, maxWidth: 384, maxHeight: 384, format: 'webp', quality: 88, effort: 6,
  fit: 'inside', withoutEnlargement: true, orientation: 'autoOrient', color: 'sRGB ICC', metadata: 'strip EXIF/XMP/IPTC', sharp: sharp.versions };
const owned = value => typeof value === 'string' && /^film-stock-covers\/[a-z0-9-]+-[a-f0-9]{12}\.webp$/.test(value);
function locations(root) {
  return { assets: path.join(root, 'public/film-stock-covers'), manifest: path.join(root, 'src/film/stock-covers.generated.json'),
    audit: path.join(root, 'docs/film-covers/source-audit.json'), report: path.join(root, 'docs/film-covers/usage-report.json') };
}
async function jsonIfExists(file) { const bytes = await optionalBytes(file); return bytes ? JSON.parse(bytes) : undefined; }
function embeddedText(metadata) {
  const sections = {};
  for (const name of ['exif', 'iptc', 'xmp']) {
    if (metadata[name]) sections[name] = [...new Set(metadata[name].toString('utf8').match(/[\x20-\x7e]{5,}/g) ?? [])];
  }
  return sections;
}
async function inspectDerivative(file, expected) {
  const bytes = await readFile(file); const image = sharp(bytes, { failOn: 'error' }); const metadata = await image.metadata();
  if (metadata.format !== 'webp' || metadata.width !== expected.width || metadata.height !== expected.height || metadata.space !== 'srgb' || !metadata.icc || metadata.exif || metadata.xmp || metadata.iptc) throw new Error(`Invalid optimized cover: ${file}`);
  await image.raw().toBuffer();
  return { bytes: bytes.length, sha256: sha256(bytes) };
}

export async function coverUsage(root, covers) {
  const index = createStockCoverIndex(covers); const used = new Set(); const matchedRolls = [];
  const unmatchedStocks = []; const stocksNotSpecified = [];
  for (const [mode, file] of [['production', 'public/film/catalog.json'], ['demo', 'dev/film-public/film/catalog.json']]) {
    const catalog = await jsonIfExists(path.join(root, file));
    for (const roll of catalog?.rolls ?? []) {
      const stock = roll.film?.stock;
      if (!stock) { stocksNotSpecified.push({ mode, rollId: roll.id }); continue; }
      const cover = index.get(normalizeFilmStock(stock));
      if (cover) {
        used.add(cover.id);
        matchedRolls.push({ mode, rollId: roll.id, stock, coverId: cover.id });
      } else unmatchedStocks.push({ mode, rollId: roll.id, stock });
    }
  }
  return { matchedCoverIds: [...used].sort(), matchedRolls, unmatchedStocks, stocksNotSpecified,
    unusedByRollMetadata: covers.filter(cover => !used.has(cover.id)).map(cover => ({ id: cover.id, stock: cover.stock })),
    note: 'Unused by roll metadata does not mean unused in the interface: the independent packaging library intentionally exposes all available covers.' };
}

export async function importFilmCovers({ root = repositoryRoot, sourceDirectory = path.resolve(root, process.env.FILM_COVERS_SOURCE ?? '../film-covers'), definitions = coverDefinitions, policy = sourcePolicy } = {}) {
  const target = locations(root);
  for (const file of Object.values(target)) await noSymlinks(root, file);
  const oldAssets = await readdir(target.assets, { withFileTypes: true }).catch(error => { if (error.code === 'ENOENT') return []; throw error; });
  for (const entry of oldAssets) if (!entry.isFile() || !owned(`film-stock-covers/${entry.name}`)) throw new Error(`Unexpected cover-directory entry ${entry.name}; no files deleted or written`);
  createStockCoverIndex(definitions);
  for (const definition of definitions) {
    if (!/^[a-z0-9-]+$/.test(definition.id) || path.basename(definition.file) !== definition.file) throw new Error(`Invalid cover definition path: ${definition.id}`);
  }
  if (new Set(definitions.map(item => item.id)).size !== definitions.length) throw new Error('Duplicate cover definition ID');
  const discovery = await discoverCoverSources(sourceDirectory, definitions);
  const previous = await jsonIfExists(target.audit);
  const previousByFile = new Map((previous?.sources ?? []).map(item => [item.file, item]));
  const covers = []; const sources = []; const pending = new Map(); let generated = 0; let reused = 0;
  for (const definition of discovery.selected) {
    const bytes = await readFile(path.join(sourceDirectory, definition.file)); const sourceHash = sha256(bytes);
    const image = sharp(bytes, { failOn: 'error' }); const metadata = await image.metadata();
    if (!['jpeg', 'png', 'webp'].includes(metadata.format) || (metadata.pages ?? 1) > 1) throw new Error(`${definition.file}: expected a single-frame JPEG, PNG or WebP`);
    let embeddedRestriction;
    for (const section of ['exif', 'iptc', 'xmp']) if (metadata[section]) {
      const condition = metadata[section].toString('utf8').match(distributionRestriction)?.[0] ?? metadata[section].toString('utf16le').match(distributionRestriction)?.[0];
      if (condition) embeddedRestriction = { section, condition };
    }
    if (embeddedRestriction) { discovery.restrictedSourceImages.push({ file: definition.file, stock: definition.stock, reason: 'Explicit distribution limitation in image metadata', notices: [embeddedRestriction] }); continue; }
    const hash = sha256(`${sourceHash}\n${JSON.stringify(coverProcessing)}`).slice(0, 12);
    const relative = `film-stock-covers/${definition.id}-${hash}.webp`;
    const file = path.join(root, 'public', relative); await noSymlinks(root, file);
    const old = previousByFile.get(definition.file);
    let output;
    if (old?.sha256 === sourceHash && old?.output?.path === relative) {
      try {
        const inspected = await inspectDerivative(file, old.output);
        if (inspected.sha256 === old.output.sha256) output = { ...old.output, ...inspected };
      } catch { /* Missing/corrupted derivatives can be recreated from read-only sources. */ }
    }
    if (output) reused++;
    else {
      const result = await image.autoOrient().resize({ width: coverProcessing.maxWidth, height: coverProcessing.maxHeight, fit: 'inside', withoutEnlargement: true })
        .flatten({ background: '#fff' }).withIccProfile('srgb').webp({ quality: coverProcessing.quality, effort: coverProcessing.effort }).toBuffer({ resolveWithObject: true });
      output = { path: relative, width: result.info.width, height: result.info.height, bytes: result.data.length, sha256: sha256(result.data) };
      pending.set(file, result.data); generated++;
    }
    const { id, stock, alt, aliases } = definition;
    covers.push({ id, stock, alt, aliases, path: relative, width: output.width, height: output.height });
    sources.push({ file: definition.file, id, stock, identification: definition.identification, ...(definition.inferenceNote ? { inferenceNote: definition.inferenceNote } : {}), bytes: bytes.length, sha256: sourceHash, width: metadata.width, height: metadata.height,
      format: metadata.format, space: metadata.space, orientation: metadata.orientation ?? null, hasAlpha: metadata.hasAlpha,
      hasIcc: !!metadata.icc, embeddedText: embeddedText(metadata), ...(definition.correction ? { correction: definition.correction } : {}), output });
    sources.at(-1).visualInspection = visualReview.files[definition.file] === sourceHash ? { status: 'checked', date: visualReview.reviewDate } : { status: 'not-checked-for-current-bytes' };
  }
  createStockCoverIndex(covers);
  const report = { schemaVersion: 1, missingSourceFiles: discovery.missingSourceFiles, unmappedSourceImages: discovery.unrecognizedSourceImages,
    duplicateSourceImages: discovery.duplicateSourceImages, conflicts: discovery.conflicts, restrictedSourceImages: discovery.restrictedSourceImages,
    ignoredSourceFiles: discovery.ignoredSourceFiles, sourceNotes: discovery.notes.map(({ text, ...note }) => note),
    inferredCovers: sources.filter(source => source.identification === 'filename-inference').map(source => ({ file: source.file, stock: source.stock, reason: source.inferenceNote })), ...await coverUsage(root, covers) };
  const audit = { schemaVersion: 1, source: 'User-supplied configured cover directory; read-only; absolute local path is not serialized', policy, processing: coverProcessing, sourceNotes: discovery.notes,
    observations: ['The initial 38-file source set was visually inspected as a contact sheet; per-file visualInspection checksums distinguish that set from later replacements.', 'The initial Crystal range visibly contains BY YUE FILMS lettering; this is an observed marking, not verified upstream copyright ownership.', 'No LICENSE, README, origin URL, local-only notice or no-distribution notice accompanied the initial 38 JPEG files.'],
    totalSourceBytes: sources.reduce((sum, item) => sum + item.bytes, 0), totalOutputBytes: sources.reduce((sum, item) => sum + item.output.bytes, 0), sources };
  for (const source of sources) if (sha256(await readFile(path.join(sourceDirectory, source.file))) !== source.sha256) throw new Error(`${source.file}: source changed while importing; previous output retained`);
  // All input/metadata checks and conversions finish before publishing any file.
  for (const [file, bytes] of pending) await writeIfChanged(file, bytes);
  await writeIfChanged(target.manifest, jsonText({ schemaVersion: 1, covers }));
  await writeIfChanged(target.audit, jsonText(audit));
  await writeIfChanged(target.report, jsonText(report));
  const paths = new Set(covers.map(cover => cover.path));
  let removed = 0;
  await mkdir(target.assets, { recursive: true });
  for (const entry of await readdir(target.assets, { withFileTypes: true })) {
    const relative = `film-stock-covers/${entry.name}`;
    if (entry.isFile() && owned(relative) && !paths.has(relative)) { await rm(path.join(target.assets, entry.name)); removed++; }
  }
  await validateFilmCovers({ root });
  return { covers: covers.length, generated, reused, removed, sourceBytes: audit.totalSourceBytes, outputBytes: audit.totalOutputBytes, report };
}

export async function validateFilmCovers({ root = repositoryRoot } = {}) {
  const target = locations(root); for (const file of Object.values(target)) await noSymlinks(root, file);
  const catalog = await jsonIfExists(target.manifest); const audit = await jsonIfExists(target.audit);
  if (catalog?.schemaVersion !== 1 || !Array.isArray(catalog.covers) || !Array.isArray(audit?.sources)) throw new Error('Missing or invalid generated cover manifest/source audit');
  createStockCoverIndex(catalog.covers);
  const sourceById = new Map(audit.sources.map(source => [source.id, source])); const paths = new Set();
  for (const cover of catalog.covers) {
    if (!owned(cover.path) || paths.has(cover.path) || !cover.stock || !cover.alt) throw new Error(`Invalid cover mapping: ${cover.id}`);
    paths.add(cover.path); const source = sourceById.get(cover.id);
    if (!source || source.output.path !== cover.path) throw new Error(`Missing source record: ${cover.id}`);
    const file = path.join(root, 'public', cover.path); await noSymlinks(root, file);
    const actual = await inspectDerivative(file, cover);
    if (actual.sha256 !== source.output.sha256) throw new Error(`Cover content hash mismatch: ${cover.id}`);
  }
  for (const entry of await readdir(target.assets, { withFileTypes: true })) {
    if (!entry.isFile() || !paths.has(`film-stock-covers/${entry.name}`)) throw new Error(`Unexpected/unreferenced cover asset: ${entry.name}; not deleted`);
  }
  return { covers: catalog.covers.length, ...await coverUsage(root, catalog.covers) };
}

/** Refresh after a later film import without reading private source artwork. */
export async function refreshCoverUsage({ root = repositoryRoot } = {}) {
  const target = locations(root); await noSymlinks(root, target.report);
  const catalog = await jsonIfExists(target.manifest);
  if (!catalog || !Array.isArray(catalog.covers)) throw new Error('Import the cover library before refreshing its usage report');
  const previous = await jsonIfExists(target.report) ?? { schemaVersion: 1 };
  const report = { ...previous, ...await coverUsage(root, catalog.covers) };
  const changed = await writeIfChanged(target.report, jsonText(report));
  return { changed, ...report };
}
