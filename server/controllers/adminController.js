import mongoose from 'mongoose';
import User from '../models/User.js';
import Transaction from '../models/Transaction.js';

export const listUsers = async (req, res, next) => {
  try {
    const users = await User.find().select('-password').sort({ createdAt: -1 }).limit(500);
    res.json(users);
  } catch (error) {
    next(error);
  }
};

export const listTransactions = async (req, res, next) => {
  try {
    const transactions = await Transaction.find()
      .sort({ createdAt: -1 })
      .limit(500)
      .populate('fromUser toUser', 'email name');
    res.json(transactions);
  } catch (error) {
    next(error);
  }
};

export const blockUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { isBlocked } = req.body;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Invalid user id' });
    }
    if (typeof isBlocked !== 'boolean') {
      return res.status(400).json({ message: 'isBlocked must be true or false' });
    }
    if (String(req.user._id) === id) {
      return res.status(400).json({ message: 'You cannot block your own account' });
    }
    const target = await User.findById(id);
    if (!target) {
      return res.status(404).json({ message: 'User not found' });
    }
    if (target.role === 'admin') {
      return res.status(400).json({ message: 'Admin accounts cannot be blocked' });
    }
    target.isBlocked = isBlocked;
    await target.save();
    const { password, ...safe } = target.toJSON();
    res.json(safe);
  } catch (error) {
    next(error);
  }
};
