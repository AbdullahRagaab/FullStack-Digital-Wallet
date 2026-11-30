import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { sessionOf, startApp } from './helpers.js';

let t;
let admin;
let user;
before(async () => {
  t = await startApp();
  admin = await t.register('Admin');
  await t.mongoose.connection.collection('users').updateOne({ email: admin.email }, { $set: { role: 'admin' } });
  // log in again so the token carries the admin role
  const login = await t.call('POST', '/auth/login', { email: admin.email, password: 'Passw0rdA' });
  admin.token = sessionOf(login);
  user = await t.register('Normal');
});
after(async () => {
  await t.stop();
});

test('normal users cannot use admin routes', async () => {
  assert.equal((await t.call('GET', '/admin/users', undefined, user.token)).status, 403);
  assert.equal((await t.call('GET', '/admin/transactions', undefined, user.token)).status, 403);
});

test('admin can list users', async () => {
  const res = await t.call('GET', '/admin/users', undefined, admin.token);
  assert.equal(res.status, 200);
  assert.ok(res.json.length >= 2);
  assert.ok(!res.text.includes('$2'));
});

test('admin can block and unblock, and a blocked user loses access', async () => {
  const id = user.user.id;
  const blocked = await t.call('PATCH', `/admin/user/${id}/block`, { isBlocked: true }, admin.token);
  assert.equal(blocked.status, 200);
  assert.equal((await t.call('GET', '/wallet', undefined, user.token)).status, 403);
  await t.call('PATCH', `/admin/user/${id}/block`, { isBlocked: false }, admin.token);
  assert.equal((await t.call('GET', '/wallet', undefined, user.token)).status, 200);
});

test('admin input is validated', async () => {
  assert.equal((await t.call('PATCH', '/admin/user/not-an-id/block', { isBlocked: true }, admin.token)).status, 400);
  assert.equal((await t.call('PATCH', `/admin/user/${user.user.id}/block`, { isBlocked: 'yes' }, admin.token)).status, 400);
  assert.equal((await t.call('PATCH', `/admin/user/${admin.user.id}/block`, { isBlocked: true }, admin.token)).status, 400);
  assert.equal((await t.call('PATCH', '/admin/user/64b000000000000000000000/block', { isBlocked: true }, admin.token)).status, 404);
});
