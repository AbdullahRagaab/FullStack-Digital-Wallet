import Wallet from '../models/Wallet.js';
import Transaction from '../models/Transaction.js';
import User from '../models/User.js';
import { isString, toCents, validateAmount } from '../utils/validateInput.js';
import { fraudCheck } from '../utils/fraudCheck.js';

// Simulated payment processor. No real money moves.
const mockPaymentProcessor = async () => {
  await new Promise((resolve) => setTimeout(resolve, 300));
  return { status: 'approved', reference: `PAY-${Date.now()}` };
};

// Balance changes are single atomic updates, so two requests at the same time
// can never spend the same money twice.
const debit = (userId, amount, entry) =>
  Wallet.findOneAndUpdate(
    { userId, balance: { $gte: amount } },
    { $inc: { balance: -amount }, $push: { history: entry } },
    { new: true },
  );

const credit = (userId, amount, entry) =>
  Wallet.findOneAndUpdate(
    { userId },
    { $inc: { balance: amount }, $push: { history: entry } },
    { new: true },
  );

const recordTransaction = async (data, userChanges) => {
  const transaction = await Transaction.create({ ...data, status: 'completed' });
  await Promise.all(
    userChanges.map(({ userId, delta }) =>
      User.findByIdAndUpdate(userId, {
        $inc: { walletBalance: delta },
        $push: { transactions: transaction._id },
      }),
    ),
  );
  return transaction;
};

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
      return res.status(400).json({ message: 'Enter an amount between 0.01 and 10000 with at most 2 decimals' });
    }
    if (!(await fraudCheck(req.user, amount))) {
      return res.status(403).json({ message: 'Daily deposit limit of 10000 reached' });
    }
    const payment = await mockPaymentProcessor();
    const wallet = await credit(req.user._id, toCents(amount), {
      type: 'deposit',
      amount,
      status: payment.status,
      metadata: { reference: payment.reference },
    });
    if (!wallet) {
      return res.status(404).json({ message: 'Wallet not found' });
    }
    const transaction = await recordTransaction(
      { type: 'deposit', amount, toUser: req.user._id, reference: payment.reference },
      [{ userId: req.user._id, delta: amount }],
    );
    res.json({ wallet, transaction });
  } catch (error) {
    next(error);
  }
};

export const withdraw = async (req, res, next) => {
  try {
    const amount = req.body.amount;
    if (!validateAmount(amount)) {
      return res.status(400).json({ message: 'Enter an amount between 0.01 and 10000 with at most 2 decimals' });
    }
    const wallet = await debit(req.user._id, toCents(amount), {
      type: 'withdraw',
      amount,
      status: 'completed',
    });
    if (!wallet) {
      return res.status(400).json({ message: 'Insufficient funds' });
    }
    const transaction = await recordTransaction(
      { type: 'withdraw', amount, fromUser: req.user._id },
      [{ userId: req.user._id, delta: -amount }],
    );
    res.json({ wallet, transaction });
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

    const senderWallet = await debit(req.user._id, cents, {
      type: 'transfer',
      amount,
      counterpart: recipient.email,
      status: 'completed',
    });
    if (!senderWallet) {
      return res.status(400).json({ message: 'Insufficient funds' });
    }

    let recipientWallet = null;
    try {
      recipientWallet = await credit(recipient._id, cents, {
        type: 'transfer',
        amount,
        counterpart: req.user.email,
        status: 'completed',
      });
    } catch (error) {
      recipientWallet = null;
    }
    if (!recipientWallet) {
      // The recipient could not be paid, so give the money back to the sender.
      await Wallet.updateOne({ userId: req.user._id }, { $inc: { balance: cents } });
      return res.status(500).json({ message: 'Transfer failed, no money was moved' });
    }

    const transaction = await recordTransaction(
      { type: 'transfer', amount, fromUser: req.user._id, toUser: recipient._id },
      [
        { userId: req.user._id, delta: -amount },
        { userId: recipient._id, delta: amount },
      ],
    );
    res.json({ transaction });
  } catch (error) {
    next(error);
  }
};
