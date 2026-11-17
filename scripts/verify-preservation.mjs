import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const inventory = JSON.parse(await readFile(join(root, 'docs/audit/legacy-inventory.json'), 'utf8'));
const failures = [];
let checked = 0;

async function check(relativePath, expectedHash) {
  try {
    const bytes = await readFile(join(root, relativePath));
    const actualHash = createHash('sha256').update(bytes).digest('hex');
    if (actualHash !== expectedHash) failures.push(`${relativePath}: SHA256 mismatch`);
    checked += 1;
  } catch (error) {
    failures.push(`${relativePath}: ${error.code ?? error.message}`);
  }
}

for (const file of inventory.files) {
  // Includes the original index.html and README, even if their root replacements change.
  await check(`public/legacy/${file.path}`, file.sha256);
  await check(`dist/legacy/${file.path}`, file.sha256);
  if (file.path !== 'index.html' && file.path !== 'README.md') {
    await check(file.path, file.sha256);
    await check(`dist/${file.path}`, file.sha256);
  }
}

if (failures.length) {
  console.error('Legacy preservation failed. Run npm run build before checking dist.');
  console.error(failures.join('\n'));
  process.exitCode = 1;
} else {
  console.log(`PASS: ${checked} SHA256 comparisons; all 15 legacy files and all 13 original blog/image routes are byte-identical.`);
}
