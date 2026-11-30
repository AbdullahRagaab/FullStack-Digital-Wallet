# Digital Wallet

A full-stack digital wallet demo: register, deposit, withdraw, send money to another user, and view history. Admins can list users and block or unblock them.

Live demo: https://abdullah-wallet.vercel.app
(The API runs on a free Render plan, so the first request after idle can take about 20 seconds.)

> Payments are simulated. No real money moves and there is no payment provider.

## Stack

- Client: React 18 (JavaScript), Vite, Tailwind CSS, Zustand, React Router, Axios
- Server: Node.js, Express 4, MongoDB with Mongoose, JWT, bcryptjs, Helmet, CORS, express-rate-limit

## Features

- Register and login with JWT (7 day token), passwords hashed with bcrypt
- Deposit, withdraw and transfer with validated amounts (max 2 decimals, max 10,000 per operation)
- Daily deposit cap of 10,000 per user
- Balance changes are atomic (`findOneAndUpdate` with `$inc` and a balance guard), so parallel requests cannot overspend. A failed transfer credit refunds the sender
- Transaction history with pagination, filters (type, date range), search (name, email, reference, amount), sorting, a 14 day in/out chart and CSV export. Sent transfers show -, received show +
- Role based access: `user` and `admin`. Admins can list users and transactions and block or unblock users (not themselves or other admins). Blocked users lose access immediately
- Rate limits: 30 auth requests per 15 minutes, 120 API requests per minute, 10kb body limit
- Phone numbers are encrypted at rest (AES)
- Light and dark mode

## Not included

No real 2FA, refresh tokens, password reset, email verification or real payment gateway.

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

Client (`client/.env`): `VITE_API_URL`, for example `http://localhost:5000/api`.

### Making an admin

There is no admin signup. Register a normal user, then set `role` to `admin` on that user in the database.

## API

| Method | Route | Notes |
| --- | --- | --- |
| POST | `/api/auth/register`, `/api/auth/login` | |
| GET | `/api/wallet`, `/api/wallet/history` | balance and last 50 transactions |
| GET | `/api/wallet/transactions` | paged history. Query: `page`, `limit` (max 50), `type`, `from`, `to`, `q`, `sort` |
| GET | `/api/wallet/transactions/export` | CSV with the same filters (max 5000 rows) |
| GET | `/api/wallet/stats?days=14` | money in and out per day |
| POST | `/api/wallet/deposit`, `/withdraw`, `/transfer` | `{ amount }`, transfer also `{ recipientEmail }` |
| GET | `/api/admin/users`, `/api/admin/transactions` | admin only |
| PATCH | `/api/admin/user/:id/block` | admin only, `{ isBlocked }` |
| GET | `/health` | health check |

## Deploy

- Client: Vercel, root directory `client`, env `VITE_API_URL`. `client/vercel.json` rewrites all routes to `index.html`.
- Server: Render (or any Node host), root directory `server`, start command `npm start`.

## License

MIT
