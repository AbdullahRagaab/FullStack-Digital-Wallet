import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from './helpers.js';

let t;
let a;
let b;
let c;
before(async () => {
  t = await startApp();
  a = await t.register('Alice Anders');
  b = await t.register('Bob Brown');
  c = await t.register('Carol Clark');
  // 8 deposits + 3 withdrawals + transfers = 15 transactions for Alice
  for (let i = 1; i <= 8; i += 1) {
    await t.call('POST', '/wallet/deposit', { amount: i * 10 }, a.token);
  }
  for (let i = 1; i <= 3; i += 1) {
    await t.call('POST', '/wallet/withdraw', { amount: i }, a.token);
  }
  await t.call('POST', '/wallet/transfer', { recipientEmail: b.email, amount: 7 }, a.token);
  await t.call('POST', '/wallet/transfer', { recipientEmail: b.email, amount: 8 }, a.token);
  await t.call('POST', '/wallet/transfer', { recipientEmail: c.email, amount: 9 }, a.token);
  await t.call('POST', '/wallet/transfer', { recipientEmail: a.email.replace(/^/, ''), amount: 1 }, b.token);
});
after(async () => {
  await t.stop();
});

const list = (query, token = a.token) => t.call('GET', `/wallet/transactions${query}`, undefined, token);

test('pagination returns pages with totals and no overlap', async () => {
  const p1 = await list('?page=1&limit=5');
  const p2 = await list('?page=2&limit=5');
  const p4 = await list('?page=4&limit=5');
  assert.equal(p1.status, 200);
  assert.equal(p1.json.total, 15);
  assert.equal(p1.json.pages, 3);
  assert.equal(p1.json.items.length, 5);
  assert.equal(p2.json.items.length, 5);
  assert.equal(p4.json.items.length, 0);
  const ids = new Set([...p1.json.items, ...p2.json.items].map((x) => x._id));
  assert.equal(ids.size, 10);
});

test('newest first by default and oldest first on request', async () => {
  const newest = await list('?limit=50');
  const oldest = await list('?limit=50&sort=oldest');
  assert.equal(newest.json.items[0]._id, oldest.json.items[oldest.json.items.length - 1]._id);
});

test('filter by type', async () => {
  const deposits = await list('?type=deposit&limit=50');
  assert.equal(deposits.json.total, 8);
  assert.ok(deposits.json.items.every((x) => x.type === 'deposit' && x.direction === 'in'));
  const withdrawals = await list('?type=withdraw&limit=50');
  assert.equal(withdrawals.json.total, 3);
  assert.ok(withdrawals.json.items.every((x) => x.direction === 'out'));
});

test('transfers show direction and counterpart from the user point of view', async () => {
  const sent = await list('?type=transfer&limit=50');
  assert.equal(sent.json.total, 4);
  const toCarol = sent.json.items.find((x) => x.amount === 9);
  assert.equal(toCarol.direction, 'out');
  assert.equal(toCarol.counterpart.email, c.email);
  const received = sent.json.items.find((x) => x.amount === 1);
  assert.equal(received.direction, 'in');
  assert.equal(received.counterpart.email, b.email);
});

test('filter by date range', async () => {
  const today = new Date().toISOString().slice(0, 10);
  assert.equal((await list(`?from=${today}&to=${today}&limit=50`)).json.total, 15);
  assert.equal((await list('?to=2000-01-01&limit=50')).json.total, 0);
  assert.equal((await list('?from=2999-01-01&limit=50')).json.total, 0);
});

test('search by counterpart name, email, reference and amount', async () => {
  assert.equal((await list('?q=carol')).json.total, 1);
  assert.equal((await list(`?q=${encodeURIComponent(b.email)}`)).json.total, 3);
  assert.equal((await list('?q=PAY-')).json.total, 8);
  const byAmount = await list('?q=80');
  assert.ok(byAmount.json.items.some((x) => x.amount === 80 && x.type === 'deposit'));
  assert.equal((await list('?q=zzzz-nothing')).json.total, 0);
});

test('search text is not treated as a regular expression', async () => {
  const res = await list('?q=.*');
  assert.equal(res.status, 200);
  assert.equal(res.json.total, 0);
});

test('users only see their own transactions', async () => {
  const outsider = await t.register('Outsider');
  const res = await list('?limit=50', outsider.token);
  assert.equal(res.json.total, 0);
  const carol = await list('?limit=50', c.token);
  assert.equal(carol.json.total, 1);
});

test('bad query values are rejected with 400', async () => {
  for (const q of ['?page=0', '?page=abc', '?limit=999', '?type=hack', '?from=yesterday', '?from=2026-02-01&to=2026-01-01', '?sort=random', '?page[a]=1']) {
    assert.equal((await list(q)).status, 400, q);
  }
});

test('history endpoints need a token', async () => {
  assert.equal((await t.call('GET', '/wallet/transactions')).status, 401);
  assert.equal((await t.call('GET', '/wallet/transactions/export')).status, 401);
  assert.equal((await t.call('GET', '/wallet/stats')).status, 401);
});

test('CSV export respects filters and signs amounts', async () => {
  const res = await t.call('GET', '/wallet/transactions/export?type=transfer', undefined, a.token);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/csv/);
  assert.match(res.headers.get('content-disposition'), /transactions\.csv/);
  const lines = res.text.trim().split('\n');
  assert.equal(lines[0], 'date,type,direction,amount,counterpart,reference,status');
  assert.equal(lines.length, 5);
  assert.ok(lines.some((l) => l.includes(',-9.00,')));
  assert.ok(lines.some((l) => l.includes(',1.00,')));
});

test('stats add up money in and out per day', async () => {
  const res = await t.call('GET', '/wallet/stats?days=7', undefined, a.token);
  assert.equal(res.status, 200);
  assert.equal(res.json.series.length, 7);
  assert.equal(res.json.totalIn, 361);
  assert.equal(res.json.totalOut, 30);
  const last = res.json.series[6];
  assert.equal(last.in, 361);
  assert.equal(last.out, 30);
  assert.equal((await t.call('GET', '/wallet/stats?days=0', undefined, a.token)).status, 400);
  assert.equal((await t.call('GET', '/wallet/stats?days=500', undefined, a.token)).status, 400);
});
