import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { locateFile } from '../src/services/locate.service.js';

let tmpDir, calls, hits;
// Fake mdfind: records the call and "finds" whatever paths the test put in hits.
const run = async (cmd, args, opts) => { calls.push([cmd, args, opts]); return { stdout: hits.map((p) => p + '\n').join('') }; };

async function file(name, content, mtimeMs) {
  const p = path.join(tmpDir, name);
  await fs.mkdir(path.dirname(p), { recursive: true });
  await fs.writeFile(p, content);
  if (mtimeMs !== undefined) await fs.utimes(p, mtimeMs / 1000, mtimeMs / 1000);
  return p;
}

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'm-local-api-locate-'));
  calls = [];
  hits = [];
});

afterEach(async () => {
  await fs.rm(tmpDir, { recursive: true, force: true });
});

test('locateFile asks mdfind for name + size as one argument, quotes escaped, with a timeout', async () => {
  await locateFile({ name: "it's a\\b.md", size: 5, mtime: 0 }, run);

  assert.deepEqual(calls, [['mdfind', ["kMDItemFSName == 'it\\'s a\\\\b.md' && kMDItemFSSize == 5"], { timeout: 3000 }]]);
});

test('locateFile returns the hit whose size and mtime match', async () => {
  const t = 1_750_000_000_000;
  const older = await file('a/x.md', 'hello', t - 60_000);
  const right = await file('b/x.md', 'hello', t);
  hits = [older, right];

  assert.deepEqual(await locateFile({ name: 'x.md', size: 5, mtime: t }, run), { path: right });
});

test('locateFile skips hits with another name, size, or a folder', async () => {
  const t = 1_750_000_000_000;
  hits = [
    await file('x.md.bak', 'hello', t), // mdfind wildcard / prefix noise
    await file('c/x.md', 'hello!', t), // size changed since indexing
    path.join(tmpDir, 'gone/x.md'), // deleted since indexing
  ];
  await fs.mkdir(path.join(tmpDir, 'd/x.md'), { recursive: true });
  hits.push(path.join(tmpDir, 'd/x.md'));

  assert.deepEqual(await locateFile({ name: 'x.md', size: 5, mtime: t }, run), { path: null });
});

test('locateFile tolerates sub-second mtime differences and NFD vs NFC names', async () => {
  const t = 1_750_000_000_000;
  const p = await file('Tiếng Việt.md'.normalize('NFD'), 'abc', t + 400);
  hits = [p];

  assert.deepEqual(await locateFile({ name: 'Tiếng Việt.md'.normalize('NFC'), size: 3, mtime: t }, run), { path: p });
});
