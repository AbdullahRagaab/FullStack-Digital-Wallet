# Digital Wallet

A full-stack digital wallet demo: register, deposit, withdraw, send money to another user, and view history. Admins can list users and block or unblock them.

Live demo: https://abdullah-wallet.vercel.app
(The API runs on a free Render plan, so the first request after idle can take about 20 seconds.)

> Payments are simulated. No real money moves and there is no payment provider.

## Stack

- Client: React 18 (JavaScript), Vite, Tailwind CSS, Zustand, React Router, Axios
- Server: Node.js, Express 4, MongoDB with Mongoose, JWT, bcryptjs, Helmet, CORS, express-rate-limit

## Features

- Register and login. The session is a JWT in an httpOnly, SameSite cookie (12 hours), so page scripts cannot read it. Passwords are hashed with bcrypt
- Forgot password (one-time link by email, valid 30 minutes, only a hash is stored), change password (signs out older sessions), edit profile (name, phone)
- Deposit, withdraw and transfer with validated amounts (max 2 decimals, max 10,000 per operation)
- Daily deposit cap of 10,000 per user
- Money is stored as whole cents (integers), so there is no floating point drift. The API shows dollars
- Deposit, withdraw and transfer run inside MongoDB transactions (balances plus the transaction record commit together or not at all), with a balance guard so parallel requests cannot overspend
- Transaction history with pagination, filters (type, date range), search (name, email, reference, amount), sorting, a 14 day in/out chart and CSV export. Sent transfers show -, received show +
- Role based access: `user` and `admin`. Admins can list users and transactions and block or unblock users (not themselves or other admins). Blocked users lose access immediately
- Rate limits: 30 auth requests per 15 minutes, 120 API requests per minute, 10kb body limit
- Phone numbers are encrypted at rest (AES)
- Light and dark mode

## Not included

No real 2FA, refresh tokens, email verification (changing the email address is not allowed) or real payment gateway. Password reset emails need SMTP settings (below); without them no email is sent.

## Tests

The server has 36 automated tests (Node's built-in test runner against an in-memory MongoDB): auth, deposits, withdrawals, transfers, race conditions, the daily deposit cap, admin rules, rate limiting, history filters, CSV and stats. The client has unit tests (Vitest). GitHub Actions runs both and builds the client on every push and pull request.

```bash
cd server && npm test
cd client && npm test
```

## Run locally

Requirements: Node 18+ and a MongoDB database (local or Atlas).

```bash
# server
cd server
cp .env.example .env     # fill in the values
npm install
npm run dev              # http://localhost:5000

# client (new terminal)
cd client
cp .env.example .env
npm install
npm run dev              # http://localhost:5173
```

### Environment variables

Server (`server/.env`):

| Name | Purpose |
| --- | --- |
| `MONGO_URI` | MongoDB connection string |
| `MONGO_DB` | Optional database name |
| `JWT_SECRET` | Secret used to sign tokens |
| `AES_SECRET` | Secret used to encrypt phone numbers |
| `CLIENTURL` | Allowed CORS origin(s), comma separated |
| `PORT` | Optional, default 5000 |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Optional. Needed to send password reset emails |

MongoDB must run as a replica set (MongoDB Atlas does) because of transactions. On start the server converts old dollar amounts to cents once (it only adds fields).

Client: in production the app calls `/api` on its own site and `client/vercel.json` forwards it to the backend, so the login cookie is first party. In development `vite` proxies `/api` to `http://localhost:5000` (override with `DEV_API_TARGET`).

### Making an admin

There is no admin signup. Register a normal user, then set `role` to `admin` on that user in the database.

## API

| Method | Route | Notes |
| --- | --- | --- |
| POST | `/api/auth/register`, `/api/auth/login`, `/api/auth/logout` | sets or clears the session cookie |
| GET | `/api/auth/me` | current user |
| PATCH | `/api/auth/profile` | `{ name, phone }` |
| POST | `/api/auth/change-password` | `{ currentPassword, newPassword }` |
| POST | `/api/auth/forgot-password`, `/api/auth/reset-password` | `{ email }`, `{ token, password }` |
| GET | `/api/wallet`, `/api/wallet/history` | balance and last 50 transactions |
| GET | `/api/wallet/transactions` | paged history. Query: `page`, `limit` (max 50), `type`, `from`, `to`, `q`, `sort` |
| GET | `/api/wallet/transactions/export` | CSV with the same filters (max 5000 rows) |
| GET | `/api/wallet/stats?days=14` | money in and out per day |
| POST | `/api/wallet/deposit`, `/withdraw`, `/transfer` | `{ amount }`, transfer also `{ recipientEmail }` |
| GET | `/api/admin/users`, `/api/admin/transactions` | admin only |
| PATCH | `/api/admin/user/:id/block` | admin only, `{ isBlocked }` |
| GET | `/health` | health check |

## Deploy

- Client: Vercel, root directory `client`. `client/vercel.json` forwards `/api/*` to the backend and rewrites other routes to `index.html`.
- Server: Render (or any Node host), root directory `server`, start command `npm start`.

## License

MIT
