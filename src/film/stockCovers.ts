import catalog from './stock-covers.generated.json';
import { createStockCoverIndex, normalizeFilmStock } from '../../scripts/film-covers/match.mjs';

export interface FilmStockCover { src: string; alt: string; stock: string }
interface GeneratedCover { id: string; stock: string; alt: string; aliases: string[]; path: string; width: number; height: number }

const covers = catalog.covers as GeneratedCover[];
const coverIndex = createStockCoverIndex(covers);
const publicCover = (cover: GeneratedCover): FilmStockCover => ({
  src: import.meta.env.BASE_URL + cover.path,
  alt: cover.alt,
  stock: cover.stock,
});

/** This packaging library does not assert that the owner has shot every stock. */
export const filmStockCovers: FilmStockCover[] = covers.map(publicCover);

export function getFilmStockCover(stock?: string): FilmStockCover | undefined {
  const cover = coverIndex.get(normalizeFilmStock(stock));
  return cover ? publicCover(cover) : undefined;
}
