import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import path from 'node:path';
import { getStat } from '../repositories/file-system.repo.js';

// Spotlight query string literal: backslash-escape \ and '.
const quote = (s) => `'${s.replace(/[\\']/g, '\\$&')}'`;
const nfc = (s) => s.normalize('NFC');

/**
 * Find where a file dropped into a browser page lives on disk (the browser hides its path).
 * Asks Spotlight (`mdfind`) for files with this exact name and size, then keeps the first
 * one whose mtime is within 1s of `mtime`. Files Spotlight has not indexed are not found.
 * The query goes to `mdfind` as one argument (execFile, no shell).
 * @param {{ name: string, size: number, mtime: number }} input mtime in ms (File.lastModified)
 * @param {(cmd: string, args: string[], opts: object) => Promise<{stdout: string}>} [run] swapped in tests
 * @returns {Promise<{ path: string|null }>}
 */
export async function locateFile({ name, size, mtime }, run = promisify(execFile)) {
  const { stdout } = await run('mdfind', [`kMDItemFSName == ${quote(name)} && kMDItemFSSize == ${size}`], { timeout: 3000 });
  for (const p of stdout.split('\n').filter(Boolean)) {
    if (nfc(path.basename(p)) !== nfc(name)) continue;
    const stat = await getStat(p).catch(() => null);
    if (stat?.isFile() && stat.size === size && Math.abs(stat.mtimeMs - mtime) < 1000) return { path: p };
  }
  return { path: null };
}
