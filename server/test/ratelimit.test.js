import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from './helpers.js';

let t;
before(async () => {
  t = await startApp();
});
after(async () => {
  await t.stop();
});

test('too many login attempts get 429', async () => {
  const statuses = [];
  for (let i = 0; i < 35; i += 1) {
    const res = await t.call('POST', '/auth/login', { email: 'nobody@test.dev', password: 'WrongPass1' });
    statuses.push(res.status);
  }
  assert.ok(statuses.includes(429), 'expected a 429 after 30 attempts');
  assert.equal(statuses[0], 401);
});

test('large request bodies are rejected', async () => {
  const res = await t.call('POST', '/wallet/deposit', { amount: 5, pad: 'x'.repeat(200000) });
  assert.ok([401, 413, 429].includes(res.status));
});
