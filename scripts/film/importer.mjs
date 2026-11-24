import { copyFile, mkdir, mkdtemp, readFile, readdir, realpath, rm } from 'node:fs/promises';
import path from 'node:path';
import { imageVariants, modeProvenance, ownedPath, publicPhotoMetadata, publicRollMetadata, validateCatalogData } from './schema.mjs';
import { contained, jsonText, noSymlinks, optionalBytes, pathsFor, repositoryRoot, sha256, sourceImage, writeIfChanged } from './io.mjs';
import { generateImages, processing, processingKey } from './images.mjs';
import { validateFilm } from './validator.mjs';

async function ownedFiles(assetRoot) {
  const found = [];
  async function walk(directory) {
    let entries;
    try { entries = await readdir(directory, { withFileTypes: true }); }
    catch (error) { if (error.code === 'ENOENT') return; throw error; }
    for (const entry of entries) {
      const file = path.join(directory, entry.name);
      if (entry.isSymbolicLink()) throw new Error(`Refusing symlink in generated output: ${file}`);
      if (entry.isDirectory()) await walk(file);
      else if (entry.isFile()) {
        const relative = path.relative(assetRoot, file).split(path.sep).join('/');
        if (ownedPath(relative)) found.push(relative);
      }
    }
  }
  await walk(path.join(assetRoot, 'film/generated'));
  return found;
}

export async function importFilm({ root = repositoryRoot, demo = false, sourcePath } = {}) {
  const paths = pathsFor(root, demo);
  const source = path.resolve(sourcePath ?? paths.source);
  await noSymlinks(root, paths.output);
  await noSymlinks(root, paths.cache);
  const sourceActual = await realpath(source).catch(error => { throw new Error(`Source manifest ${source}: ${error.message}`); });
  // Private editing inputs must never be stored in either publishable public tree.
  for (const publicDirectory of [path.join(root, 'public'), path.join(root, 'dev/film-public')]) {
    const publicActual = await realpath(publicDirectory).catch(error => { if (error.code === 'ENOENT') return publicDirectory; throw error; });
    if (contained(publicActual, sourceActual)) throw new Error(`Source manifest cannot be inside a public asset directory: ${source}`);
  }
  const sourceBytes = await readFile(sourceActual);
  const input = validateCatalogData(JSON.parse(sourceBytes), { source: true, demo });
  const chosen = input.rolls.filter(roll => roll.publication === 'published' && roll.provenance === modeProvenance(demo));
  const summary = { mode: demo ? 'demo' : 'production', rolls: 0, photos: 0, generated: 0, reused: 0,
    skippedRolls: input.rolls.length - chosen.length, skippedPhotos: 0, removedAssets: 0, catalogChanged: false };
  const selectedPhotos = [];
  for (const roll of chosen) for (const photo of roll.photos) {
    if (photo.publication !== 'published') { summary.skippedPhotos++; continue; }
    const label = `roll[${roll.id}].photo[${photo.id}]`;
    const image = await sourceImage(path.dirname(sourceActual), photo.file, label);
    for (const publicDirectory of [path.join(root, 'public'), path.join(root, 'dev/film-public')]) {
      if (contained(publicDirectory, image.path)) throw new Error(`${label}.file: original scans cannot be read from a public asset directory`);
    }
    selectedPhotos.push({ roll, photo, label, sourcePath: image.path, sourceHash: sha256(image.bytes), hash: processingKey(image.bytes) });
  }

  // Lock only our importer, not the site's ordinary build or read-only validator.
  await mkdir(paths.cache, { recursive: true });
  const lock = path.join(paths.cache, 'import.lock');
  try { await mkdir(lock); }
  catch (error) {
    if (error.code === 'EEXIST') throw new Error(`Another import is active, or an interrupted import left ${lock}; remove only this empty lock directory after confirming no importer runs.`);
    throw error;
  }
  let stage;
  try {
    const previousBytes = await optionalBytes(path.join(paths.cache, 'state.json'));
    let previous = { entries: {} };
    if (previousBytes) {
      try { previous = JSON.parse(previousBytes); } catch { /* A damaged cache is rebuildable. */ }
    }
    stage = await mkdtemp(path.join(paths.cache, 'staging-'));
    const entries = {}; const byPhoto = new Map();
    for (const item of selectedPhotos) {
      const key = `${item.roll.id}/${item.photo.id}`;
      let cached = previous.entries?.[key];
      let validCache = cached?.hash === item.hash && cached?.variants && cached?.hashes;
      if (validCache) {
        try {
          const variants = imageVariants(cached.variants);
          if (!variants.every(variant => ownedPath(variant.path) && variant.path.startsWith(`film/generated/${key}/`))) validCache = false;
          for (const variant of variants) {
            if (!validCache) break;
            const target = path.join(paths.assetRoot, variant.path);
            await noSymlinks(root, target);
            const bytes = await optionalBytes(target);
            if (!bytes || sha256(bytes) !== cached.hashes[variant.path]) validCache = false;
          }
        } catch { validCache = false; }
      }
      if (validCache) {
        for (const relative of new Set(imageVariants(cached.variants).map(variant => variant.path))) {
          const target = path.join(stage, relative);
          await mkdir(path.dirname(target), { recursive: true });
          await copyFile(path.join(paths.assetRoot, relative), target);
        }
        summary.reused++;
      } else {
        try {
          const bytes = await readFile(item.sourcePath);
          if (sha256(bytes) !== item.sourceHash) throw new Error('source changed during import');
          cached = { hash: item.hash, ...await generateImages({ bytes, stageRoot: stage, rollId: item.roll.id, photoId: item.photo.id, hash: item.hash }) };
        }
        catch (error) { throw new Error(`${item.label}.file: ${error.message}`); }
        summary.generated++;
      }
      entries[key] = cached;
      byPhoto.set(item.photo.id, { ...publicPhotoMetadata(item.photo), ...cached.variants });
    }

    const catalog = { schemaVersion: 1, rolls: [] };
    for (const roll of chosen) {
      const photos = roll.photos.filter(photo => photo.publication === 'published').map(photo => byPhoto.get(photo.id)).sort((a, b) => a.order - b.order);
      if (!photos.length) { summary.skippedRolls++; continue; }
      catalog.rolls.push({ ...publicRollMetadata(roll), coverPhotoId: roll.coverPhotoId ?? photos[0].id, photos });
    }
    const validated = await validateFilm({ root, demo, catalog, assetRoot: stage, checkOrphans: true });
    summary.rolls = validated.rolls; summary.photos = validated.photos;
    // Detect files replaced during the import; never commit a mixed snapshot.
    if (!(await readFile(sourceActual)).equals(sourceBytes)) throw new Error('Source manifest changed during import; previous public result retained');
    for (const item of selectedPhotos) if (sha256(await readFile(item.sourcePath)) !== item.sourceHash) throw new Error(`${item.label}.file: source changed during import; previous public result retained`);

    const references = new Set(catalog.rolls.flatMap(roll => roll.photos.flatMap(photo => imageVariants(photo).map(variant => variant.path))));
    const obsolete = (await ownedFiles(paths.assetRoot)).filter(relative => !references.has(relative));
    // Preflight every destination before any publication changes. All parsing,
    // image conversion and decoding above happen in the private staging tree.
    for (const relative of [...references, ...obsolete]) await noSymlinks(root, path.join(paths.assetRoot, relative));
    await noSymlinks(root, paths.catalog);
    const cacheText = jsonText({ schemaVersion: 1, processing, entries });
    for (const relative of references) await writeIfChanged(path.join(paths.assetRoot, relative), await readFile(path.join(stage, relative)));
    summary.catalogChanged = await writeIfChanged(paths.catalog, jsonText(catalog));
    await writeIfChanged(path.join(paths.cache, 'state.json'), cacheText);
    // Only exact generator-owned filenames, never arbitrary public files or scans.
    for (const relative of obsolete) { await rm(path.join(paths.assetRoot, relative)); summary.removedAssets++; }
    // Preserve unknown files; the separate build validator refuses to publish
    // them. Import is not authorized to delete arbitrary local assets.
    await validateFilm({ root, demo, strictFiles: false });
    return summary;
  } finally {
    if (stage) await rm(stage, { recursive: true, force: true });
    await rm(lock, { recursive: true, force: true });
  }
}
