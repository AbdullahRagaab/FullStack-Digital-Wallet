import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';

import connectDB from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import walletRoutes from './routes/walletRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import errorHandler from './middleware/errorHandler.js';
import { migrateMoneyToCents } from './utils/migrateMoney.js';

dotenv.config();

const app = express();

app.set('trust proxy', 1);

// CORS CONFIG
const allowedOrigins = [
  'http://localhost:5173',
  process.env.CLIENTURL || 'https://abdullah-wallet.vercel.app'
];

const corsOptions = {
  origin: function (origin, callback) {
    if (!origin) return callback(null, true);
    if (allowedOrigins.indexOf(origin) !== -1) {
      callback(null, true);
    } else {
      callback(new Error('Origin not allowed by CORS'));
    }
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Accept', 'X-Requested-With'],
  exposedHeaders: ['Authorization'],
  credentials: true, 
  optionsSuccessStatus: 200,
};

app.options('*', cors(corsOptions));

// Apply CORS middleware
app.use(cors(corsOptions));


app.use(helmet());
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}
app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());

// Brute force protection on login and register, and a general limit on the API.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.AUTH_RATE_LIMIT || 30),
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many attempts. Try again in a few minutes.' },
});
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many requests. Slow down.' },
});

app.get('/health', (req, res) => {
  res.status(200).json({ ok: true });
});

// Routes
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/wallet', apiLimiter, walletRoutes);
app.use('/api/admin', apiLimiter, adminRoutes);

app.use((err, req, res, next) => {
  if (err && err.message && err.message.includes('Origin not allowed')) {
    return res.status(403).json({ error: 'CORS error: origin not allowed' });
  }
  next(err);
});

app.use(errorHandler);

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    console.log('Connecting to MongoDB...');
    await connectDB();
    console.log('MongoDB Connected!');
    const migrated = await migrateMoneyToCents();
    console.log(`Money migration: ${migrated.wallets} wallets, ${migrated.transactions} transactions converted to cents`);

    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });

  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  }
};

if (process.env.NODE_ENV !== 'test') {
  startServer();
}

export default app;
