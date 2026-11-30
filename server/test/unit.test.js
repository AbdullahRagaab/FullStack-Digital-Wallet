import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateAmount, validateEmail, validatePassword } from '../utils/validateInput.js';
import { parseHistoryQuery, toCsv } from '../utils/transactionQuery.js';

test('validateAmount accepts normal amounts only', () => {
  assert.ok(validateAmount(10));
  assert.ok(validateAmount(0.01));
  assert.ok(validateAmount(10000));
  for (const bad of [0, -1, 10000.01, 1.001, '5', NaN, Infinity, null, undefined, {}]) {
    assert.ok(!validateAmount(bad), String(bad));
  }
});

test('email and password rules', () => {
  assert.ok(validateEmail('a@b.co'));
  assert.ok(!validateEmail({ $ne: '' }));
  assert.ok(!validatePassword('short'));
  assert.ok(validatePassword('Passw0rdA'));
});

test('parseHistoryQuery sets defaults and checks input', () => {
  const { options } = parseHistoryQuery({});
  assert.deepEqual([options.page, options.limit, options.sort], [1, 10, 'newest']);
  assert.ok(parseHistoryQuery({ limit: '51' }).error);
  assert.equal(parseHistoryQuery({ type: 'all' }).options.type, null);
});

test('CSV cells that look like formulas are neutralised and quotes are escaped', () => {
  const csv = toCsv([
    {
      createdAt: new Date('2026-01-01T00:00:00Z'),
      type: 'transfer',
      direction: 'out',
      amountCents: 500,
      counterpart: { email: '=cmd@evil.dev' },
      reference: 'say "hi"',
      status: 'completed',
    },
  ]);
  const row = csv.split('\n')[1];
  assert.ok(row.includes(`"'=cmd@evil.dev"`));
  assert.ok(row.includes('"say ""hi"""'));
  assert.ok(row.includes(',-5.00,'));
});
