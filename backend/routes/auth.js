const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const express = require('express');
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const User = require('../models/User');
const authenticate = require('../middleware/auth');

const router = express.Router();
const googleClient = new OAuth2Client();

function createToken(userId) {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not configured.');
  }

  return jwt.sign({ id: userId }, process.env.JWT_SECRET, { expiresIn: '7d' });
}

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email };
}

router.post('/register', async (req, res) => {
  const body = req.body || {};
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8) {
    return res.status(400).json({
      message: 'Name, a valid email, and a password of at least 8 characters are required.',
    });
  }
  if (!process.env.JWT_SECRET) {
    console.error('JWT_SECRET is not configured.');
    return res.status(500).json({ message: 'Server authentication is not configured.' });
  }

  try {
    const user = await User.create({ name, email, password });
    return res.status(201).json({ token: createToken(user.id), user: publicUser(user) });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }
    if (error.message === 'JWT_SECRET is not configured.') {
      console.error(error.message);
      return res.status(500).json({ message: 'Server authentication is not configured.' });
    }
    console.error('Registration failed:', error);
    return res.status(500).json({ message: 'Unable to register at this time.' });
  }
});

router.post('/login', async (req, res) => {
  const body = req.body || {};
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required.' });
  }

  try {
    const user = await User.findOne({ email }).select('+password');
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    return res.json({ token: createToken(user.id), user: publicUser(user) });
  } catch (error) {
    if (error.message === 'JWT_SECRET is not configured.') {
      console.error(error.message);
      return res.status(500).json({ message: 'Server authentication is not configured.' });
    }
    console.error('Login failed:', error);
    return res.status(500).json({ message: 'Unable to log in at this time.' });
  }
});

router.post('/google', async (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const credential = typeof req.body?.credential === 'string' ? req.body.credential : '';

  if (!clientId) {
    return res.status(503).json({ message: 'Google sign-in is not configured on the server.' });
  }
  if (!credential) {
    return res.status(400).json({ message: 'A Google credential is required.' });
  }

  let googleUser;
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: clientId,
    });
    const payload = ticket.getPayload();
    if (!payload?.email || payload.email_verified !== true || !payload.name) {
      return res.status(401).json({ message: 'Google did not provide a verified email and name.' });
    }

    googleUser = {
      email: payload.email.trim().toLowerCase(),
      name: payload.name.trim(),
    };
  } catch (error) {
    console.warn('Google credential verification failed.');
    return res.status(401).json({ message: 'Google sign-in could not verify your account.' });
  }

  try {
    let user = await User.findOne({ email: googleUser.email });
    if (!user) {
      try {
        user = await User.create({
          ...googleUser,
          password: crypto.randomBytes(32).toString('hex'),
        });
      } catch (error) {
        if (error.code !== 11000) {
          throw error;
        }
        user = await User.findOne({ email: googleUser.email });
      }
    }

    if (!user) {
      throw new Error('Unable to load Google account.');
    }

    return res.json({ token: createToken(user.id), user: publicUser(user) });
  } catch (error) {
    if (error.message === 'JWT_SECRET is not configured.') {
      console.error(error.message);
      return res.status(500).json({ message: 'Server authentication is not configured.' });
    }
    console.error('Unable to create or load Google user:', error);
    return res.status(500).json({ message: 'Unable to sign in with Google at this time.' });
  }
});

router.get('/me', authenticate, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(401).json({ message: 'User account no longer exists.' });
    }
    return res.json({ user: publicUser(user) });
  } catch (error) {
    console.error('Unable to load current user:', error);
    return res.status(500).json({ message: 'Unable to load current user.' });
  }
});

module.exports = router;
