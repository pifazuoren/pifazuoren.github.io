import { copyFile, mkdir, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const inventory = JSON.parse(await readFile(join(root, 'docs/audit/legacy-inventory.json'), 'utf8'));
const unchangedRoutes = inventory.files.filter(({ path }) => path !== 'index.html' && path !== 'README.md');

// Vite copies public/legacy verbatim. Keep the old blog and image URLs working too.
for (const file of unchangedRoutes) {
  const source = join(root, file.path);
  const bytes = await readFile(source);
  const hash = createHash('sha256').update(bytes).digest('hex');
  if (hash !== file.sha256) {
    throw new Error(`Preserved source changed unexpectedly: ${file.path}`);
  }
  const destination = join(root, 'dist', file.path);
  await mkdir(dirname(destination), { recursive: true });
  await copyFile(source, destination);
}

await copyFile(join(root, 'THIRD_PARTY_NOTICES.md'), join(root, 'dist/THIRD_PARTY_NOTICES.md'));
console.log(`Preserved ${unchangedRoutes.length} original blog/image URLs in dist; original homepage remains at /legacy/.`);
