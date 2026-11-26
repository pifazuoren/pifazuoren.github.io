import { copyFile, mkdir, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeReadingPages } from './reading-pages.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const output = process.argv.includes('--demo') ? 'dist-film-demo' : 'dist';
const inventory = JSON.parse(await readFile(join(root, 'docs/audit/legacy-inventory.json'), 'utf8'));
const unchangedRoutes = inventory.files.filter(({ path }) => path !== 'index.html' && path !== 'README.md');

// Retain a byte-identical published archive before adapting active reading routes.
for (const file of inventory.files) {
  const source = join(root, 'public/legacy', file.path);
  const bytes = await readFile(source);
  if (createHash('sha256').update(bytes).digest('hex') !== file.sha256) throw new Error(`Original legacy archive changed unexpectedly: ${file.path}`);
  const destination = join(root, output, 'legacy/original', file.path);
  await mkdir(dirname(destination), { recursive: true });
  await copyFile(source, destination);
}

// Keep all old URLs. Only the explicit reading routes receive a new wrapper below.
for (const file of unchangedRoutes) {
  const source = join(root, file.path);
  const bytes = await readFile(source);
  const hash = createHash('sha256').update(bytes).digest('hex');
  if (hash !== file.sha256) {
    throw new Error(`Preserved source changed unexpectedly: ${file.path}`);
  }
  const destination = join(root, output, file.path);
  await mkdir(dirname(destination), { recursive: true });
  await copyFile(source, destination);
}

await copyFile(join(root, 'THIRD_PARTY_NOTICES.md'), join(root, output, 'THIRD_PARTY_NOTICES.md'));
await writeReadingPages(root, output);
console.log(`Preserved all ${inventory.files.length} original files in ${output}/legacy/original; kept ${unchangedRoutes.length} old routes, with Home and reading wrappers updated only for Desk Notes.`);
