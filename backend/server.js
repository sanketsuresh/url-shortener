const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();
const rateLimit = require('express-rate-limit');
const { UAParser } = require('ua-parser-js');
const Url = require('./models/Url');
const Click = require('./models/Click');

const app = express();

const allowedOrigins = new Set([
  'http://localhost:3000',
  'http://localhost:5173',
  ...(process.env.FRONTEND_URL || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
]);

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Origin is not allowed by CORS.'));
  },
  credentials: true,
}));
app.use(express.json());

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many authentication attempts. Please try again later.' },
});

app.get('/api/health', async (req, res) => {
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    return res.json({ status: 'ok', db: 'disconnected' });
  }

  try {
    await mongoose.connection.db.admin().ping();
    return res.json({ status: 'ok', db: 'connected' });
  } catch (error) {
    console.error('MongoDB health check failed:', error);
    return res.status(503).json({ status: 'error', db: 'disconnected' });
  }
});

app.use('/api/auth', authLimiter, require('./routes/auth'));
app.use('/api/urls', require('./routes/urls'));

app.get('/:shortCode', async (req, res) => {
  try {
    const url = await Url.findOne({ shortCode: req.params.shortCode });
    if (!url) {
      if (process.env.FRONTEND_URL) {
        return res.redirect(302, `${process.env.FRONTEND_URL.split(',')[0].trim().replace(/\/+$/, '')}/not-found`);
      }
      return res.status(404).type('html').send('<!doctype html><html><body><h1>Short link not found.</h1></body></html>');
    }

    if (url.expiresAt && new Date() > new Date(url.expiresAt)) {
      if (process.env.FRONTEND_URL) {
        return res.redirect(302, `${process.env.FRONTEND_URL.split(',')[0].trim().replace(/\/+$/, '')}/expired`);
      }
      return res.status(410).type('html').send('<!doctype html><html><body><h1>This short link has expired.</h1></body></html>');
    }

    const userAgent = req.get('user-agent') || '';
    const parsedAgent = new UAParser(userAgent).getResult();
    const rawDeviceType = parsedAgent.device.type;
    const deviceType = rawDeviceType === 'mobile' || rawDeviceType === 'tablet' ? rawDeviceType : 'desktop';
    await Promise.all([
      Url.updateOne({ _id: url._id }, { $inc: { totalClicks: 1 } }),
      Click.create({
        urlId: url._id,
        deviceType,
        browser: parsedAgent.browser.name || '',
        os: parsedAgent.os.name || '',
        referrer: req.get('referer') || '',
      }),
    ]);

    return res.redirect(302, url.originalUrl);
  } catch (error) {
    console.error('Unable to redirect short URL:', error);
    return res.status(500).type('html').send('<!doctype html><html><body><h1>Unable to redirect this link.</h1></body></html>');
  }
});

async function connectDB() {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/urlshortener', {
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    });
    console.log('MongoDB connected successfully');
  } catch (error) {
    console.error('MongoDB connection error:', error);
  }
}

connectDB();

const PORT = process.env.PORT || 5000;

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/api/health`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
});
