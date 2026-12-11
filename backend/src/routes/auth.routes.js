import { Router } from 'express';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import User from '../models/User.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { createToken } from '../utils/token.js';

const router = Router();
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false, message: { message: 'Too many authentication attempts. Please try again later.' } });

const registerSchema = z.object({ body: z.object({
  name: z.string().trim().min(2).max(60),
  username: z.string().trim().toLowerCase().min(3).max(24).regex(/^[a-z0-9_.]+$/),
  email: z.string().trim().email().max(120),
  password: z.string().min(8).max(72)
}) });
const loginSchema = z.object({ body: z.object({
  email: z.string().trim().email(),
  password: z.string().min(1)
}) });

const publicUser = (user) => ({
  id: user._id,
  name: user.name,
  username: user.username,
  email: user.email,
  bio: user.bio,
  avatar: user.avatar,
  role: user.role,
  followersCount: user.followers?.length || 0,
  followingCount: user.following?.length || 0
});

router.post('/register', authLimiter, validate(registerSchema), asyncHandler(async (req, res) => {
  const { name, username, email, password } = req.validated.body;
  const existing = await User.findOne({ $or: [{ email: email.toLowerCase() }, { username: username.toLowerCase() }] });
  if (existing) return res.status(409).json({ message: 'That email or username is already registered.' });

  const user = await User.create({ name, username, email, password });
  const token = createToken(user._id);
  res.status(201).json({ token, user: publicUser(user) });
}));

router.post('/login', authLimiter, validate(loginSchema), asyncHandler(async (req, res) => {
  const { email, password } = req.validated.body;
  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
  if (!user || !(await user.comparePassword(password))) {
    return res.status(401).json({ message: 'Invalid email or password.' });
  }
  res.json({ token: createToken(user._id), user: publicUser(user) });
}));

router.get('/me', protect, asyncHandler(async (req, res) => {
  res.json({ user: publicUser(req.user) });
}));

export default router;
