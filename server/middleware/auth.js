import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { COOKIE_NAME } from '../utils/session.js';

// The token normally comes from the httpOnly session cookie. A Bearer header is
// still accepted for scripts and API clients.
const readToken = (req) => {
  if (req.cookies && typeof req.cookies[COOKIE_NAME] === 'string') return req.cookies[COOKIE_NAME];
  const authHeader = req.headers.authorization || '';
  return authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
};

export const authGuard = async (req, res, next) => {
  const token = readToken(req);

  if (!token) {
    return res.status(401).json({ message: 'Authentication required' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select('-password -resetTokenHash -resetTokenExpires');
    if (!user) {
      return res.status(401).json({ message: 'Invalid token' });
    }
    // A password change or reset signs out every older session.
    if (user.passwordChangedAt && decoded.iat < Math.floor(user.passwordChangedAt.getTime() / 1000)) {
      return res.status(401).json({ message: 'Session expired. Please log in again.' });
    }
    if (user.isBlocked) {
      return res.status(403).json({ message: 'Account blocked. Contact support.' });
    }
    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
};

export const adminGuard = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Admin access required' });
  }
  next();
};
