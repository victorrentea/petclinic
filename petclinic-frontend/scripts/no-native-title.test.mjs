// House rule: tooltips go through the design system's [appTip], never the native title
// (shown after ~500ms and unstyleable). Zero dependencies on purpose, like packages-arch.test.mjs.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync, statSync} from 'node:fs';
import {dirname, join, relative, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const FRONTEND = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const APP = join(FRONTEND, 'src/app');
const GENERATED = join(APP, 'generated');

const TITLE_ATTRIBUTE = /(^|[\s<])(title|\[(attr\.)?title\])\s*=\s*["']/;
const TITLE_ASSIGNMENT = /\.title\s*=(?!=)/;

function walk(dir) {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    if (path === GENERATED) return [];
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

function nativeTitleHits() {
  const hits = [];
  for (const file of walk(APP)) {
    const pattern = file.endsWith('.html') ? TITLE_ATTRIBUTE
      : file.endsWith('.ts') && !file.endsWith('.spec.ts') ? TITLE_ASSIGNMENT
        : undefined;
    if (!pattern) continue;
    readFileSync(file, 'utf8').split('\n').forEach((line, index) => {
      if (pattern.test(line)) {
        hits.push(`${relative(FRONTEND, file).split(sep).join('/')}:${index + 1}: ${line.trim()}`);
      }
    });
  }
  return hits;
}

test('no native title tooltips in src/app', () => {
  const hits = nativeTitleHits();
  assert.deepEqual(hits, [],
    'Native title tooltips are slow and unstyleable — use [appTip] from the design system instead:\n'
      + hits.join('\n'));
});
