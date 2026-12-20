import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { globToRegex, walk } from '../src/tools/walk.js';
import { chunkText, truncate, RateWindow, isProbablyBinary } from '../src/util.js';

test('glob patterns accept either path separator and match full relative paths', () => {
  for (const pattern of ['src/**/*.js', '.\\src\\**\\*.js']) {
    const re = globToRegex(pattern);
    assert.match('src/index.js', re);
    assert.match('src/lib/index.js', re);
    assert.doesNotMatch('other/src/index.js', re);
    assert.doesNotMatch('src/index.jsx', re);
  }
  assert.match('lib/a.ts', globToRegex('?.{js,ts}'));
  assert.doesNotMatch('lib/ab.ts', globToRegex('?.{js,ts}'));
});

test('walk keeps hidden and ignored paths independent', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'walk-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.writeFileSync(path.join(root, '.gitignore'), 'tmp/\r\n*.log\r\n');
  for (const name of ['.hidden', 'tmp/x', 'src/app.js', 'src/app.log', '.github/check.yml']) {
    const file = path.join(root, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, '');
  }
  const paths = (options) => [...walk(root, options)].map(({ rel }) => rel).sort();
  assert.deepEqual(paths(), ['.github/check.yml', 'src/app.js']);
  assert.deepEqual(paths({ includeHidden: true }),
    ['.github/check.yml', '.gitignore', '.hidden', 'src/app.js']);
  assert.deepEqual(paths({ noIgnore: true }),
    ['.github/check.yml', 'src/app.js', 'src/app.log', 'tmp/x']);
});

test('chunking prefers line boundaries and falls back to a hard limit', () => {
  assert.deepEqual(chunkText('', 5), []);
  assert.deepEqual(chunkText('abcd\nefgh', 5), ['abcd', 'efgh']);
  assert.deepEqual(chunkText('abcdefghi', 4), ['abcd', 'efgh', 'i']);
});

test('truncation preserves the selected ends and reports the omitted length', () => {
  assert.equal(truncate('abcd', 4), 'abcd');
  assert.equal(truncate('abcdefgh', 4), 'ab\n…[truncated 4 chars]…\ngh');
  assert.equal(truncate('abcdefgh', 4, 'start'), '…[truncated 4 chars]\nefgh');
  assert.equal(truncate('abcdefgh', 4, 'end'), 'abcd\n…[truncated 4 chars]');
});

test('RateWindow expires each slot separately and honors penalties', (t) => {
  let now = 1000;
  t.mock.method(Date, 'now', () => now);
  const window = new RateWindow(2, 100);
  assert.equal(window.tryAcquire(), true);
  now += 50;
  assert.equal(window.tryAcquire(), true);
  assert.equal(window.tryAcquire(), false);
  now += 50;
  assert.equal(window.remaining(), 1);
  window.penalize(1);
  now += 999;
  assert.equal(window.tryAcquire(), false);
  now += 1;
  assert.equal(window.remaining(), 2);
});

test('binary sampling checks only the first 8000 bytes for NUL', () => {
  assert.equal(isProbablyBinary(Buffer.from('café')), false);
  const data = Buffer.alloc(8001, 65);
  data[8000] = 0;
  assert.equal(isProbablyBinary(data), false);
  data[7999] = 0;
  assert.equal(isProbablyBinary(data), true);
});
