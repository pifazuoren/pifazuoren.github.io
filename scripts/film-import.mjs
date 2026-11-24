import { refreshCoverUsage } from './film-covers/pipeline.mjs';
import { importFilm } from './film/importer.mjs';
import { parseArgs } from './film/io.mjs';

try {
  const result = await importFilm(parseArgs(process.argv.slice(2), { source: true }));
  console.log(`Film import complete (${result.mode}): ${result.rolls} rolls, ${result.photos} photos; ${result.generated} generated, ${result.reused} reused; ${result.skippedRolls} rolls and ${result.skippedPhotos} photos skipped; ${result.removedAssets} obsolete assets removed; catalog ${result.catalogChanged ? 'updated' : 'unchanged'}.`);
  try {
    const report = await refreshCoverUsage();
    if (report.unmatchedStocks.length) {
      console.warn(`Missing stock covers: ${report.unmatchedStocks.length}. See docs/film-covers/usage-report.json.`);
    }
  } catch (error) {
    console.error(`Film import completed; cover usage report could not be refreshed: ${error.message}`);
    process.exitCode = 1;
  }
} catch (error) {
  console.error(`Film import failed; previously published catalog is retained for input/processing failures: ${error.message}`);
  process.exitCode = 1;
}
