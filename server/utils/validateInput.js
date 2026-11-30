import validator from 'validator';

export const isString = (value) => typeof value === 'string';

export const validateEmail = (email) => isString(email) && validator.isEmail(email.trim());

export const validatePassword = (password) =>
  isString(password) &&
  validator.isLength(password, { min: 8, max: 128 }) &&
  /[A-Z]/.test(password) &&
  /[a-z]/.test(password) &&
  /[0-9]/.test(password);

export const validatePhone = (phone) => isString(phone) && /^[0-9+\-\s()]{6,20}$/.test(phone.trim());

export const validateName = (name) => isString(name) && name.trim().length >= 2 && name.trim().length <= 80;

export const MAX_AMOUNT = 10000;

// A positive number with at most 2 decimals and below the per-request limit.
export const validateAmount = (amount) =>
  typeof amount === 'number' &&
  Number.isFinite(amount) &&
  amount > 0 &&
  amount <= MAX_AMOUNT &&
  Math.abs(amount * 100 - Math.round(amount * 100)) < 1e-6;

// Dollars to whole cents. Only call with an amount that passed validateAmount.
export const toCents = (amount) => Math.round(amount * 100);
