import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { imageVariants, ownedPath, validateCatalogData } from './schema.mjs';
import { inspectImage } from './images.mjs';
import { noSymlinks, pathsFor, repositoryRoot } from './io.mjs';

export async function validateFilm({ root = repositoryRoot, demo = false, catalog, assetRoot, checkOrphans = true, strictFiles = true } = {}) {
  const paths = pathsFor(root, demo);
  const base = assetRoot ?? paths.assetRoot;
  await noSymlinks(root, paths.output);
  const data = catalog ?? JSON.parse(await readFile(paths.catalog, 'utf8'));
  validateCatalogData(data, { demo });
  const checked = new Map();
  for (const roll of data.rolls) for (const photo of roll.photos) {
    const label = `roll[${roll.id}].photo[${photo.id}]`;
    // Resizing rounds each dimension to an integer and clamps thin dimensions
    // to 1px. Compare ratio intervals rather than a fixed 2px width tolerance.
    const ratioRange = image => [Math.max(0, image.width - 1) / (image.height + 1), (image.width + 1) / Math.max(0, image.height - 1)];
    const displayRange = ratioRange(photo.display);
    for (const variant of imageVariants(photo)) {
      const target = path.join(base, variant.path);
      const monochrome = variant.path === photo.monochromeThumbnail.path;
      if (checked.has(variant.path)) {
        const previous = checked.get(variant.path);
        if (previous.width !== variant.width || previous.height !== variant.height) throw new Error(`${label}: inconsistent dimensions for shared path ${variant.path}`);
        continue;
      }
      await noSymlinks(base, target);
      try {
        const variantRange = ratioRange(variant);
        if (Math.max(displayRange[0], variantRange[0]) > Math.min(displayRange[1], variantRange[1])) throw new Error('variant aspect ratio differs from display image');
        checked.set(variant.path, await inspectImage(target, variant, { monochrome }));
      } catch (error) { throw new Error(`${label} ${variant.path}: ${error.message}`); }
    }
  }
  const orphans = [];
  if (checkOrphans || strictFiles) {
    async function walk(directory) {
      let entries;
      try { entries = await readdir(directory, { withFileTypes: true }); }
      catch (error) { if (error.code === 'ENOENT') return; throw error; }
      for (const entry of entries) {
        const file = path.join(directory, entry.name);
        if (entry.isSymbolicLink()) throw new Error(`Symlink in owned generated directory: ${file}`);
        if (entry.isDirectory()) await walk(file);
        else if (entry.isFile()) {
          const relative = path.relative(base, file).split(path.sep).join('/');
          if (relative === 'film/catalog.json') continue;
          if (strictFiles && !checked.has(relative)) throw new Error(`Unexpected public film file (not deleted): ${relative}; only catalog.json and referenced derivatives may be published`);
          if (checkOrphans && ownedPath(relative) && !checked.has(relative)) orphans.push(relative);
        }
      }
    }
    await walk(path.join(base, strictFiles ? 'film' : 'film/generated'));
    if (orphans.length) throw new Error(`Unreferenced generated assets remain (may expose withdrawn content): ${orphans.join(', ')}`);
  }
  return { rolls: data.rolls.length, photos: data.rolls.reduce((count, roll) => count + roll.photos.length, 0), assets: checked.size };
}
