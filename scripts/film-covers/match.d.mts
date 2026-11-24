export function normalizeFilmStock(value?: string): string;
export function createStockCoverIndex<T extends { stock: string; aliases?: string[] }>(covers: T[]): Map<string, T>;
