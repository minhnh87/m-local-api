import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { config } from '../src/config/index.js';
import { requireJwt } from '../src/http/middleware/require-jwt.js';
import { UnauthorizedError } from '../src/lib/errors.js';

// Test key pair stands in for signal-api's config/jwt-*.pem.
const keys = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const other = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const pubPem = keys.publicKey.export({ type: 'spki', format: 'pem' });
let realKey;
before(() => { realKey = config.jwtPublicKey; config.jwtPublicKey = keys.publicKey; });
after(() => { config.jwtPublicKey = realKey; });

const b64 = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');
const now = () => Math.floor(Date.now() / 1000);
function jwt({ alg = 'RS256', exp = now() + 3600, key = keys.privateKey } = {}) {
  const data = `${b64({ alg })}.${b64({ sub: 'admin', exp })}`;
  const sig = alg === 'RS256' ? crypto.sign('sha256', Buffer.from(data), key)
    : alg === 'HS256' ? crypto.createHmac('sha256', key).update(data).digest()
      : Buffer.alloc(0);
  return `${data}.${sig.toString('base64url')}`;
}

// Runs the middleware on a fake request; resolves to the error passed to next() (undefined = allowed).
function run({ method = 'GET', path = '/tree', auth } = {}) {
  let err = 'next-not-called';
  const req = { method, path, get: (h) => (h.toLowerCase() === 'authorization' ? auth : undefined) };
  requireJwt(req, {}, (e) => { err = e; });
  return err;
}

test('valid RS256 token with Baerer prefix passes', () => {
  assert.equal(run({ auth: 'Baerer ' + jwt() }), undefined);
});

test('/health and CORS preflight pass without a token', () => {
  assert.equal(run({ path: '/health' }), undefined);
  assert.equal(run({ method: 'OPTIONS' }), undefined);
});

const valid = jwt();
const [h, p, s] = valid.split('.');
const rejected = {
  'missing header': undefined,
  'standard Bearer prefix': 'Bearer ' + valid,
  'expired': 'Baerer ' + jwt({ exp: now() - 1 }),
  'no exp claim': 'Baerer ' + jwt({ exp: null }),
  'signed by another key': 'Baerer ' + jwt({ key: other.privateKey }),
  'alg none': 'Baerer ' + jwt({ alg: 'none' }),
  'HS256 signed with the public key': 'Baerer ' + jwt({ alg: 'HS256', key: pubPem }),
  'tampered payload': `Baerer ${h}.${b64({ sub: 'root', exp: now() + 3600 })}.${s}`,
  'malformed': 'Baerer not.a.jwt',
  'two segments': `Baerer ${h}.${p}`,
};

for (const [name, auth] of Object.entries(rejected)) {
  test(`401 when ${name}`, () => {
    assert.ok(run({ auth }) instanceof UnauthorizedError);
  });
}

test('only the exact /health path is open', () => {
  assert.ok(run({ path: '/x/health' }) instanceof UnauthorizedError);
});
