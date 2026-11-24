import { refreshCoverUsage } from './film-covers/pipeline.mjs';
try {
  if (process.argv.length > 2) throw new Error('Usage: node scripts/film-covers-report.mjs');
  const result = await refreshCoverUsage();
  console.log(`Cover usage report ${result.changed ? 'updated' : 'unchanged'}: ${result.matchedCoverIds.length} matched covers, ${result.unmatchedStocks.length} unmatched stocks, ${result.unusedByRollMetadata.length} covers not referenced by rolls.`);
} catch (error) { console.error(`Cover usage report failed: ${error.message}`); process.exitCode = 1; }
