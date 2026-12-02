import { ownedPath, validateCatalogData } from '../../scripts/film/schema.mjs';

export interface RecordedDate {
  value: string;
  precision: 'year' | 'month' | 'day';
}

export interface ImageVariant {
  path: string;
  width: number;
  height: number;
}

export interface Photo {
  id: string;
  frameNo?: string;
  scanNo?: string;
  order: number;
  title?: string;
  alt: string;
  caption?: string;
  shotAt?: RecordedDate;
  monochromeThumbnail: ImageVariant;
  colorThumbnail: ImageVariant;
  display: ImageVariant;
  responsive: ImageVariant[];
}

export interface PublishedRoll {
  id: string;
  title: string;
  provenance: 'user-film';
  archiveNo?: string;
  shootingPeriod?: { start?: RecordedDate; end?: RecordedDate; label?: string };
  /** User-recorded lab processing date: YYYY-MM-DD or MM-DD when the year is unknown. */
  labDate?: string;
  places?: string[];
  camera?: string;
  lens?: string;
  film?: { stock?: string; exposures?: number; boxIso?: number; exposureIndex?: number };
  note?: string;
  coverPhotoId?: string;
  photos: Photo[];
}

export type DemoRoll = Omit<PublishedRoll, 'provenance'> & { provenance: 'demo-illustration' };
export type RenderableRoll = PublishedRoll | DemoRoll;
export interface FilmCatalog { schemaVersion: 1; rolls: PublishedRoll[] }
export interface DemoCatalog { schemaVersion: 1; rolls: DemoRoll[] }

export function imageUrl(path: string): string {
  if (!ownedPath(path)) throw new Error('Invalid film asset path');
  return import.meta.env.BASE_URL + path;
}

export async function loadCatalog(): Promise<FilmCatalog | DemoCatalog> {
  const response = await fetch(import.meta.env.BASE_URL + 'film/catalog.json', { cache: 'no-cache' });
  if (!response.ok) throw new Error(`Film catalog request failed (${response.status})`);
  const data: unknown = await response.json();
  return validateCatalogData(data, { demo: import.meta.env.MODE === 'film-demo' });
}
