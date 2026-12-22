import jwt from 'jsonwebtoken';
import { userStore } from '../repositories/store.js';

export function getJwtSecret() {
  return process.env.JWT_SECRET || 'builder-ai-fallback-secret-key';
}

export function signAuthToken(userId) {
  return jwt.sign({ id: String(userId) }, getJwtSecret(), { expiresIn: '7d' });
}

export function setAuthCookie(res, token) {
  const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
  res.cookie('token', token, {
    httpOnly: true,
    sameSite: isProd ? 'none' : 'lax',
    secure: isProd,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export async function protect(req, res, next) {
  try {
    let token = req.cookies?.token;

    if (!token && req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({ message: 'Not authorized — please sign in.' });
    }

    const decoded = jwt.verify(token, getJwtSecret());
    const user = await userStore.findById(decoded.id);
    if (!user) {
      return res.status(401).json({ message: 'User account not found.' });
    }

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired session.' });
  }
}

export async function optionalAuth(req, _res, next) {
  try {
    let token = req.cookies?.token;
    if (!token && req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }
    if (token) {
      const decoded = jwt.verify(token, getJwtSecret());
      const user = await userStore.findById(decoded.id);
      if (user) req.user = user;
    }
  } catch {
    // ignore invalid/expired token on optional endpoints
  }
  next();
}
