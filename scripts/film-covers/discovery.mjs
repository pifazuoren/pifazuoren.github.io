import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { sha256 } from '../film/io.mjs';
import { createStockCoverIndex, normalizeFilmStock } from './match.mjs';

const brands = new Map(Object.entries({ kodak: 'Kodak', fuji: 'Fujifilm', fujifilm: 'Fujifilm', fujicolor: 'Fujifilm', fujichrome: 'Fujifilm',
  cinestill: 'CineStill', ilford: 'Ilford', kentmere: 'Kentmere', fomapan: 'Fomapan', foma: 'Fomapan', rollei: 'Rollei',
  agfa: 'Agfa', agfaphoto: 'AgfaPhoto', adox: 'Adox', lomography: 'Lomography', lomo: 'Lomography', harman: 'Harman',
  orwo: 'ORWO', lucky: 'Lucky', ferrania: 'Ferrania', washi: 'Washi', polaroid: 'Polaroid', bergger: 'Bergger', dubble: 'Dubble', revolog: 'Revolog', crystal: 'Crystal' }));
const genericNames = new Set(['scan', 'image', 'img', 'photo', 'picture', 'cover', 'film', 'untitled', 'unknown', 'sample', 'example', 'test', 'new', 'copy', 'final']);
const words = { hp5: 'HP5', fp4: 'FP4', xp2: 'XP2', panf: 'Pan F', trix: 'Tri-X', tmax: 'T-Max', colorplus: 'ColorPlus', ultramax: 'UltraMax' };
const titleWord = word => words[word] ?? (/\d/.test(word) ? word.toUpperCase() : word[0].toUpperCase() + word.slice(1));
export const distributionRestriction = /(?:do not (?:re)?distribute|not for (?:re)?distribution|no (?:re)?distribution(?!\s+(?:restrictions?|limitations?|limits?|conditions?)\b)|non[- ]redistributable|local[- ]only|(?:for )?local use only|for (?:personal|private) use only|禁止(?:传播|分发|转载|发布)|仅限本地|仅供(?:个人|私人|本地)|不得(?:分发|转载|发布))/i;

export function inferCoverIdentity(relativePath) {
  const stem = path.basename(relativePath, path.extname(relativePath)).normalize('NFKC').toLowerCase();
  if (!/^[a-z0-9]+(?:[-_ ]+[a-z0-9]+)*$/.test(stem)) return { reason: 'Filename does not use a clear ASCII brand-model[-ISO] identity; add a manual definition.' };
  let tokens = stem.split(/[-_ ]+/);
  const parent = path.basename(path.dirname(relativePath)).toLowerCase();
  if (!brands.has(tokens[0]) && brands.has(parent)) tokens = [parent, ...tokens];
  if (tokens.length < 2 || genericNames.has(tokens[0]) || !/^[a-z]{2,}$/.test(tokens[0])) return { reason: 'Missing an identifiable brand and model; generic scan/image names are not film identities.' };
  const known = brands.has(tokens[0]);
  if (genericNames.has(tokens[1])) return { reason: 'A generic image/scan label is not an identifiable film model, including inside a brand folder.' };
  if (!tokens.slice(1).some(token => /[a-z]/.test(token))) return { reason: 'A brand plus ISO alone does not identify a unique film model.' };
  if (!known && (tokens.length < 3 || !/^[1-9]\d{1,4}[a-z]?$/.test(tokens.at(-1)))) return { reason: 'Unknown brand without an explicit model and ISO; record an alias/definition instead of guessing.' };
  const brand = brands.get(tokens[0]) ?? titleWord(tokens[0]);
  const stock = [brand, ...tokens.slice(1).map(titleWord)].join(' ');
  const id = [brand.toLowerCase(), ...tokens.slice(1)].join('-');
  return { cover: { id, stock, aliases: [tokens.join(' '), tokens.join('-')], alt: `${stock} film packaging artwork` },
    reason: known ? 'Inferred from a named film brand and model in the file/path.' : 'Inferred from an explicit brand-model-ISO filename; brand identity is not independently verified.' };
}

export async function discoverCoverSources(sourceDirectory, definitions) {
  const images = []; const notes = []; const ignoredSourceFiles = [];
  async function walk(relative = '') {
    const entries = (await readdir(path.join(sourceDirectory, relative), { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const file = relative ? `${relative}/${entry.name}` : entry.name;
      if (entry.name.startsWith('.')) { ignoredSourceFiles.push({ file, reason: 'hidden file/directory' }); continue; }
      if (entry.isDirectory()) { await walk(file); continue; }
      if (!entry.isFile()) { ignoredSourceFiles.push({ file, reason: 'symlink/non-regular entry is not followed' }); continue; }
      if (/\.(?:jpe?g|png|webp)$/i.test(entry.name)) images.push(file);
      else if (/\.(?:md|txt|rst|json|ya?ml)$/i.test(entry.name) || /^(?:readme|licen[cs]e|copying|notice|credits|sources?)$/i.test(entry.name)) {
        const bytes = await readFile(path.join(sourceDirectory, file)); const text = bytes.toString('utf8');
        notes.push({ file, sha256: sha256(bytes), text, restriction: text.match(distributionRestriction)?.[0] ?? null });
      } else ignoredSourceFiles.push({ file, reason: 'not an image or source-notes text file' });
    }
  }
  await walk();
  const byFile = new Map(definitions.map(definition => [normalizeFilmStock(path.basename(definition.file, path.extname(definition.file))), definition]));
  const aliasIndex = createStockCoverIndex(definitions); const locatedKnownIds = new Set(); const candidates = []; const unrecognizedSourceImages = [];
  for (const file of images) {
    const stem = normalizeFilmStock(path.basename(file, path.extname(file)));
    let manual = byFile.get(stem); let inferred;
    if (!manual) {
      inferred = inferCoverIdentity(file);
      if (inferred.cover) manual = aliasIndex.get(normalizeFilmStock(inferred.cover.stock));
    }
    if (manual) {
      locatedKnownIds.add(manual.id);
      const definition = { ...manual, file, identification: 'manual-definition' };
      if (stem !== normalizeFilmStock(path.basename(manual.file, path.extname(manual.file)))) delete definition.correction;
      candidates.push(definition);
    } else if (inferred?.cover) candidates.push({ ...inferred.cover, file, identification: 'filename-inference', inferenceNote: inferred.reason });
    else unrecognizedSourceImages.push({ file, reason: inferred?.reason ?? 'No unambiguous identity' });
  }
  const restrictions = []; const allowed = [];
  for (const candidate of candidates) {
    const applicable = notes.filter(note => {
      if (!note.restriction) return false;
      // A named image sidecar affects that image; a folder notice affects its subtree.
      if (/\.(?:jpe?g|png|webp)\.(?:licen[cs]e|rights|notice)(?:\.txt|\.md)?$/i.test(note.file)) return note.file.toLowerCase().startsWith(candidate.file.toLowerCase() + '.');
      const directory = path.posix.dirname(note.file);
      return directory === '.' || candidate.file.startsWith(directory + '/');
    });
    if (applicable.length) restrictions.push({ file: candidate.file, stock: candidate.stock, reason: 'Explicit distribution limitation in an applicable source note', notices: applicable.map(note => ({ file: note.file, condition: note.restriction })) });
    else allowed.push(candidate);
  }
  const groups = new Map();
  for (const candidate of allowed) {
    const key = normalizeFilmStock(candidate.stock);
    if (!groups.has(key)) groups.set(key, []); groups.get(key).push(candidate);
  }
  const selected = []; const conflicts = []; const duplicateSourceImages = [];
  for (const group of groups.values()) {
    if (group.length === 1) { selected.push(group[0]); continue; }
    const hashes = await Promise.all(group.map(async item => sha256(await readFile(path.join(sourceDirectory, item.file)))));
    if (new Set(hashes).size === 1) {
      selected.push(group[0]); duplicateSourceImages.push({ kept: group[0].file, duplicates: group.slice(1).map(item => item.file), reason: 'Byte-identical copies of the same stock; one derivative is sufficient.' });
    } else conflicts.push({ stock: group[0].stock, files: group.map(item => item.file), reason: 'Different artwork resolves to the same stock. No arbitrary winner; rename or add a precise manual identity.' });
  }
  const order = new Map(definitions.map((definition, index) => [definition.id, index]));
  selected.sort((a, b) => (order.get(a.id) ?? Infinity) - (order.get(b.id) ?? Infinity) || a.stock.localeCompare(b.stock));
  return { selected, notes, missingSourceFiles: definitions.filter(definition => !locatedKnownIds.has(definition.id)).map(definition => definition.file),
    unrecognizedSourceImages, duplicateSourceImages, conflicts, restrictedSourceImages: restrictions, ignoredSourceFiles };
}
