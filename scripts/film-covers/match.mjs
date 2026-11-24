/** Exact normalized alias matching only: no substring, ISO-only or fuzzy guess. */
export function normalizeFilmStock(value) {
  return typeof value === 'string' ? value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '') : '';
}

export function createStockCoverIndex(covers) {
  const index = new Map();
  for (const cover of covers) for (const alias of [cover.stock, ...(cover.aliases ?? [])]) {
    const key = normalizeFilmStock(alias);
    if (!key) throw new Error(`Empty stock alias for ${cover.stock}`);
    const previous = index.get(key);
    if (previous && previous !== cover) throw new Error(`Ambiguous film stock alias '${alias}': ${previous.stock} / ${cover.stock}`);
    index.set(key, cover);
  }
  return index;
}
