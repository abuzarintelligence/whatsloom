/**
 * Zero-dependency parallel binary file upload/export & image-inspection helpers.
 * Automatically clamps concurrency based on available CPU cores and free RAM.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const MIME_BY_EXT = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.bmp': 'image/bmp',
  '.pdf': 'application/pdf',
  '.mp4': 'video/mp4',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.zip': 'application/zip',
  '.json': 'application/json',
};

export function guessMimeType(filePath) {
  const ext = path.extname(String(filePath || '')).toLowerCase();
  return MIME_BY_EXT[ext] || 'application/octet-stream';
}

export function safeConcurrency(requested, totalItems = 1) {
  const cpus = Math.max(1, os.cpus()?.length || 2);
  const freeMb = os.freemem() / (1024 * 1024);
  const ramCap = freeMb < 512 ? 2 : freeMb < 1024 ? 3 : 4;
  const sysCap = Math.max(1, Math.min(4, cpus - 1 || 1, ramCap));
  const want = Number.isFinite(Number(requested)) && Number(requested) > 0 ? Math.floor(Number(requested)) : sysCap;
  return Math.max(1, Math.min(want, sysCap, Math.max(1, totalItems)));
}

export async function runWithConcurrency(items, concurrency, worker) {
  const limit = Math.max(1, Math.min(concurrency, items.length || 1));
  const results = new Array(items.length);
  let nextIdx = 0;

  async function runWorker() {
    while (nextIdx < items.length) {
      const idx = nextIdx++;
      results[idx] = await worker(items[idx], idx);
    }
  }

  await Promise.all(Array.from({ length: limit }, () => runWorker()));
  return results;
}

export async function writeBinaryItem(item, { ws, mutex, agentName, fetchFn = fetch, touchRead } = {}) {
  const started = Date.now();
  const dest = item?.path;
  if (!dest) return { ok: false, path: dest || null, error: 'Missing path' };
  let f;
  try {
    f = ws.resolve(dest);
  } catch (e) {
    return { ok: false, path: dest, error: e.message };
  }
  const lock = mutex ? mutex.checkOrAcquire(f, agentName, 'upload_files') : { ok: true };
  if (!lock.ok) return { ok: false, path: ws.rel(f), error: lock.message };

  try {
    fs.mkdirSync(path.dirname(f), { recursive: true });
    let bytes = 0;
    const mode = String(item.mode || 'overwrite').toLowerCase();
    if (item.url) {
      if (!/^https?:\/\//i.test(item.url)) throw new Error('url must start with http:// or https://');
      const res = await fetchFn(item.url, { signal: AbortSignal.timeout(60000) });
      if (!res.ok) throw new Error(`Download failed: HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      fs.writeFileSync(f, buf);
      bytes = buf.length;
    } else if (typeof item.data_base64 === 'string') {
      const buf = Buffer.from(item.data_base64.replace(/\s+/g, ''), 'base64');
      if (mode === 'append') fs.appendFileSync(f, buf);
      else fs.writeFileSync(f, buf);
      bytes = buf.length;
    } else {
      throw new Error('Provide either url or data_base64');
    }
    touchRead?.(f);
    const totalBytes = fs.statSync(f).size;
    return {
      ok: true,
      path: ws.rel(f),
      bytesWritten: bytes,
      totalBytes,
      mimeType: guessMimeType(f),
      ms: Date.now() - started,
    };
  } catch (e) {
    return { ok: false, path: ws.rel(f), error: e.message, ms: Date.now() - started };
  }
}

export async function uploadFilesBatch(items, opts = {}) {
  if (!Array.isArray(items) || !items.length) {
    throw new Error('items must be a non-empty array of { path, url? | data_base64?, mode? }');
  }
  const concurrency = safeConcurrency(opts.concurrency, items.length);
  const started = Date.now();
  const results = await runWithConcurrency(items, concurrency, (item) => writeBinaryItem(item, opts));
  const succeeded = results.filter((r) => r.ok).length;
  return {
    ok: succeeded === results.length,
    concurrency,
    total: results.length,
    succeeded,
    failed: results.length - succeeded,
    ms: Date.now() - started,
    results,
  };
}

export function readImageAsMcpContent(filePath, { maxBytes = 4 * 1024 * 1024 } = {}) {
  const st = fs.statSync(filePath);
  if (st.isDirectory()) throw new Error(`${filePath} is a directory`);
  if (st.size > maxBytes) {
    throw new Error(`Image is ${(st.size / 1024 / 1024).toFixed(2)} MB (limit ${(maxBytes / 1024 / 1024).toFixed(1)} MB); use read_binary_file for chunked export.`);
  }
  const mimeType = guessMimeType(filePath);
  if (!mimeType.startsWith('image/')) {
    throw new Error(`Not a supported image file (${mimeType}): ${path.basename(filePath)}`);
  }
  const data = fs.readFileSync(filePath).toString('base64');
  return {
    mimeType,
    data,
    bytes: st.size,
  };
}
