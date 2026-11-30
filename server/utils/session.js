export const COOKIE_NAME = 'wallet_session';
const MAX_AGE_MS = 12 * 60 * 60 * 1000;

const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
});

// The login token lives in an httpOnly cookie, so page scripts can never read it.
export const setSessionCookie = (res, token) => {
  res.cookie(COOKIE_NAME, token, { ...cookieOptions(), maxAge: MAX_AGE_MS });
};

export const clearSessionCookie = (res) => {
  res.clearCookie(COOKIE_NAME, cookieOptions());
};
