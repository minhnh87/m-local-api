import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { revealFolder } from '../src/services/folders.service.js';
import { NotFoundError, BadRequestError } from '../src/lib/errors.js';

let tmpDir, calls;
const run = async (cmd, args) => { calls.push([cmd, args]); };

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'm-local-api-reveal-'));
  calls = [];
});

afterEach(async () => {
  await fs.rm(tmpDir, { recursive: true, force: true });
});

test('revealFolder runs `open -R <folder>` with the path as one argument', async () => {
  const dir = path.join(tmpDir, 'a b; rm -rf x');
  await fs.mkdir(dir);

  const result = await revealFolder({ path: dir }, run);

  assert.deepEqual(calls, [['open', ['-R', dir]]]);
  assert.deepEqual(result, { success: true, path: dir });
});

test('revealFolder throws NotFoundError for a missing folder and runs nothing', async () => {
  await assert.rejects(revealFolder({ path: path.join(tmpDir, 'nope') }, run), NotFoundError);
  assert.deepEqual(calls, []);
});

test('revealFolder throws BadRequestError for a file and runs nothing', async () => {
  const file = path.join(tmpDir, 'f.md');
  await fs.writeFile(file, 'x');

  await assert.rejects(revealFolder({ path: file }, run), BadRequestError);
  assert.deepEqual(calls, []);
});
