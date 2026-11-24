import type { Photo, RecordedDate, RenderableRoll } from './catalog';

export function photoLabel(photo: Photo, index: number): string {
  return photo.frameNo ? `Frame ${photo.frameNo}` : `Photo ${index + 1}`;
}

export function formatDate(date?: RecordedDate): string | undefined {
  if (!date) return undefined;
  const [year, month, day] = date.value.split('-');
  if (date.precision === 'year') return year;
  const name = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][Number(month) - 1];
  return date.precision === 'month' ? `${name} ${year}` : `${day} ${name} ${year}`;
}

export function periodLabel(roll: RenderableRoll): string | undefined {
  const period = roll.shootingPeriod;
  if (!period) return undefined;
  if (period.label) return period.label;
  const start = formatDate(period.start);
  const end = formatDate(period.end);
  if (start && end) return start === end ? start : `${start} – ${end}`;
  return start ? `From ${start}` : end ? `Through ${end}` : undefined;
}
