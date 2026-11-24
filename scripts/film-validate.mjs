import { parseArgs } from './film/io.mjs';
import { validateFilm } from './film/validator.mjs';

try {
  const options = parseArgs(process.argv.slice(2));
  const result = await validateFilm(options);
  console.log(`Film validation passed (${options.demo ? 'demo' : 'production'}): ${result.rolls} rolls, ${result.photos} photos, ${result.assets} assets.`);
} catch (error) {
  console.error(`Film validation failed: ${error.message}`);
  process.exitCode = 1;
}
