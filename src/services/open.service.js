import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { BadRequestError, NotFoundError } from '../lib/errors.js';
import { pathExists } from '../repositories/file-system.repo.js';

/**
 * Open a local file:// URL in a new Chrome tab (`open -a "Google Chrome" <url>`).
 * A page served over http(s) may not open file:// links itself, so it asks this service.
 * The URL goes to Chrome as is, so its #hash survives; it is one argument (execFile, no shell).
 * @param {{ url: string }} input
 * @param {(cmd: string, args: string[]) => Promise<unknown>} [run] runs the command; swapped in tests
 */
export async function openFileUrl({ url }, run = promisify(execFile)) {
  let u, file;
  try {
    u = new URL(url);
    if (u.protocol !== 'file:') throw new Error();
    file = fileURLToPath(u); // throws for file://otherhost/...
  } catch {
    throw new BadRequestError('Only local file:// URLs can be opened');
  }
  if (!(await pathExists(file))) throw new NotFoundError('File not found');

  await run('open', ['-a', 'Google Chrome', u.href]);
  return { success: true, url: u.href };
}
