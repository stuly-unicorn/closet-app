import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { appFiles, stamped } from '../tools/stamp.js';

const at = (f) => new URL(`../${f}`, import.meta.url), read = (f) => readFileSync(at(f), 'utf8');
test('every file kept for offline use exists', () => { for (const f of appFiles()) if (f !== './') assert.ok(existsSync(at(f)), f); });
test('every script and picture the page loads is kept for offline use', () => {
  const page = read('index.html'), used = [...page.matchAll(/(?:src|href)="([\w./-]+\.(?:js|png|webp|webmanifest))"|url\(([\w-]+\.webp)\)/g)].map((m) => m[1] || m[2]);
  assert.ok(used.length >= 7);
  for (const f of used) assert.ok(appFiles().includes(f), f);
});
test('sw.js is stamped for the current files (npm run stamp)', () => assert.equal(read('sw.js'), stamped()));
test('nothing loads from another site', () => assert.doesNotMatch(read('index.html') + read('store.js') + read('cloth.js'), /(?:src|href)="https?:|fetch\("https?:/));
