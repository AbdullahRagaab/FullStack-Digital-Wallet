import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

// Starts the real Express app against a throw-away in-memory MongoDB.
// Reads the session token from the Set-Cookie header of a response.
export const sessionOf = (res) => {
  const raw = res.headers.getSetCookie().find((c) => c.startsWith('wallet_session=')) || '';
  return raw.split(';')[0].replace('wallet_session=', '') || null;
};

export const startApp = async ({ authLimit } = {}) => {
  // A replica set, because MongoDB transactions need one.
  const mongod = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  process.env.NODE_ENV = 'test';
  process.env.RESET_RATE_LIMIT = '1000';
  if (authLimit) process.env.AUTH_RATE_LIMIT = String(authLimit);
  process.env.MONGO_URI = mongod.getUri();
  process.env.JWT_SECRET = 'test-secret';
  process.env.AES_SECRET = 'test-aes-secret';
  await mongoose.connect(process.env.MONGO_URI, { dbName: 'wallet_test' });

  const { default: app } = await import('../server.js');
  const { migrateMoneyToCents } = await import('../utils/migrateMoney.js');
  await migrateMoneyToCents();
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const base = `http://127.0.0.1:${server.address().port}/api`;

  const call = async (method, path, body, token) => {
    const res = await fetch(base + path, {
      method,
      headers: {
        'content-type': 'application/json',
        ...(token ? { cookie: `wallet_session=${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
    return { status: res.status, json, text, headers: res.headers };
  };

  let counter = 0;
  const register = async (name = 'Test User') => {
    counter += 1;
    const email = `user${counter}-${Date.now()}@test.dev`;
    const res = await call('POST', '/auth/register', {
      name,
      email,
      password: 'Passw0rdA',
      phone: '01000000000',
    });
    return { email, token: sessionOf(res), user: res.json.user, res };
  };

  const stop = async () => {
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
    await mongod.stop();
  };

  return { call, register, stop, mongoose, base };
};
