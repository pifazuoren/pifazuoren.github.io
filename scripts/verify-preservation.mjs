import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readingRoutes } from './reading-pages.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const inventory = JSON.parse(await readFile(join(root, 'docs/audit/legacy-inventory.json'), 'utf8'));
const output = process.argv.includes('--demo') ? 'dist-film-demo' : 'dist';
const renderedRoutes = await readingRoutes(root);
const failures = [];
let originalChecks = 0;
let readingChecks = 0;

async function check(relativePath, expectedHash, reading = false) {
  try {
    const bytes = await readFile(join(root, relativePath));
    const actualHash = createHash('sha256').update(bytes).digest('hex');
    if (actualHash !== expectedHash) failures.push(`${relativePath}: SHA256 mismatch`);
    if (reading) readingChecks += 1; else originalChecks += 1;
  } catch (error) {
    failures.push(`${relativePath}: ${error.code ?? error.message}`);
  }
}

for (const file of inventory.files) {
  // Includes the original index.html and README, even if their root replacements change.
  await check(`public/legacy/${file.path}`, file.sha256);
  await check(`${output}/legacy/original/${file.path}`, file.sha256);
  const legacyReading = renderedRoutes.get(`/legacy/${file.path}`);
  await check(`${output}/legacy/${file.path}`, legacyReading ? createHash('sha256').update(legacyReading).digest('hex') : file.sha256, !!legacyReading);
  if (file.path !== 'index.html' && file.path !== 'README.md') {
    await check(file.path, file.sha256);
    const reading = renderedRoutes.get(`/${file.path}`);
    await check(`${output}/${file.path}`, reading ? createHash('sha256').update(reading).digest('hex') : file.sha256, !!reading);
  }
}
await check(`${output}/reading.css`, createHash('sha256').update(await readFile(join(root, 'src/apps/reading.css'))).digest('hex'), true);

if (failures.length) {
  console.error(`Legacy preservation failed. Rebuild ${output} before checking it.`);
  console.error(failures.join('\n'));
  process.exitCode = 1;
} else {
  console.log(`PASS: ${originalChecks} original SHA256 comparisons preserve all 15 legacy files; ${readingChecks} explicit reading-page/style comparisons verify the compatible routes and current Home links.`);
}
