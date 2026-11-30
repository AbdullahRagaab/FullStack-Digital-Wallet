import User from '../models/User.js';
import Wallet from '../models/Wallet.js';
import crypto from 'crypto';
import generateJWT from '../utils/generateJWT.js';
import { clearSessionCookie, setSessionCookie } from '../utils/session.js';
import { sendMail } from '../utils/mailer.js';
import {
  isString,
  validateEmail,
  validateName,
  validatePassword,
  validatePhone,
} from '../utils/validateInput.js';

const publicUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  phone: user.phone,
});

export const register = async (req, res, next) => {
  try {
    const { name, email, password, phone } = req.body;
    if (!name || !email || !password || !phone) {
      return res.status(400).json({ message: 'All fields are required' });
    }
    if (!validateName(name)) {
      return res.status(400).json({ message: 'Name must be 2 to 80 characters' });
    }
    if (!validateEmail(email)) {
      return res.status(400).json({ message: 'Invalid email address' });
    }
    if (!validatePassword(password)) {
      return res.status(400).json({
        message: 'Password needs 8+ characters with an uppercase letter, a lowercase letter and a number',
      });
    }
    if (!validatePhone(phone)) {
      return res.status(400).json({ message: 'Invalid phone number' });
    }
    const cleanEmail = email.trim().toLowerCase();
    const existing = await User.findOne({ email: cleanEmail });
    if (existing) {
      return res.status(409).json({ message: 'Email already in use' });
    }
    let user;
    try {
      user = await User.create({ name: name.trim(), email: cleanEmail, password, phone: phone.trim() });
    } catch (error) {
      if (error.code === 11000) {
        return res.status(409).json({ message: 'Email already in use' });
      }
      throw error;
    }
    await Wallet.create({ userId: user._id });
    setSessionCookie(res, generateJWT({ id: user._id, role: user.role }));
    res.status(201).json({ user: publicUser(user) });
  } catch (error) {
    next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!isString(email) || !isString(password)) {
      return res.status(400).json({ message: 'Email and password are required' });
    }
    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    if (user.isBlocked) {
      return res.status(403).json({ message: 'Account blocked. Contact support.' });
    }
    setSessionCookie(res, generateJWT({ id: user._id, role: user.role }));
    res.json({ user: publicUser(user) });
  } catch (error) {
    next(error);
  }
};

export const me = (req, res) => {
  res.json({ user: publicUser(req.user) });
};

export const logout = (req, res) => {
  clearSessionCookie(res);
  res.json({ message: 'Logged out' });
};

export const updateProfile = async (req, res, next) => {
  try {
    const { name, phone } = req.body;
    if (name === undefined && phone === undefined) {
      return res.status(400).json({ message: 'Nothing to update' });
    }
    if (name !== undefined && !validateName(name)) {
      return res.status(400).json({ message: 'Name must be 2 to 80 characters' });
    }
    if (phone !== undefined && !validatePhone(phone)) {
      return res.status(400).json({ message: 'Invalid phone number' });
    }
    const user = await User.findById(req.user._id);
    if (name !== undefined) user.name = name.trim();
    if (phone !== undefined) user.phone = phone.trim();
    await user.save();
    res.json({ user: publicUser(user) });
  } catch (error) {
    next(error);
  }
};

const PASSWORD_MESSAGE = 'Password needs 8+ characters with an uppercase letter, a lowercase letter and a number';

export const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!isString(currentPassword) || !isString(newPassword)) {
      return res.status(400).json({ message: 'Current and new password are required' });
    }
    if (!validatePassword(newPassword)) {
      return res.status(400).json({ message: PASSWORD_MESSAGE });
    }
    const user = await User.findById(req.user._id);
    if (!(await user.comparePassword(currentPassword))) {
      return res.status(401).json({ message: 'Current password is wrong' });
    }
    if (currentPassword === newPassword) {
      return res.status(400).json({ message: 'New password must be different' });
    }
    user.password = newPassword;
    await user.save();
    // Older sessions are now invalid, so give this browser a fresh one.
    setSessionCookie(res, generateJWT({ id: user._id, role: user.role }));
    res.json({ message: 'Password changed' });
  } catch (error) {
    next(error);
  }
};

const RESET_MINUTES = 30;
const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

// Always answers the same way, so it cannot be used to find out which emails have accounts.
export const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    const answer = { message: 'If that email has an account, a reset link is on its way.' };
    if (!validateEmail(email)) {
      return res.json(answer);
    }
    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (user && !user.isBlocked) {
      const alreadySent =
        user.resetTokenExpires && user.resetTokenExpires.getTime() - Date.now() > (RESET_MINUTES - 1) * 60 * 1000;
      if (!alreadySent) {
        const token = crypto.randomBytes(32).toString('hex');
        user.resetTokenHash = hashToken(token);
        user.resetTokenExpires = new Date(Date.now() + RESET_MINUTES * 60 * 1000);
        await user.save();
        const base = (process.env.CLIENTURL || 'https://abdullah-wallet.vercel.app').replace(/\/$/, '');
        await sendMail({
          to: user.email,
          subject: 'Reset your Digital Wallet password',
          text: `Use this link to choose a new password. It works once and expires in ${RESET_MINUTES} minutes.\n\n${base}/reset-password?token=${token}\n\nIf you did not ask for this, ignore this email.`,
        });
      }
    }
    res.json(answer);
  } catch (error) {
    next(error);
  }
};

export const resetPassword = async (req, res, next) => {
  try {
    const { token, password } = req.body;
    if (!isString(token) || !/^[a-f0-9]{64}$/.test(token) || !isString(password)) {
      return res.status(400).json({ message: 'Reset link is invalid or expired' });
    }
    if (!validatePassword(password)) {
      return res.status(400).json({ message: PASSWORD_MESSAGE });
    }
    const user = await User.findOne({ resetTokenHash: hashToken(token), resetTokenExpires: { $gt: new Date() } });
    if (!user) {
      return res.status(400).json({ message: 'Reset link is invalid or expired' });
    }
    user.password = password;
    user.resetTokenHash = undefined;
    user.resetTokenExpires = undefined;
    await user.save();
    res.json({ message: 'Password updated. You can log in now.' });
  } catch (error) {
    next(error);
  }
};
