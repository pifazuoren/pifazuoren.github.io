import { createHash, randomUUID } from 'node:crypto';
import { lstat, mkdir, readFile, realpath, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const repositoryRoot = fileURLToPath(new URL('../..', import.meta.url));
export const sha256 = data => createHash('sha256').update(data).digest('hex');
export const jsonText = data => `${JSON.stringify(data, null, 2)}\n`;
export function pathsFor(root = repositoryRoot, demo = false) {
  const assetRoot = path.join(root, demo ? 'dev/film-public' : 'public');
  return { root, assetRoot, output: path.join(assetRoot, 'film'), catalog: path.join(assetRoot, 'film/catalog.json'),
    cache: path.join(root, '.cache/film', demo ? 'demo' : 'production'),
    source: path.join(root, demo ? 'dev/film-source/rolls.json' : 'private-film/rolls.json') };
}
export function contained(parent, child) {
  const relative = path.relative(parent, child);
  return relative === '' || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative));
}
export async function noSymlinks(root, target) {
  if (!contained(root, target)) throw new Error(`Path escapes expected root: ${target}`);
  for (let current = root, parts = path.relative(root, target).split(path.sep), index = -1; index < parts.length; index++) {
    if (index >= 0 && parts[index]) current = path.join(current, parts[index]);
    try { if ((await lstat(current)).isSymbolicLink()) throw new Error(`Refusing symlink in managed path: ${current}`); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
}
export async function optionalBytes(file) {
  try { return await readFile(file); } catch (error) { if (error.code === 'ENOENT') return null; throw error; }
}
export async function sourceImage(sourceDirectory, relative, label) {
  const actual = await realpath(path.resolve(sourceDirectory, relative)).catch(error => { throw new Error(`${label}.file: ${error.message}`); });
  const base = await realpath(sourceDirectory);
  if (!contained(base, actual)) throw new Error(`${label}.file: source symlink escapes manifest directory`);
  const stat = await lstat(actual);
  if (!stat.isFile()) throw new Error(`${label}.file: expected a regular image file`);
  return { path: actual, bytes: await readFile(actual) };
}
export async function writeIfChanged(file, bytes) {
  const value = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes);
  const previous = await optionalBytes(file);
  if (previous?.equals(value)) return false;
  await mkdir(path.dirname(file), { recursive: true });
  const temporary = `${file}.tmp-${randomUUID()}`;
  await writeFile(temporary, value, { flag: 'wx' });
  await rename(temporary, file);
  return true;
}
export function parseArgs(argv, { source = false } = {}) {
  const result = { demo: false };
  for (let index = 0; index < argv.length; index++) {
    if (argv[index] === '--demo') result.demo = true;
    else if (source && argv[index] === '--source' && argv[index + 1] && !argv[index + 1].startsWith('--')) result.sourcePath = path.resolve(argv[++index]);
    else throw new Error(`Unknown or incomplete argument: ${argv[index]}`);
  }
  return result;
}
