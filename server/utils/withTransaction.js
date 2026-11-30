import mongoose from 'mongoose';

// Runs fn(session) inside a MongoDB transaction. Everything inside commits
// together or not at all. Transient conflicts are retried by the driver.
export const withTransaction = async (fn) => {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
};

// Thrown inside a transaction to roll it back and answer with an HTTP status.
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}
