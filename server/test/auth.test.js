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

test('register sets an httpOnly session cookie and never returns the token or password hash', async () => {
  const { res } = await t.register('Alice');
  assert.equal(res.status, 201);
  assert.ok(res.headers.getSetCookie().some((c) => c.startsWith('wallet_session=') && /HttpOnly/i.test(c)));
  assert.equal(res.json.token, undefined);
  assert.ok(!res.text.includes('$2'));
  assert.equal(res.json.user.role, 'user');
});

test('duplicate email is refused, even with different letter case', async () => {
  const { email } = await t.register();
  const again = await t.call('POST', '/auth/register', {
    name: 'Other',
    email: email.toUpperCase(),
    password: 'Passw0rdA',
    phone: '01000000000',
  });
  assert.equal(again.status, 409);
});

test('weak passwords and bad input are rejected with 400, not 500', async () => {
  const weak = await t.call('POST', '/auth/register', { name: 'x', email: 'w@test.dev', password: 'short', phone: '1' });
  assert.equal(weak.status, 400);
  const injection = await t.call('POST', '/auth/register', {
    name: 'x',
    email: { $ne: '' },
    password: 'Passw0rdA',
    phone: '1',
  });
  assert.equal(injection.status, 400);
  const loginInjection = await t.call('POST', '/auth/login', { email: { $ne: '' }, password: 'x' });
  assert.ok([400, 401].includes(loginInjection.status));
});

test('login works with the right password and fails with the wrong one', async () => {
  const { email } = await t.register();
  const ok = await t.call('POST', '/auth/login', { email, password: 'Passw0rdA' });
  assert.equal(ok.status, 200);
  const bad = await t.call('POST', '/auth/login', { email, password: 'WrongPass1' });
  assert.equal(bad.status, 401);
});

test('the old fake 2FA route is gone', async () => {
  const res = await t.call('POST', '/auth/verify-2fa', { code: '123456' });
  assert.equal(res.status, 404);
});

test('wallet routes need a valid token', async () => {
  assert.equal((await t.call('GET', '/wallet')).status, 401);
  assert.equal((await t.call('GET', '/wallet', undefined, 'bad.token.value')).status, 401);
});
