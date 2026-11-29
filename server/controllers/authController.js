import User from '../models/User.js';
import Wallet from '../models/Wallet.js';
import generateJWT from '../utils/generateJWT.js';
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
    const token = generateJWT({ id: user._id, role: user.role });
    res.status(201).json({ token, user: publicUser(user) });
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
    const token = generateJWT({ id: user._id, role: user.role });
    res.json({ token, user: publicUser(user) });
  } catch (error) {
    next(error);
  }
};
