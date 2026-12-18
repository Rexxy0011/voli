import { userStore } from '../repositories/store.js';
import { setAuthCookie, signAuthToken } from '../middleware/auth.js';

export async function register(req, res) {
  try {
    const { name, email, password } = req.body || {};

    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ message: 'Name is required.' });
    }
    if (!email || typeof email !== 'string' || !email.includes('@')) {
      return res.status(400).json({ message: 'A valid email address is required.' });
    }
    if (!password || typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    }

    const existing = await userStore.findByEmail(email);
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const user = await userStore.create({ name, email, password });
    const token = signAuthToken(user._id);
    setAuthCookie(res, token);

    return res.status(201).json({ user, token });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }
    console.error('[Auth] Register error:', err);
    return res.status(500).json({ message: 'Failed to create account.' });
  }
}

export async function login(req, res) {
  try {
    const { email, password } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const userRecord = await userStore.findByEmail(email);
    if (!userRecord) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const isMatch = await userStore.verifyPassword(userRecord, password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const user = userStore.sanitize(userRecord);
    const token = signAuthToken(user._id);
    setAuthCookie(res, token);

    return res.json({ user, token });
  } catch (err) {
    console.error('[Auth] Login error:', err);
    return res.status(500).json({ message: 'Failed to sign in.' });
  }
}

export async function logout(_req, res) {
  res.clearCookie('token', { path: '/' });
  return res.json({ message: 'Signed out successfully.' });
}

export async function me(req, res) {
  return res.json({ user: req.user });
}
