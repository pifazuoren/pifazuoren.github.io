import type { Photo, RecordedDate, RenderableRoll } from './catalog';

export function photoLabel(photo: Photo, index: number): string {
  return photo.frameNo ? `Frame ${photo.frameNo}` : photo.scanNo ? `Scan ${photo.scanNo}` : `Photo ${index + 1}`;
}

export function archiveNumber(roll: RenderableRoll): string | undefined {
  const value = roll.archiveNo?.trim().replace(/^#\s*/, '');
  return value ? `#${value}` : undefined;
}

export function compactPeriodLabel(roll: RenderableRoll): string | undefined {
  const period = roll.shootingPeriod;
  if (!period) return undefined;
  if (period.label) return period.label;
  const start = period.start?.value;
  const end = period.end?.value;
  if (start && end) return start === end ? start : `${start}–${end}`;
  return start ?? end;
}

export function formatDate(date?: RecordedDate): string | undefined {
  if (!date) return undefined;
  const [year, month, day] = date.value.split('-');
  if (date.precision === 'year') return year;
  const name = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][Number(month) - 1];
  return date.precision === 'month' ? `${name} ${year}` : `${day} ${name} ${year}`;
}
