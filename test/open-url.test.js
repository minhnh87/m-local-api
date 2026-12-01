import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { openFileUrl } from '../src/services/open.service.js';
import { NotFoundError, BadRequestError } from '../src/lib/errors.js';

let tmpDir, calls;
const run = async (cmd, args) => { calls.push([cmd, args]); };

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'm-local-api-open-'));
  calls = [];
});

afterEach(async () => {
  await fs.rm(tmpDir, { recursive: true, force: true });
});

test('openFileUrl opens the file:// URL in Chrome as one argument, keeping the #hash', async () => {
  const file = path.join(tmpDir, 'a b; rm -rf x', 'index.html');
  await fs.mkdir(path.dirname(file));
  await fs.writeFile(file, 'x');
  const url = pathToFileURL(file).href + '#/calendar';

  const result = await openFileUrl({ url }, run);

  assert.deepEqual(calls, [['open', ['-a', 'Google Chrome', url]]]);
  assert.deepEqual(result, { success: true, url });
});

test('openFileUrl also opens a folder', async () => {
  const url = pathToFileURL(tmpDir).href + '/';
  await openFileUrl({ url }, run);
  assert.deepEqual(calls, [['open', ['-a', 'Google Chrome', url]]]);
});

test('openFileUrl refuses anything that is not a local file:// URL and runs nothing', async () => {
  for (const url of ['https://example.com/', 'javascript:alert(1)', '/Users/x/a.html', 'not a url', 'file://otherhost/a.html']) {
    await assert.rejects(openFileUrl({ url }, run), BadRequestError, url);
  }
  assert.deepEqual(calls, []);
});

test('openFileUrl throws NotFoundError for a missing file and runs nothing', async () => {
  const url = pathToFileURL(path.join(tmpDir, 'nope.html')).href;
  await assert.rejects(openFileUrl({ url }, run), NotFoundError);
  assert.deepEqual(calls, []);
});
