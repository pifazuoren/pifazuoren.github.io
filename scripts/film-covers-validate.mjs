import { validateFilmCovers } from './film-covers/pipeline.mjs';
try {
  if (process.argv.length > 2) throw new Error('Usage: node scripts/film-covers-validate.mjs');
  const result = await validateFilmCovers();
  console.log(`Film covers verified: ${result.covers} files with dimensions, sRGB, hashes and source records; ${result.unmatchedStocks.length} unmatched roll stocks.`);
} catch (error) { console.error(`Film cover validation failed: ${error.message}`); process.exitCode = 1; }
