import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { sessionOf, startApp } from './helpers.js';
import { outbox } from '../utils/mailer.js';

let t;
before(async () => {
  t = await startApp({ authLimit: 1000 });
});
after(async () => {
  await t.stop();
});

const tokenFromMail = (mail) => mail.text.match(/token=([a-f0-9]{64})/)[1];

test('login sets an httpOnly, SameSite cookie and the token is not in the body', async () => {
  const u = await t.register('Cookie');
  const res = await t.call('POST', '/auth/login', { email: u.email, password: 'Passw0rdA' });
  const cookie = res.headers.getSetCookie().find((c) => c.startsWith('wallet_session='));
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /SameSite=Lax/i);
  assert.equal(res.json.token, undefined);
});

test('GET /auth/me returns the logged-in user, and 401 without a session', async () => {
  const u = await t.register('Me');
  const res = await t.call('GET', '/auth/me', undefined, u.token);
  assert.equal(res.status, 200);
  assert.equal(res.json.user.email, u.email);
  assert.equal(res.json.user.password, undefined);
  assert.equal((await t.call('GET', '/auth/me')).status, 401);
});

test('logout clears the cookie', async () => {
  const res = await t.call('POST', '/auth/logout');
  const cookie = res.headers.getSetCookie().find((c) => c.startsWith('wallet_session='));
  assert.match(cookie, /Expires=Thu, 01 Jan 1970/);
});

test('profile edit changes name and phone, and validates input', async () => {
  const u = await t.register('Old Name');
  const ok = await t.call('PATCH', '/auth/profile', { name: 'New Name', phone: '0111 222 3333' }, u.token);
  assert.equal(ok.status, 200);
  assert.equal(ok.json.user.name, 'New Name');
  assert.equal((await t.call('GET', '/auth/me', undefined, u.token)).json.user.name, 'New Name');
  assert.equal((await t.call('PATCH', '/auth/profile', { name: 'x' }, u.token)).status, 400);
  assert.equal((await t.call('PATCH', '/auth/profile', { phone: 'abc' }, u.token)).status, 400);
  assert.equal((await t.call('PATCH', '/auth/profile', {}, u.token)).status, 400);
  assert.equal((await t.call('PATCH', '/auth/profile', { name: 'Hacker', email: 'x@y.dev', role: 'admin' }, u.token)).json.user.role, 'user');
  assert.equal((await t.call('PATCH', '/auth/profile', { name: 'Z' }, undefined)).status, 401);
});

test('change password: needs the current one, enforces rules, signs out old sessions', async () => {
  const u = await t.register('Changer');
  assert.equal((await t.call('POST', '/auth/change-password', { currentPassword: 'wrong', newPassword: 'NewPassw0rd' }, u.token)).status, 401);
  assert.equal((await t.call('POST', '/auth/change-password', { currentPassword: 'Passw0rdA', newPassword: 'weak' }, u.token)).status, 400);
  assert.equal((await t.call('POST', '/auth/change-password', { currentPassword: 'Passw0rdA', newPassword: 'Passw0rdA' }, u.token)).status, 400);
  await new Promise((r) => setTimeout(r, 1100));
  const ok = await t.call('POST', '/auth/change-password', { currentPassword: 'Passw0rdA', newPassword: 'NewPassw0rd' }, u.token);
  assert.equal(ok.status, 200);
  const fresh = sessionOf(ok);
  assert.ok(fresh);
  assert.equal((await t.call('GET', '/auth/me', undefined, u.token)).status, 401);
  assert.equal((await t.call('GET', '/auth/me', undefined, fresh)).status, 200);
  assert.equal((await t.call('POST', '/auth/login', { email: u.email, password: 'Passw0rdA' })).status, 401);
  assert.equal((await t.call('POST', '/auth/login', { email: u.email, password: 'NewPassw0rd' })).status, 200);
});

test('forgot password answers the same for known and unknown emails', async () => {
  const u = await t.register('Forgot');
  const before = outbox.length;
  const known = await t.call('POST', '/auth/forgot-password', { email: u.email });
  const unknown = await t.call('POST', '/auth/forgot-password', { email: 'nobody-here@test.dev' });
  const junk = await t.call('POST', '/auth/forgot-password', { email: { $ne: '' } });
  assert.equal(known.status, 200);
  assert.deepEqual(unknown.json, known.json);
  assert.deepEqual(junk.json, known.json);
  assert.equal(outbox.length, before + 1);
  assert.equal(outbox.at(-1).to, u.email);
});

test('reset password: link works once, new password works, old sessions end', async () => {
  const u = await t.register('Resetter');
  await t.call('POST', '/auth/forgot-password', { email: u.email });
  const token = tokenFromMail(outbox.at(-1));
  const stored = await t.mongoose.connection.collection('users').findOne({ email: u.email });
  assert.notEqual(stored.resetTokenHash, token, 'only a hash is stored');

  assert.equal((await t.call('POST', '/auth/reset-password', { token, password: 'weak' })).status, 400);
  await new Promise((r) => setTimeout(r, 1100));
  const ok = await t.call('POST', '/auth/reset-password', { token, password: 'BrandNew1Pass' });
  assert.equal(ok.status, 200);
  assert.equal((await t.call('POST', '/auth/reset-password', { token, password: 'Another1Pass' })).status, 400);
  assert.equal((await t.call('POST', '/auth/login', { email: u.email, password: 'BrandNew1Pass' })).status, 200);
  assert.equal((await t.call('POST', '/auth/login', { email: u.email, password: 'Passw0rdA' })).status, 401);
  assert.equal((await t.call('GET', '/auth/me', undefined, u.token)).status, 401);
});

test('reset links expire and bad tokens are refused', async () => {
  const u = await t.register('Expirer');
  await t.call('POST', '/auth/forgot-password', { email: u.email });
  const token = tokenFromMail(outbox.at(-1));
  await t.mongoose.connection.collection('users').updateOne({ email: u.email }, { $set: { resetTokenExpires: new Date(Date.now() - 1000) } });
  assert.equal((await t.call('POST', '/auth/reset-password', { token, password: 'BrandNew1Pass' })).status, 400);
  assert.equal((await t.call('POST', '/auth/reset-password', { token: 'abc', password: 'BrandNew1Pass' })).status, 400);
  assert.equal((await t.call('POST', '/auth/reset-password', { token: { $ne: '' }, password: 'BrandNew1Pass' })).status, 400);
});

test('a blocked user gets no reset email', async () => {
  const u = await t.register('Blocked');
  await t.mongoose.connection.collection('users').updateOne({ email: u.email }, { $set: { isBlocked: true } });
  const before = outbox.length;
  await t.call('POST', '/auth/forgot-password', { email: u.email });
  assert.equal(outbox.length, before);
});
