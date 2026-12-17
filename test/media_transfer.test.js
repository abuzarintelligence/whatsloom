import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { safeConcurrency, uploadFilesBatch, readImageAsMcpContent, guessMimeType } from '../src/media_transfer.js';

function makeWs(dir) {
  return {
    resolve(p) {
      const abs = path.resolve(dir, p);
      if (!abs.startsWith(path.resolve(dir))) throw new Error('outside workspace');
      return abs;
    },
    rel(abs) {
      return path.relative(dir, abs).replace(/\\/g, '/');
    },
  };
}

test('safeConcurrency clamps within system bounds', () => {
  const c = safeConcurrency(99, 10);
  assert.ok(c >= 1 && c <= 4);
  assert.equal(safeConcurrency(4, 1), 1);
  assert.equal(guessMimeType('a/b.PNG'), 'image/png');
});

test('uploadFilesBatch writes base64 and URL items in parallel', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'whatsloom-media-'));
  try {
    const ws = makeWs(dir);
    const pngBytes = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    const mockFetch = async () => ({
      ok: true,
      status: 200,
      arrayBuffer: async () => pngBytes.buffer.slice(pngBytes.byteOffset, pngBytes.byteOffset + pngBytes.byteLength),
    });

    const res = await uploadFilesBatch([
      { path: 'a.bin', data_base64: Buffer.from('hello').toString('base64') },
      { path: 'sub/b.bin', data_base64: Buffer.from('world').toString('base64') },
      { path: 'img/test.png', url: 'https://example.com/test.png' },
    ], { ws, fetchFn: mockFetch });

    assert.equal(res.ok, true);
    assert.equal(res.succeeded, 3);
    assert.equal(fs.readFileSync(path.join(dir, 'a.bin'), 'utf8'), 'hello');
    assert.equal(fs.readFileSync(path.join(dir, 'sub/b.bin'), 'utf8'), 'world');

    const img = readImageAsMcpContent(path.join(dir, 'img/test.png'));
    assert.equal(img.mimeType, 'image/png');
    assert.equal(img.bytes, 8);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
