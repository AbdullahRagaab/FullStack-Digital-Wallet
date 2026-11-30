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

const balance = async (token) => (await t.call('GET', '/wallet', undefined, token)).json.balance;

test('deposit and withdraw change the balance', async () => {
  const a = await t.register();
  assert.equal((await t.call('POST', '/wallet/deposit', { amount: 200 }, a.token)).status, 200);
  assert.equal((await t.call('POST', '/wallet/withdraw', { amount: 50.25 }, a.token)).status, 200);
  assert.equal(await balance(a.token), 149.75);
});

test('invalid amounts are refused', async () => {
  const a = await t.register();
  for (const amount of [0, -5, '50', 1.234, 10001, null, NaN, Infinity]) {
    const res = await t.call('POST', '/wallet/deposit', { amount }, a.token);
    assert.equal(res.status, 400, `amount ${String(amount)} should be refused`);
  }
});

test('cannot withdraw more than the balance', async () => {
  const a = await t.register();
  await t.call('POST', '/wallet/deposit', { amount: 100 }, a.token);
  const res = await t.call('POST', '/wallet/withdraw', { amount: 100.01 }, a.token);
  assert.equal(res.status, 400);
  assert.equal(await balance(a.token), 100);
});

test('daily deposit cap of 10000 is enforced', async () => {
  const a = await t.register();
  assert.equal((await t.call('POST', '/wallet/deposit', { amount: 6000 }, a.token)).status, 200);
  const over = await t.call('POST', '/wallet/deposit', { amount: 5000 }, a.token);
  assert.equal(over.status, 403);
  assert.equal(await balance(a.token), 6000);
});

test('parallel withdrawals cannot spend the same money twice', async () => {
  const a = await t.register();
  await t.call('POST', '/wallet/deposit', { amount: 500 }, a.token);
  const results = await Promise.all(
    [1, 2, 3, 4, 5].map(() => t.call('POST', '/wallet/withdraw', { amount: 400 }, a.token)),
  );
  assert.equal(results.filter((r) => r.status === 200).length, 1);
  assert.equal(await balance(a.token), 100);
});

test('transfer moves money and parallel transfers cannot create money', async () => {
  const a = await t.register();
  const b = await t.register();
  await t.call('POST', '/wallet/deposit', { amount: 400 }, a.token);
  const results = await Promise.all(
    [1, 2, 3, 4].map(() => t.call('POST', '/wallet/transfer', { recipientEmail: b.email, amount: 300 }, a.token)),
  );
  assert.equal(results.filter((r) => r.status === 200).length, 1);
  assert.equal(await balance(a.token), 100);
  assert.equal(await balance(b.token), 300);
});

test('transfer rules: unknown recipient, self and blocked recipient', async () => {
  const a = await t.register();
  const b = await t.register();
  await t.call('POST', '/wallet/deposit', { amount: 100 }, a.token);
  assert.equal((await t.call('POST', '/wallet/transfer', { recipientEmail: 'nobody@test.dev', amount: 5 }, a.token)).status, 404);
  assert.equal((await t.call('POST', '/wallet/transfer', { recipientEmail: a.email, amount: 5 }, a.token)).status, 400);
  await t.mongoose.connection.collection('users').updateOne({ email: b.email }, { $set: { isBlocked: true } });
  assert.equal((await t.call('POST', '/wallet/transfer', { recipientEmail: b.email, amount: 5 }, a.token)).status, 400);
  assert.equal(await balance(a.token), 100);
});
