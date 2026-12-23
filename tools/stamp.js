// Gives sw.js a version made from the contents of every app file, so phones notice each change.
// Run before publishing: npm run stamp
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const at = (f) => new URL(`../${f}`, import.meta.url);
export const appFiles = () => JSON.parse(readFileSync(at('sw.js'), 'utf8').match(/const FILES = (\[.*?\]);/s)[1].replaceAll("'", '"'));
export function stamped() {
  const sw = readFileSync(at('sw.js'), 'utf8'), hash = createHash('sha1').update(sw.replace(/const VERSION = '.*?'/, ''));
  for (const f of appFiles()) if (f !== './') hash.update(f).update(readFileSync(at(f)));
  return sw.replace(/const VERSION = '.*?'/, `const VERSION = '${hash.digest('hex').slice(0, 10)}'`);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { writeFileSync(at('sw.js'), stamped()); console.log(stamped().match(/const VERSION = '.*?'/)[0]); }
