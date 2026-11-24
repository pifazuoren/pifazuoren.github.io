import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const lock = JSON.parse(await readFile(join(root, 'package-lock.json'), 'utf8'));
const project = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
const requiredRuntimeNames = ['react', 'react-dom', 'scheduler', 'yet-another-react-lightbox'];
const reportPath = join(root, 'docs/audit/dependency-licenses.md');
const runtimePath = join(root, 'public/licenses/runtime.txt');
const missing = [];

if (!lock.packages) {
  throw new Error('A package-lock.json with a packages inventory is required. Run npm install first.');
}

async function optionalRead(path) {
  try {
    return await readFile(path, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

function licenseLabel(value) {
  if (!value) return null;
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.map(licenseLabel).filter(Boolean).join('; ') || null;
  if (typeof value === 'object') return value.type ?? JSON.stringify(value);
  return String(value);
}

function cell(value) {
  return String(value ?? '').replaceAll('|', '\\|').replaceAll('\n', ' ');
}

function packageScope(name, record) {
  if (Object.hasOwn(project.dependencies ?? {}, name)) return 'Direct runtime';
  if (Object.hasOwn(project.devDependencies ?? {}, name)) return 'Direct development';
  return record.dev ? 'Transitive development' : 'Transitive runtime';
}

async function inspectPackage(relativePath, record) {
  const directory = join(root, relativePath);
  const rawPackage = await optionalRead(join(directory, 'package.json'));
  const installed = rawPackage !== null;
  const pkg = installed ? JSON.parse(rawPackage) : null;
  const name = pkg?.name ?? record.name ?? relativePath.split('node_modules/').at(-1);
  const version = pkg?.version ?? record.version ?? 'UNKNOWN';
  const declaredLicense = licenseLabel(pkg?.license ?? pkg?.licenses);
  const lockLicense = licenseLabel(record.license);
  const evidence = declaredLicense
    ? `${relativePath}/package.json`
    : lockLicense
      ? `package-lock.json: ${relativePath}`
      : 'No license declaration found';
  const documents = [];

  if (installed) {
    const entries = await readdir(directory, { withFileTypes: true });
    for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      if (!entry.isFile() || !/^(?:licen[cs]e|copying|notice)(?:[._-].*)?$/i.test(entry.name)) continue;
      const text = await readFile(join(directory, entry.name), 'utf8');
      documents.push({
        path: `${relativePath}/${entry.name}`,
        name: entry.name,
        text,
        sha256: createHash('sha256').update(text).digest('hex'),
      });
    }
  }

  return {
    name,
    version,
    relativePath,
    installed,
    optional: record.optional === true,
    scope: packageScope(name, record),
    license: declaredLicense ?? lockLicense ?? 'UNKNOWN — no declaration; not inferred',
    evidence,
    documents,
    versionMismatch: installed && record.version && pkg.version !== record.version,
  };
}

const packages = [];
for (const [relativePath, record] of Object.entries(lock.packages)) {
  if (!relativePath || !relativePath.includes('node_modules/')) continue;
  packages.push(await inspectPackage(relativePath, record));
}
packages.sort((a, b) => a.name.localeCompare(b.name) || a.relativePath.localeCompare(b.relativePath));

const runtime = requiredRuntimeNames.map((name) => {
  const item = packages.find((pkg) => pkg.relativePath === `node_modules/${name}`);
  if (!item) missing.push(`${name}: missing from lockfile inventory`);
  else if (!item.installed) missing.push(`${name}: package is not installed`);
  else if (!item.documents.some((document) => /^(?:licen[cs]e|copying)(?:[._-].*)?$/i.test(document.name))) {
    missing.push(`${name}: no complete LICENSE/COPYING file found; license text was not guessed`);
  }
  return { name, item };
});
for (const pkg of packages) {
  if (pkg.versionMismatch) missing.push(`${pkg.relativePath}: installed and locked versions differ`);
}

const runtimeLines = [
  'THIRD-PARTY RUNTIME LICENSES',
  '',
  'This file accompanies the Macintosh 128K personal-site build.',
  'It contains the complete installed license and notice files for the browser runtime dependencies.',
  'Copyright statements below are copied verbatim from those files, not supplied or inferred by this project.',
  '',
];
for (const { name, item } of runtime) {
  runtimeLines.push('='.repeat(78), `${name} ${item?.version ?? 'UNKNOWN'}`);
  if (!item?.installed) {
    runtimeLines.push('MISSING: package/license is unavailable. Run npm install and regenerate before distribution.', '');
    continue;
  }
  runtimeLines.push(`Declared license: ${item.license}`, `Installed source: ${item.relativePath}`, '');
  if (!item.documents.length) runtimeLines.push('MISSING: no license/notice text found; no license text was inferred.', '');
  for (const document of item.documents) {
    runtimeLines.push(`--- ${document.path} ---`, `SHA256: ${document.sha256}`, '', document.text, '');
  }
}

const installedCount = packages.filter((pkg) => pkg.installed).length;
const report = [
  '# Dependency license audit',
  '',
  'Generated by `node scripts/dependency-licenses.mjs` from this checkout’s `package-lock.json` and installed `node_modules`.',
  'Regenerate after any dependency change and before `npm run build`.',
  '',
  `The lockfile records ${packages.length} dependency entries; ${installedCount} are installed on this host.`,
  'Platform-specific optional entries may appear only in the lockfile. Their license declarations are recorded as lockfile evidence; their actual license files have not been inspected.',
  'A declaration is metadata, not a claim that every file has been legally reviewed. Missing declarations or license files are explicitly marked.',
  '',
  '## Distributed production notices',
  '',
  '`public/licenses/runtime.txt` contains full installed LICENSE/NOTICE text for `react`, `react-dom`, `scheduler`, and `yet-another-react-lightbox`, including their original copyright lines.',
  'Vite copies this file unchanged to `dist/licenses/runtime.txt`; retain it when publishing the build. Development/build dependencies are documented below and are not imported as browser runtime libraries by this project.',
  '',
  '## Complete locked dependency inventory',
  '',
  '| Dependency | Version | Role | Declared license | Installation / license files | Declaration evidence |',
  '|---|---|---|---|---|---|',
];

for (const pkg of packages) {
  const files = pkg.documents.map((document) => document.name).join(', ');
  const status = pkg.installed
    ? files || 'Installed; no top-level LICENSE/COPYING/NOTICE file found'
    : `Not installed${pkg.optional ? ' (optional/platform entry)' : ''}; license text not inspected`;
  report.push(`| ${cell(pkg.name)} | ${cell(pkg.version)} | ${cell(pkg.scope)} | ${cell(pkg.license)} | ${cell(status)} | ${cell(pkg.evidence)} |`);
}

report.push('', '## Installed license-file evidence', '', '| Exact file | SHA256 |', '|---|---|');
for (const pkg of packages) {
  for (const document of pkg.documents) report.push(`| ${cell(document.path)} | ${document.sha256} |`);
}
report.push('', '## Audit limits and failures', '');
if (missing.length) report.push(...missing.map((failure) => `- **MISSING / MISMATCH:** ${failure}`));
else report.push('- All required runtime packages have complete license files; installed package versions match the lockfile.');
report.push(
  '- Source artwork, historical photographs, Apple marks, legacy fonts, and original site assets are outside this npm inventory; see the separate visual/source notices and legacy audit.',
  '- Only top-level license/notice documents in each installed package are inventoried; no missing declaration is filled by assuming MIT or another license.',
  '',
);

await mkdir(dirname(reportPath), { recursive: true });
await mkdir(dirname(runtimePath), { recursive: true });
await writeFile(reportPath, report.join('\n'));
await writeFile(runtimePath, runtimeLines.join('\n'));
console.log(`Wrote dependency-licenses.md (${packages.length} locked entries) and public/licenses/runtime.txt.`);
if (missing.length) {
  console.error(missing.join('\n'));
  process.exitCode = 1;
}
