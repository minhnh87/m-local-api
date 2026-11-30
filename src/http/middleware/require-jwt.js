import crypto from 'node:crypto';
import { config } from '../../config/index.js';
import { UnauthorizedError } from '../../lib/errors.js';

// "Baerer" (sic) is deliberate: signal-api issues the token and checks the same prefix.
const PREFIX = 'Baerer ';

const decode = (part) => JSON.parse(Buffer.from(part, 'base64url'));

// RS256 JWT issued by signal-api: only alg RS256, signature by config.jwtPublicKey, exp in the future.
function isValid(token) {
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [header, payload, signature] = parts;
  try {
    if (decode(header).alg !== 'RS256') return false;
    const signed = crypto.verify('sha256', Buffer.from(`${header}.${payload}`),
      config.jwtPublicKey, Buffer.from(signature, 'base64url'));
    const { exp } = decode(payload);
    return signed && typeof exp === 'number' && exp * 1000 > Date.now();
  } catch {
    return false;
  }
}

/**
 * Require `Authorization: Baerer <jwt>` on every request except CORS preflight
 * and `/health` (liveness).
 */
export function requireJwt(req, _res, next) {
  if (req.method === 'OPTIONS') return next(); // cors already answered preflight
  if (req.path === '/health') return next(); // liveness stays open

  const header = req.get('authorization');
  if (header && header.startsWith(PREFIX) && isValid(header.slice(PREFIX.length))) return next();
  return next(new UnauthorizedError());
}
