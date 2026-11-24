// Original, deterministic test illustrations. Source scans always stay outside public/.
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { noSymlinks, writeIfChanged } from '../../scripts/film/io.mjs';
import { fileURLToPath } from 'node:url';

const here = name => fileURLToPath(new URL(name, import.meta.url));
const inks = [
  ['#c3d7cf', '#efe6c7', '#d47d4a', '#809894', '#3b797c', '#1d414d'],
  ['#ded0b4', '#f4e4bd', '#c15f46', '#9c9f8b', '#5a8886', '#343d4d'],
  ['#bccbce', '#f1e6cb', '#d9924f', '#929895', '#497582', '#263b49'],
  ['#e0bfa3', '#f2dcad', '#ad5041', '#a28d83', '#698b87', '#314d58'],
];
function subject(kind, ink, paper, rust) {
  if (kind === 'lighthouse') return `<path fill="${paper}" d="M-17 0l6-95h18l8 95z"/><path fill="${rust}" d="M-14-37l2-24h22l2 24zm-1-50h26v-9h-26z"/><path fill="${ink}" d="M-14-99l12-12 13 12zm2 3h4v12h-4zm16 0h4v12H4zm-6 78h6V0h-6z"/><path fill="${ink}" d="M-118 15l55-18 27 4 15-6 34 3 46 18z"/>`;
  if (kind === 'buoy') return `<path fill="${rust}" d="M-25-7l13-14h25L26-7l-7 11h-36zM-10-24l6-51h8l7 51z"/><path fill="${paper}" d="M-7-45l2-11H6l1 11z"/><path fill="${ink}" d="M-3-77v-9h5v9zM-29 1l56-2-5 8h-43z"/>`;
  if (kind === 'sails') return `<path fill="${paper}" d="M0-104L-42-8H0z"/><path fill="${rust}" d="M5-82L39-10H5z"/><path fill="${ink}" d="M1-107h2V-4H1zm-53 103h100L37 5h-73z"/><g transform="translate(-75 -11) scale(.37)"><path fill="${paper}" d="M0-104L-42-8H0z"/><path fill="${ink}" d="M4-75l32 65H4zM-47-4h90L30 4h-64z"/></g>`;
  return Array.from({length: 8}, (_, i) => `<path fill="${ink}" d="M${i * 21 - 90} ${i * -1.6}v${-57 + i * 5}l${10 - i * .7} -2v${57 - i * 5}z"/>`).join('');
}
function drawing({ subject: kind, width, height, variation: i }) {
  const [sky, paper, rust, distant, water, ink] = inks[i % inks.length];
  const w = 600, h = 600 * height / width, horizon = h * (.52 + (i % 3) * .045);
  const x = w * (.35 + (i % 4) * .10);
  const size = Math.min(h / 410, 1.28);
  const ripples = Array.from({length: 54}, (_, n) => {
    const xx = (73 * n + 91 * i) % w, yy = horizon + 6 + ((n * 37) % 97) * (h - horizon - 6) / 98;
    return `<path d="M${xx} ${yy}h${4 + n * 7 % 25}" stroke="${n % 3 ? paper : ink}" opacity=".32" stroke-width="${1 + n % 3 * .4}"/>`;
  }).join('');
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${w} ${h}">
    <rect width="600" height="${h}" fill="${sky}"/><circle cx="${470 - i % 3 * 107}" cy="${horizon * .48}" r="${Math.min(45,h * .105)}" fill="${paper}"/>
    <path d="M0 ${horizon}V${horizon-17}l43-9 35 4 56-13 38 5 46-8 64 13 47-5 75 10 43-5 45 3 58 5 50-4v22z" fill="${distant}"/>
    <rect y="${horizon}" width="600" height="${h-horizon}" fill="${water}"/>${ripples}
    <g transform="translate(${x} ${horizon + (kind==='lighthouse'?3:h*.085)}) scale(${size})">${subject(kind,ink,paper,rust)}</g>
    <path d="M0 ${h*.88}q66 9 118 1l52-4 23 3-87 18-53 5-53 12z" fill="${distant}"/><path d="M0 ${h*.94}l48-13 51-1 25-4-33 15-49 8-42 2z" fill="${ink}"/>
    </svg>`);
}

const { rolls } = JSON.parse(await readFile(here('rolls.json'), 'utf8'));
let count = 0;
for (const roll of rolls) {
  for (const photo of roll.photos) {
    const expected = `scans/${roll.id}/${photo.id}.png`;
    if (photo.file !== expected || !/^scans\/[a-z0-9-]+\/[a-z0-9-]+\.png$/.test(expected)) {
      throw new Error(`Invalid demo illustration path: ${expected}`);
    }
    const target = here(expected);
    await noSymlinks(here('.'), target);
    const bytes = await sharp(drawing(photo.illustration)).png().toBuffer();
    await writeIfChanged(target, bytes);
    count++;
  }
}
console.log(`Prepared ${count} original demonstration illustrations.`);
