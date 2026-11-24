import type { DemoCatalog, FilmCatalog } from '../../src/film/catalog';
export function ownedPath(value: unknown): value is string;
export function validateCatalogData(data: unknown, options: { demo: boolean }): FilmCatalog | DemoCatalog;
