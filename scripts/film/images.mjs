import sharp from 'sharp';
import { applyPaletteSync, utils } from 'image-q';
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { sha256 } from './io.mjs';

const require = createRequire(import.meta.url);
// image-q 4 deliberately does not export its package.json subpath.
const imageQPackage = JSON.parse(await readFile(path.resolve(path.dirname(require.resolve('image-q')), '../../package.json'), 'utf8'));
export const processing = {
  revision: 2,
  colorLongEdges: [640, 1600, 2400],
  monochromeLongEdge: 256,
  webp: { quality: 88, effort: 5 },
  colorSpace: 'sRGB with embedded profile; no EXIF/XMP/IPTC',
  orientation: 'autoOrient before resize',
  monochrome: { palette: [[0, 0, 0, 255], [255, 255, 255, 255]], algorithm: 'atkinson', brightness: 1, contrast: 1 },
  sharp: sharp.versions,
  imageQ: imageQPackage.version,
};

export function processingKey(bytes) { return sha256(Buffer.concat([bytes, Buffer.from(JSON.stringify(processing))])); }

export async function generateImages({ bytes, stageRoot, rollId, photoId, hash }) {
  const source = sharp(bytes, { failOn: 'error', limitInputPixels: 200_000_000 });
  const metadata = await source.metadata();
  if (!['jpeg', 'png', 'webp', 'tiff', 'heif', 'avif'].includes(metadata.format)) throw new Error(`unsupported scan format: ${metadata.format}`);
  if ((metadata.pages ?? 1) > 1) throw new Error('animated or multipage images are not supported; export one scan per file');
  const colorVariants = []; let display; let colorThumbnail;
  const assetBytes = new Map();
  for (const edge of processing.colorLongEdges) {
    const { data, info } = await source.clone().autoOrient()
      .resize({ width: edge, height: edge, fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#fff' }).withIccProfile('srgb').webp(processing.webp)
      .toBuffer({ resolveWithObject: true });
    let variant = colorVariants.find(item => item.width === info.width && item.height === info.height);
    if (!variant) {
      variant = { path: `film/generated/${rollId}/${photoId}/${hash.slice(0, 20)}-color-${info.width}x${info.height}.webp`, width: info.width, height: info.height };
      colorVariants.push(variant); assetBytes.set(variant.path, data);
    }
    if (edge === processing.colorLongEdges[0]) colorThumbnail = variant;
    if (edge === 1600) display = variant;
  }

  const { data: rgba, info } = await source.clone().autoOrient()
    .resize({ width: processing.monochromeLongEdge, height: processing.monochromeLongEdge, fit: 'inside', withoutEnlargement: true })
    .flatten({ background: '#fff' }).toColourspace('srgb').ensureAlpha().raw()
    .toBuffer({ resolveWithObject: true });
  const palette = new utils.Palette();
  for (const color of processing.monochrome.palette) palette.add(utils.Point.createByRGBA(...color));
  const points = utils.PointContainer.fromUint8Array(rgba, info.width, info.height);
  const dithered = applyPaletteSync(points, palette, { imageQuantization: 'atkinson' });
  const monochromeThumbnail = { path: `film/generated/${rollId}/${photoId}/${hash.slice(0, 20)}-mono-${info.width}x${info.height}.png`, width: info.width, height: info.height };
  const monochromeBytes = await sharp(Buffer.from(dithered.toUint8Array()), { raw: { width: info.width, height: info.height, channels: 4 } })
    .removeAlpha().png({ palette: true, colours: 2, effort: 10 }).toBuffer();
  assetBytes.set(monochromeThumbnail.path, monochromeBytes);
  // Extremely narrow strips can round different heights to the same width.
  // Width descriptors must still be unique; retain the larger such candidate.
  const responsive = [...new Map(colorVariants.map(variant => [variant.width, variant])).values()].sort((a, b) => a.width - b.width);
  display = responsive.find(variant => variant.width === display.width);
  const references = new Set([colorThumbnail, monochromeThumbnail, display, ...responsive].map(variant => variant.path));
  const hashes = {};
  for (const [relative, data] of assetBytes) {
    if (!references.has(relative)) continue;
    const target = path.join(stageRoot, relative);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, data, { flag: 'wx' });
    hashes[relative] = sha256(data);
  }
  return { variants: { colorThumbnail, monochromeThumbnail, display, responsive }, hashes };
}

export async function inspectImage(file, variant, { monochrome = false } = {}) {
  const bytes = await readFile(file);
  const image = sharp(bytes, { failOn: 'error' });
  const metadata = await image.metadata();
  if (metadata.width !== variant.width || metadata.height !== variant.height) throw new Error(`dimension mismatch: expected ${variant.width}×${variant.height}, found ${metadata.width}×${metadata.height}`);
  if (metadata.orientation && metadata.orientation !== 1) throw new Error('output still depends on EXIF orientation');
  if (metadata.exif || metadata.xmp || metadata.iptc) throw new Error('output contains private EXIF/XMP/IPTC metadata');
  if (monochrome) {
    if (metadata.format !== 'png') throw new Error('monochrome thumbnail must be PNG');
    const { data, info } = await image.removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
    for (let offset = 0; offset < data.length; offset += info.channels) {
      const value = data[offset];
      if ((value !== 0 && value !== 255) || data[offset + 1] !== value || data[offset + 2] !== value) throw new Error('monochrome RGB contains values other than fixed black or white');
    }
  } else {
    if (metadata.format !== 'webp') throw new Error('color variant must be WebP');
    if (metadata.space !== 'srgb' || !metadata.icc) throw new Error('color variant must be sRGB with an embedded ICC profile');
    // Decode, rather than trusting only metadata headers.
    await image.raw().toBuffer();
  }
  return { sha256: sha256(bytes), width: metadata.width, height: metadata.height };
}
