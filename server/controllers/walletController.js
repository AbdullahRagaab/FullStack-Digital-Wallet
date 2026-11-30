import Wallet from '../models/Wallet.js';
import Transaction from '../models/Transaction.js';
import User from '../models/User.js';
import { isString, toCents, validateAmount } from '../utils/validateInput.js';
import { fraudCheck } from '../utils/fraudCheck.js';
import { HttpError, withTransaction } from '../utils/withTransaction.js';

// Simulated payment processor. No real money moves.
const mockPaymentProcessor = async () => {
  await new Promise((resolve) => setTimeout(resolve, 300));
  return { status: 'approved', reference: `PAY-${Date.now()}` };
};

// Each balance change is one atomic update, and the whole operation (balances plus
// the transaction record) runs inside a database transaction, so it all happens or none of it.
const debit = (userId, cents, entry, session) =>
  Wallet.findOneAndUpdate(
    { userId, balanceCents: { $gte: cents } },
    { $inc: { balanceCents: -cents }, $push: { history: entry } },
    { new: true, session },
  );

const credit = (userId, cents, entry, session) =>
  Wallet.findOneAndUpdate(
    { userId },
    { $inc: { balanceCents: cents }, $push: { history: entry } },
    { new: true, session },
  );

const createTransaction = async (data, session) => {
  const [transaction] = await Transaction.create([{ ...data, status: 'completed' }], { session });
  return transaction;
};

const AMOUNT_MESSAGE = 'Enter an amount between 0.01 and 10000 with at most 2 decimals';

export const getWallet = async (req, res, next) => {
  try {
    const wallet = await Wallet.findOne({ userId: req.user._id });
    if (!wallet) {
      return res.status(404).json({ message: 'Wallet not found' });
    }
    res.json(wallet);
  } catch (error) {
    next(error);
  }
};

export const getHistory = async (req, res, next) => {
  try {
    const transactions = await Transaction.find({
      $or: [{ fromUser: req.user._id }, { toUser: req.user._id }],
    })
      .sort({ createdAt: -1 })
      .limit(50);
    res.json(transactions);
  } catch (error) {
    next(error);
  }
};

export const deposit = async (req, res, next) => {
  try {
    const amount = req.body.amount;
    if (!validateAmount(amount)) {
      return res.status(400).json({ message: AMOUNT_MESSAGE });
    }
    const cents = toCents(amount);
    if (!(await fraudCheck(req.user, cents))) {
      return res.status(403).json({ message: 'Daily deposit limit of 10000 reached' });
    }
    const payment = await mockPaymentProcessor();
    const result = await withTransaction(async (session) => {
      const wallet = await credit(
        req.user._id,
        cents,
        { type: 'deposit', amountCents: cents, status: payment.status, metadata: { reference: payment.reference } },
        session,
      );
      if (!wallet) throw new HttpError(404, 'Wallet not found');
      const transaction = await createTransaction(
        { type: 'deposit', amountCents: cents, toUser: req.user._id, reference: payment.reference },
        session,
      );
      return { wallet, transaction };
    });
    res.json(result);
  } catch (error) {
    next(error);
  }
};

export const withdraw = async (req, res, next) => {
  try {
    const amount = req.body.amount;
    if (!validateAmount(amount)) {
      return res.status(400).json({ message: AMOUNT_MESSAGE });
    }
    const cents = toCents(amount);
    const result = await withTransaction(async (session) => {
      const wallet = await debit(
        req.user._id,
        cents,
        { type: 'withdraw', amountCents: cents, status: 'completed' },
        session,
      );
      if (!wallet) throw new HttpError(400, 'Insufficient funds');
      const transaction = await createTransaction({ type: 'withdraw', amountCents: cents, fromUser: req.user._id }, session);
      return { wallet, transaction };
    });
    res.json(result);
  } catch (error) {
    next(error);
  }
};

export const transfer = async (req, res, next) => {
  try {
    const { amount, recipientEmail } = req.body;
    if (!validateAmount(amount) || !isString(recipientEmail) || !recipientEmail.trim()) {
      return res.status(400).json({ message: 'Invalid transfer data' });
    }
    const recipient = await User.findOne({ email: recipientEmail.trim().toLowerCase() });
    if (!recipient) {
      return res.status(404).json({ message: 'Recipient not found' });
    }
    if (recipient.isBlocked) {
      return res.status(400).json({ message: 'Recipient account is not available' });
    }
    if (recipient._id.equals(req.user._id)) {
      return res.status(400).json({ message: 'Cannot transfer to self' });
    }
    const cents = toCents(amount);

    const transaction = await withTransaction(async (session) => {
      const senderWallet = await debit(
        req.user._id,
        cents,
        { type: 'transfer', amountCents: cents, counterpart: recipient.email, status: 'completed' },
        session,
      );
      if (!senderWallet) throw new HttpError(400, 'Insufficient funds');
      const recipientWallet = await credit(
        recipient._id,
        cents,
        { type: 'transfer', amountCents: cents, counterpart: req.user.email, status: 'completed' },
        session,
      );
      if (!recipientWallet) throw new HttpError(404, 'Recipient wallet not found');
      return createTransaction(
        { type: 'transfer', amountCents: cents, fromUser: req.user._id, toUser: recipient._id },
        session,
      );
    });
    res.json({ transaction });
  } catch (error) {
    next(error);
  }
};
