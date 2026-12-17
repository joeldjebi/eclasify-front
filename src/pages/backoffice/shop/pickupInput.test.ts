// Lancer : node --test src/pages/backoffice/shop/pickupInput.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normalizePickupCode, parsePickupInput } from './pickupInput.ts';

const TOKEN = '3f2b1c9e-8a4d-4c1e-9b7a-1d2e3f4a5b6c.dGhpc0lzQVNpZ25hdHVyZUhlcmU';

test('normalise le code : majuscules, sans espaces ni tirets', () => {
  assert.equal(normalizePickupCode(' ab3-k7 m '), 'AB3K7M');
});

test('reconnaît un jeton de QR', () => {
  assert.deepEqual(parsePickupInput(` ${TOKEN}\n`), { token: TOKEN });
});

test('reconnaît un jeton dans une adresse', () => {
  assert.deepEqual(parsePickupInput(`https://eclesify.com/retrait?token=${TOKEN}`), { token: TOKEN });
  assert.deepEqual(parsePickupInput(`https://eclesify.com/retrait/${TOKEN}`), { token: TOKEN });
});

test('reconnaît un code saisi', () => {
  assert.deepEqual(parsePickupInput('ab3 k7m'), { code: 'AB3K7M' });
});

test('refuse le reste', () => {
  assert.equal(parsePickupInput(''), null);
  assert.equal(parsePickupInput('???'), null);
  assert.equal(parsePickupInput('bonjour tout le monde'), null);
});
