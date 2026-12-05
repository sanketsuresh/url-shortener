const crypto = require('crypto');
const express = require('express');
const rateLimit = require('express-rate-limit');
const qrcode = require('qrcode');
const mongoose = require('mongoose');
const Url = require('../models/Url');
const Click = require('../models/Click');
const authenticate = require('../middleware/auth');

const router = express.Router();
const reservedCodes = new Set([
  'api',
  'login',
  'signup',
  'register',
  'dashboard',
  'analytics',
  'expired',
  'not-found',
  'health',
]);
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

router.use(authenticate);

const shortenLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many URLs created. Please try again later.' },
});

function baseUrl() {
  return (process.env.BASE_URL || `http://localhost:${process.env.PORT || 5000}`).replace(/\/+$/, '');
}

function isExpired(url, now = new Date()) {
  return Boolean(url.expiresAt && url.expiresAt <= now);
}

function isValidCode(code) {
  return typeof code === 'string' && /^[a-zA-Z0-9_-]{3,30}$/.test(code);
}

function makeShortCode() {
  const bytes = crypto.randomBytes(6);
  let code = '';
  for (const byte of bytes) {
    code += alphabet[byte % alphabet.length];
  }
  return code;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function startOfUtcDay(date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

router.get('/summary', async (req, res) => {
  try {
    const now = new Date();
    const today = startOfUtcDay(now);
    const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);
    const [totalLinks, expiredLinks, totalClicks, topLink, userUrls] = await Promise.all([
      Url.countDocuments({ userId: req.user.id }),
      Url.countDocuments({ userId: req.user.id, expiresAt: { $ne: null, $lte: now } }),
      Url.aggregate([
        { $match: { userId: new mongoose.Types.ObjectId(req.user.id) } },
        { $group: { _id: null, total: { $sum: '$totalClicks' } } },
      ]),
      Url.findOne({ userId: req.user.id }).sort({ totalClicks: -1 }).lean(),
      Url.find({ userId: req.user.id }).select('_id').lean(),
    ]);

    const clicksToday = userUrls.length
      ? await Click.countDocuments({
          urlId: { $in: userUrls.map((url) => url._id) },
          clickedAt: { $gte: today, $lt: tomorrow },
        })
      : 0;
    const topLinkData = topLink
      ? {
          id: topLink._id,
          originalUrl: topLink.originalUrl,
          shortCode: topLink.shortCode,
          shortUrl: `${baseUrl()}/${topLink.shortCode}`,
          totalClicks: topLink.totalClicks,
          title: topLink.title,
        }
      : null;

    return res.json({
      totalLinks,
      activeLinks: totalLinks - expiredLinks,
      expiredLinks,
      totalClicks: totalClicks[0] ? totalClicks[0].total : 0,
      clicksToday,
      topLink: topLinkData,
    });
  } catch (error) {
    console.error('Unable to load URL summary:', error);
    return res.status(500).json({ message: 'Unable to load URL summary.' });
  }
});

router.get('/check/:code', async (req, res) => {
  const { code } = req.params;
  if (!isValidCode(code)) {
    return res.json({ available: false, message: 'Short codes must be 3-30 letters, numbers, hyphens, or underscores.' });
  }
  if (reservedCodes.has(code.toLowerCase())) {
    return res.json({ available: false, message: 'This short code is reserved.' });
  }

  try {
    const exists = await Url.exists({ shortCode: code });
    return res.json({
      available: !exists,
      ...(exists ? { message: 'This short code is already taken.' } : {}),
    });
  } catch (error) {
    console.error('Unable to check short code:', error);
    return res.status(500).json({ message: 'Unable to check short code.' });
  }
});

router.post('/shorten', shortenLimiter, async (req, res) => {
  const { originalUrl, customCode, expiresAt, title } = req.body || {};

  if (typeof originalUrl !== 'string' || !/^https?:\/\//i.test(originalUrl)) {
    return res.status(400).json({ message: 'originalUrl must start with http:// or https://.' });
  }
  if (customCode !== undefined && customCode !== '' && !isValidCode(customCode)) {
    return res.status(400).json({ message: 'Custom codes must be 3-30 letters, numbers, hyphens, or underscores.' });
  }
  if (typeof title !== 'undefined' && typeof title !== 'string') {
    return res.status(400).json({ message: 'title must be a string.' });
  }

  let expiryDate = null;
  if (expiresAt !== undefined && expiresAt !== null && expiresAt !== '') {
    if (typeof expiresAt !== 'string' || !/^\d{4}-\d{2}-\d{2}T/.test(expiresAt)) {
      return res.status(400).json({ message: 'expiresAt must be a valid ISO date in the future.' });
    }
    expiryDate = new Date(expiresAt);
    if (Number.isNaN(expiryDate.getTime()) || expiryDate <= new Date()) {
      return res.status(400).json({ message: 'expiresAt must be a valid ISO date in the future.' });
    }
  }

  const requestedCode = customCode || null;
  if (requestedCode && reservedCodes.has(requestedCode.toLowerCase())) {
    return res.status(400).json({ message: 'This short code is reserved.' });
  }

  try {
    let shortCode = requestedCode || makeShortCode();
    let url;
    for (let attempt = 0; attempt < (requestedCode ? 1 : 5); attempt += 1) {
      try {
        url = await Url.create({
          userId: req.user.id,
          originalUrl,
          shortCode,
          title: typeof title === 'string' ? title.trim() : '',
          isCustom: Boolean(requestedCode),
          expiresAt: expiryDate,
        });
        break;
      } catch (error) {
        if (error.code !== 11000) {
          throw error;
        }
        if (requestedCode) {
          return res.status(409).json({ message: 'This custom short URL is already taken.' });
        }
        shortCode = makeShortCode();
      }
    }

    if (!url) {
      throw new Error('Unable to allocate a unique short code.');
    }

    const shortUrl = `${baseUrl()}/${url.shortCode}`;
    const qrCode = await qrcode.toDataURL(shortUrl);
    return res.status(201).json({ ...url.toObject(), shortUrl, qrCode });
  } catch (error) {
    console.error('Unable to shorten URL:', error);
    return res.status(500).json({ message: 'Unable to shorten URL.' });
  }
});

router.get('/', async (req, res) => {
  try {
    const filter = { userId: req.user.id };
    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      const search = new RegExp(escapeRegex(req.query.search.trim()), 'i');
      filter.$or = [{ originalUrl: search }, { shortCode: search }, { title: search }];
    }

    const urls = await Url.find(filter).sort({ createdAt: -1 }).lean();
    const now = new Date();
    const results = await Promise.all(
      urls.map(async (url) => {
        const shortUrl = `${baseUrl()}/${url.shortCode}`;
        return {
          ...url,
          shortUrl,
          isExpired: isExpired(url, now),
          qrCode: await qrcode.toDataURL(shortUrl),
        };
      })
    );
    return res.json(results);
  } catch (error) {
    console.error('Unable to load URLs:', error);
    return res.status(500).json({ message: 'Unable to load URLs.' });
  }
});

router.delete('/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid URL id.' });
  }

  try {
    const url = await Url.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
    if (!url) {
      return res.status(404).json({ message: 'URL not found.' });
    }
    await Click.deleteMany({ urlId: url._id });
    return res.json({ message: 'URL deleted successfully.' });
  } catch (error) {
    console.error('Unable to delete URL:', error);
    return res.status(500).json({ message: 'Unable to delete URL.' });
  }
});

router.get('/:id/analytics', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid URL id.' });
  }

  try {
    const url = await Url.findOne({ _id: req.params.id, userId: req.user.id }).lean();
    if (!url) {
      return res.status(404).json({ message: 'URL not found.' });
    }

    const now = new Date();
    const today = startOfUtcDay(now);
    const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);
    const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);
    const fourteenDaysAgo = new Date(today.getTime() - 13 * 24 * 60 * 60 * 1000);
    const [deviceCounts, clicksToday, clicksYesterday, dailyRows, topBrowsers, topReferrers] =
      await Promise.all([
        Click.aggregate([
          { $match: { urlId: url._id } },
          { $group: { _id: '$deviceType', count: { $sum: 1 } } },
        ]),
        Click.countDocuments({ urlId: url._id, clickedAt: { $gte: today, $lt: tomorrow } }),
        Click.countDocuments({ urlId: url._id, clickedAt: { $gte: yesterday, $lt: today } }),
        Click.aggregate([
          { $match: { urlId: url._id, clickedAt: { $gte: fourteenDaysAgo, $lt: tomorrow } } },
          {
            $group: {
              _id: { $dateToString: { format: '%Y-%m-%d', date: '$clickedAt', timezone: 'UTC' } },
              clicks: { $sum: 1 },
            },
          },
        ]),
        Click.aggregate([
          { $match: { urlId: url._id, browser: { $nin: ['', null] } } },
          { $group: { _id: '$browser', clicks: { $sum: 1 } } },
          { $sort: { clicks: -1, _id: 1 } },
          { $limit: 5 },
        ]),
        Click.aggregate([
          { $match: { urlId: url._id, referrer: { $nin: ['', null] } } },
          { $group: { _id: '$referrer', clicks: { $sum: 1 } } },
          { $sort: { clicks: -1, _id: 1 } },
          { $limit: 5 },
        ]),
      ]);

    const dailyByDate = new Map(dailyRows.map((row) => [row._id, row.clicks]));
    const dailyClicks = Array.from({ length: 14 }, (_, index) => {
      const date = new Date(fourteenDaysAgo.getTime() + index * 24 * 60 * 60 * 1000);
      const dateString = date.toISOString().slice(0, 10);
      return { date: dateString, clicks: dailyByDate.get(dateString) || 0 };
    });
    const devices = Object.fromEntries(deviceCounts.map((entry) => [entry._id, entry.count]));

    return res.json({
      totalClicks: url.totalClicks,
      mobileClicks: (devices.mobile || 0) + (devices.tablet || 0),
      desktopClicks: devices.desktop || 0,
      tabletClicks: devices.tablet || 0,
      clicksToday,
      clicksYesterday,
      dailyClicks,
      topBrowsers: topBrowsers.map(({ _id, clicks }) => ({ browser: _id, clicks })),
      topReferrers: topReferrers.map(({ _id, clicks }) => ({ referrer: _id, clicks })),
    });
  } catch (error) {
    console.error('Unable to load URL analytics:', error);
    return res.status(500).json({ message: 'Unable to load URL analytics.' });
  }
});

module.exports = router;
