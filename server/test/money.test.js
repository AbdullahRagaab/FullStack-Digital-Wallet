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

test('balances are whole cents: ten deposits of 0.10 make exactly 1.00', async () => {
  const u = await t.register('Cents');
  for (let i = 0; i < 10; i += 1) {
    await t.call('POST', '/wallet/deposit', { amount: 0.1 }, u.token);
  }
  const w = await t.call('GET', '/wallet', undefined, u.token);
  assert.equal(w.json.balanceCents, 100);
  assert.equal(w.json.balance, 1);
  assert.equal(w.json.history[0].amountCents, 10);
});

test('0.1 + 0.2 style amounts do not drift', async () => {
  const u = await t.register('Drift');
  await t.call('POST', '/wallet/deposit', { amount: 0.1 }, u.token);
  await t.call('POST', '/wallet/deposit', { amount: 0.2 }, u.token);
  await t.call('POST', '/wallet/deposit', { amount: 19.99 }, u.token);
  const w = await t.call('GET', '/wallet', undefined, u.token);
  assert.equal(w.json.balanceCents, 2029);
  assert.equal(w.json.balance, 20.29);
});

test('transactions store integer cents and show dollars in the API', async () => {
  const u = await t.register('Ints');
  const res = await t.call('POST', '/wallet/deposit', { amount: 12.34 }, u.token);
  assert.equal(res.json.transaction.amountCents, 1234);
  assert.equal(res.json.transaction.amount, 12.34);
  const doc = await t.mongoose.connection.collection('transactions').findOne({ _id: new t.mongoose.Types.ObjectId(res.json.transaction._id) });
  assert.equal(doc.amountCents, 1234);
  assert.equal(Number.isInteger(doc.amountCents), true);
});

test('a failed transfer rolls everything back (no money moves, no record)', async () => {
  const a = await t.register('Sender');
  const b = await t.register('Receiver');
  await t.call('POST', '/wallet/deposit', { amount: 50 }, a.token);
  // Break the recipient on purpose: no wallet to credit.
  await t.mongoose.connection.collection('wallets').deleteOne({ userId: new t.mongoose.Types.ObjectId(b.user.id) });
  const before = await t.mongoose.connection.collection('transactions').countDocuments();
  const res = await t.call('POST', '/wallet/transfer', { recipientEmail: b.email, amount: 20 }, a.token);
  assert.equal(res.status, 404);
  const w = await t.call('GET', '/wallet', undefined, a.token);
  assert.equal(w.json.balanceCents, 5000);
  assert.equal(w.json.history.length, 1);
  assert.equal(await t.mongoose.connection.collection('transactions').countDocuments(), before);
});

test('old float data is converted to cents once, and old fields are kept', async () => {
  const { migrateMoneyToCents } = await import('../utils/migrateMoney.js');
  const db = t.mongoose.connection;
  const userId = new t.mongoose.Types.ObjectId();
  await db.collection('wallets').insertOne({
    userId,
    balance: 12.34,
    currency: 'USD',
    history: [{ type: 'deposit', amount: 0.1, status: 'completed' }, { type: 'withdraw', amount: 19.99, status: 'completed' }],
  });
  const txId = new t.mongoose.Types.ObjectId();
  await db.collection('transactions').insertOne({ _id: txId, type: 'deposit', amount: 19.99, toUser: userId, status: 'completed' });

  const first = await migrateMoneyToCents();
  assert.ok(first.wallets >= 1 && first.transactions >= 1);
  const w = await db.collection('wallets').findOne({ userId });
  assert.equal(w.balanceCents, 1234);
  assert.deepEqual(w.history.map((h) => h.amountCents), [10, 1999]);
  assert.equal(w.balance, 12.34);
  assert.equal((await db.collection('transactions').findOne({ _id: txId })).amountCents, 1999);

  const second = await migrateMoneyToCents();
  assert.deepEqual(second, { wallets: 0, transactions: 0 });
});
