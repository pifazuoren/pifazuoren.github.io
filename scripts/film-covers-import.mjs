import path from 'node:path';
import { importFilmCovers } from './film-covers/pipeline.mjs';

try {
  const args = process.argv.slice(2);
  if (args.length && (args.length !== 2 || args[0] !== '--source')) throw new Error('Usage: node scripts/film-covers-import.mjs [--source directory]');
  const result = await importFilmCovers(args.length ? { sourceDirectory: path.resolve(args[1]) } : {});
  console.log(`Film covers: ${result.covers} mapped, ${result.generated} optimized, ${result.reused} reused, ${result.removed} old derivatives removed; ${result.sourceBytes} → ${result.outputBytes} bytes.`);
  console.log(`Missing sources: ${result.report.missingSourceFiles.length}; unrecognized images: ${result.report.unmappedSourceImages.length}; conflicts: ${result.report.conflicts.length}; restricted images: ${result.report.restrictedSourceImages.length}; unmatched roll stocks: ${result.report.unmatchedStocks.length}. See docs/film-covers/usage-report.json for file-level details.`);
} catch (error) { console.error(`Film cover import failed: ${error.message}`); process.exitCode = 1; }
