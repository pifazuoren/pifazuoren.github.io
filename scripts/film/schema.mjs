export const idPattern = /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/;
export const modeProvenance = demo => demo ? 'demo-illustration' : 'user-film';
export function fail(where, message) { throw new Error(`${where}: ${message}`); }
function object(value, where) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(where, 'expected an object');
}
function text(value, where, optional = false) {
  if (optional && value === undefined) return;
  if (typeof value !== 'string' || !value.trim()) fail(where, 'expected a non-empty string');
}
function id(value, where) {
  if (typeof value !== 'string' || !idPattern.test(value)) fail(where, 'use a stable ID containing 1–80 letters, digits, _ or -');
}
function keys(value, allowed, where) {
  for (const key of Object.keys(value)) if (!allowed.includes(key)) fail(`${where}.${key}`, 'field is not allowed in a public catalog');
}
export function sourceFileName(value, where) {
  text(value, where);
  if (value.startsWith('/') || value.includes('\\') || value.includes('\0') || /^[A-Za-z][A-Za-z\d+.-]*:/.test(value)
      || value.split('/').some(part => part === '..' || part === '.' || !part)) {
    fail(where, 'must be a relative POSIX path inside the source manifest directory, without . or .. segments');
  }
}
function recordedDate(value, where, publicOnly) {
  object(value, where);
  if (publicOnly) keys(value, ['value', 'precision'], where);
  const patterns = { year: /^\d{4}$/, month: /^\d{4}-\d{2}$/, day: /^\d{4}-\d{2}-\d{2}$/ };
  const pattern = typeof value.precision === 'string' && Object.hasOwn(patterns, value.precision) ? patterns[value.precision] : null;
  if (!pattern || typeof value.value !== 'string' || !pattern.test(value.value)) fail(where, 'date must match its year/month/day precision');
  const [year, month = 1, day = 1] = value.value.split('-').map(Number);
  const lastDay = month >= 1 && month <= 12 ? new Date(Date.UTC(year === 99 ? 399 : year, month, 0)).getUTCDate() : 0;
  // Gregorian February leap rule is explicit to avoid Date.UTC's 0–99 year shortcut.
  const days = month === 2 ? (year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28) : lastDay;
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > days) fail(where, 'invalid calendar date');
  const lower = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const upper = value.precision === 'year' ? `${value.value}-12-31`
    : value.precision === 'month' ? `${value.value}-${String(days).padStart(2, '0')}` : lower;
  return { lower, upper };
}
function labDate(value, where) {
  if (typeof value !== 'string' || !/^(?:\d{4}-)?\d{2}-\d{2}$/.test(value)) fail(where, 'expected YYYY-MM-DD or MM-DD');
  if (value.length === 10) {
    recordedDate({ value, precision: 'day' }, where, false);
    return;
  }
  const [month, day] = value.split('-').map(Number);
  // Without a supplied year, February 29 remains possible; never infer a year.
  const days = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1] ?? 0;
  if (day < 1 || day > days) fail(where, 'invalid calendar date');
}
function commonRoll(roll, where, publicOnly) {
  id(roll.id, `${where}.id`); text(roll.title, `${where}.title`);
  for (const field of ['camera', 'lens', 'note', 'coverPhotoId']) text(roll[field], `${where}.${field}`, true);
  if (roll.labDate !== undefined) labDate(roll.labDate, `${where}.labDate`);
  if (roll.places !== undefined) {
    if (!Array.isArray(roll.places)) fail(`${where}.places`, 'expected an array');
    roll.places.forEach((place, index) => text(place, `${where}.places[${index}]`));
  }
  if (roll.film !== undefined) {
    object(roll.film, `${where}.film`);
    if (publicOnly) keys(roll.film, ['stock', 'exposures', 'boxIso', 'exposureIndex'], `${where}.film`);
    text(roll.film.stock, `${where}.film.stock`, true);
    if (roll.film.exposures !== undefined && (!Number.isSafeInteger(roll.film.exposures) || roll.film.exposures < 1)) {
      fail(`${where}.film.exposures`, 'expected a positive integer for nominal roll capacity');
    }
    for (const key of ['boxIso', 'exposureIndex']) {
      if (roll.film[key] !== undefined && (!Number.isFinite(roll.film[key]) || roll.film[key] <= 0)) fail(`${where}.film.${key}`, 'expected a positive number');
    }
  }
  if (roll.shootingPeriod !== undefined) {
    const period = roll.shootingPeriod; object(period, `${where}.shootingPeriod`);
    if (publicOnly) keys(period, ['start', 'end', 'label'], `${where}.shootingPeriod`);
    text(period.label, `${where}.shootingPeriod.label`, true);
    const start = period.start === undefined ? null : recordedDate(period.start, `${where}.shootingPeriod.start`, publicOnly);
    const end = period.end === undefined ? null : recordedDate(period.end, `${where}.shootingPeriod.end`, publicOnly);
    if (start && end && start.lower > end.upper) fail(`${where}.shootingPeriod`, 'start occurs after end');
  }
  if (!Array.isArray(roll.photos)) fail(`${where}.photos`, 'expected an array');
}
function commonPhoto(photo, where, publicOnly) {
  id(photo.id, `${where}.id`); text(photo.alt, `${where}.alt`);
  for (const field of ['frameNo', 'scanNo', 'title', 'caption']) text(photo[field], `${where}.${field}`, true);
  if (!Number.isSafeInteger(photo.order) || photo.order < 0) fail(`${where}.order`, 'expected a nonnegative safe integer');
  if (photo.shotAt !== undefined) recordedDate(photo.shotAt, `${where}.shotAt`, publicOnly);
}
export function imageVariants(photo) { return [photo.colorThumbnail, photo.monochromeThumbnail, photo.display, ...photo.responsive]; }
export function ownedPath(value) {
  return typeof value === 'string' && /^film\/generated\/[A-Za-z0-9][A-Za-z0-9_-]{0,79}\/[A-Za-z0-9][A-Za-z0-9_-]{0,79}\/[a-f0-9]{20}-(?:color|mono)-\d+x\d+\.(?:webp|png)$/.test(value);
}
function variant(value, where, rollId, photoId) {
  object(value, where); keys(value, ['path', 'width', 'height'], where);
  if (!ownedPath(value.path) || !value.path.startsWith(`film/generated/${rollId}/${photoId}/`)) fail(`${where}.path`, 'expected an owned film/generated path for this roll and photo');
  for (const key of ['width', 'height']) if (!Number.isSafeInteger(value[key]) || value[key] < 1) fail(`${where}.${key}`, 'expected a positive integer');
}

export function validateCatalogData(catalog, { source = false, demo = false } = {}) {
  object(catalog, 'catalog');
  if (catalog.schemaVersion !== 1 || !Array.isArray(catalog.rolls)) fail('catalog', 'expected {schemaVersion:1, rolls:[]}');
  if (!source) keys(catalog, ['schemaVersion', 'rolls'], 'catalog');
  const rollIds = new Set(); const photoIds = new Set();
  const archiveNumbers = new Set();
  for (const roll of catalog.rolls) {
    const where = `roll[${roll?.id ?? '?'}]`; object(roll, where); commonRoll(roll, where, !source);
    if (roll.archiveNo !== undefined) {
      text(roll.archiveNo, `${where}.archiveNo`);
      const number = roll.archiveNo.trim().replace(/^#/, '').trim();
      if (!number) fail(`${where}.archiveNo`, 'expected an archive number');
      const key = `${roll.provenance}/${number.toLowerCase()}`;
      if (archiveNumbers.has(key)) fail(`${where}.archiveNo`, 'duplicate archive number');
      archiveNumbers.add(key);
    }
    if (rollIds.has(roll.id)) fail(`${where}.id`, 'duplicate roll ID'); rollIds.add(roll.id);
    if (source) {
      if (!['draft', 'published'].includes(roll.publication)) fail(`${where}.publication`, 'expected draft or published');
      if (!['user-film', 'demo-illustration'].includes(roll.provenance)) fail(`${where}.provenance`, 'unknown source provenance');
    } else {
      keys(roll, ['id', 'title', 'archiveNo', 'provenance', 'shootingPeriod', 'labDate', 'places', 'camera', 'lens', 'film', 'note', 'coverPhotoId', 'photos'], where);
      if (roll.provenance !== modeProvenance(demo)) fail(`${where}.provenance`, `expected ${modeProvenance(demo)}`);
      if (!roll.photos.length) fail(`${where}.photos`, 'public rolls cannot be empty');
    }
    const orders = new Set();
    for (const photo of roll.photos) {
      const photoWhere = `${where}.photo[${photo?.id ?? '?'}]`; object(photo, photoWhere); commonPhoto(photo, photoWhere, !source);
      if (photoIds.has(photo.id)) fail(`${photoWhere}.id`, 'duplicate photo ID across the archive'); photoIds.add(photo.id);
      if (orders.has(photo.order)) fail(`${photoWhere}.order`, 'duplicate order within roll'); orders.add(photo.order);
      if (source) {
        if (!['draft', 'published'].includes(photo.publication)) fail(`${photoWhere}.publication`, 'expected draft or published');
        sourceFileName(photo.file, `${photoWhere}.file`);
        if (photo.scannedAt !== undefined) recordedDate(photo.scannedAt, `${photoWhere}.scannedAt`, false);
      } else {
        keys(photo, ['id', 'frameNo', 'scanNo', 'order', 'title', 'alt', 'caption', 'shotAt', 'colorThumbnail', 'monochromeThumbnail', 'display', 'responsive'], photoWhere);
        if (!Array.isArray(photo.responsive) || !photo.responsive.length) fail(`${photoWhere}.responsive`, 'expected at least one color variant');
        imageVariants(photo).forEach((item, index) => variant(item, `${photoWhere}.variant[${index}]`, roll.id, photo.id));
        if (!photo.monochromeThumbnail.path.endsWith('.png') || !photo.monochromeThumbnail.path.includes('-mono-')) fail(`${photoWhere}.monochromeThumbnail`, 'expected a dedicated monochrome PNG');
        if (![photo.colorThumbnail, photo.display, ...photo.responsive].every(item => item.path.endsWith('.webp') && item.path.includes('-color-'))) fail(`${photoWhere}.responsive`, 'color variants must reference color WebP resources');
        if (new Set(photo.responsive.map(item => item.width)).size !== photo.responsive.length) fail(`${photoWhere}.responsive`, 'duplicate srcset width');
        if (!photo.responsive.some(item => item.path === photo.display.path && item.width === photo.display.width && item.height === photo.display.height)) fail(`${photoWhere}.display`, 'display must occur in responsive variants');
      }
    }
    if (roll.coverPhotoId !== undefined && !roll.photos.some(photo => photo.id === roll.coverPhotoId && (!source || photo.publication === 'published'))) fail(`${where}.coverPhotoId`, 'must reference a published photo in this roll');
    if (!source && roll.photos.some((photo, index) => index > 0 && roll.photos[index - 1].order > photo.order)) fail(`${where}.photos`, 'photos must be sorted by order');
  }
  return catalog;
}

export function pick(object, fields) { return Object.fromEntries(fields.filter(field => object[field] !== undefined).map(field => [field, object[field]])); }
export function publicRollMetadata(roll) {
  const result = pick(roll, ['id', 'title', 'archiveNo', 'provenance', 'labDate', 'places', 'camera', 'lens', 'note']);
  if (roll.film) result.film = pick(roll.film, ['stock', 'exposures', 'boxIso', 'exposureIndex']);
  if (roll.shootingPeriod) {
    result.shootingPeriod = pick(roll.shootingPeriod, ['label']);
    for (const key of ['start', 'end']) if (roll.shootingPeriod[key]) result.shootingPeriod[key] = pick(roll.shootingPeriod[key], ['value', 'precision']);
  }
  return result;
}
export function publicPhotoMetadata(photo) {
  const result = pick(photo, ['id', 'frameNo', 'scanNo', 'order', 'title', 'alt', 'caption']);
  if (photo.shotAt) result.shotAt = pick(photo.shotAt, ['value', 'precision']);
  return result;
}
