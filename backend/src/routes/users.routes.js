import { Router } from 'express';
import { z } from 'zod';
import User from '../models/User.js';
import Post from '../models/Post.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { createNotification } from '../utils/notifications.js';
import { serializePost } from '../utils/serializePost.js';

const router = Router();
const profileSchema = z.object({ body: z.object({
  name: z.string().trim().min(2).max(60).optional(),
  bio: z.string().trim().max(160).optional()
}).refine((data) => Object.keys(data).length > 0, 'Provide at least one field to update.') });

const userSummary = (user, viewerId) => ({
  id: user._id,
  name: user.name,
  username: user.username,
  bio: user.bio,
  avatar: user.avatar,
  followersCount: user.followers?.length || 0,
  followingCount: user.following?.length || 0,
  isFollowing: user.followers?.some((id) => String(id) === String(viewerId)) || false
});

router.get('/search', protect, asyncHandler(async (req, res) => {
  const q = String(req.query.q || '').trim();
  const safe = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const filter = q.length < 2
    ? { _id: { $ne: req.user._id } }
    : { _id: { $ne: req.user._id }, $or: [{ username: { $regex: safe, $options: 'i' } }, { name: { $regex: safe, $options: 'i' } }] };
  const users = await User.find(filter).select('name username bio avatar followers following').sort({ createdAt: -1 }).limit(12).lean();
  res.json({ users: users.map((user) => userSummary(user, req.user._id)) });
}));

router.patch('/me', protect, validate(profileSchema), asyncHandler(async (req, res) => {
  const updated = await User.findByIdAndUpdate(
    req.user._id, { $set: req.validated.body }, { new: true, runValidators: true }
  ).select('name username bio avatar followers following');
  res.json({ user: userSummary(updated, req.user._id) });
}));

router.get('/:username/posts', protect, asyncHandler(async (req, res) => {
  const user = await User.findOne({ username: req.params.username.toLowerCase() }).select('_id');
  if (!user) return res.status(404).json({ message: 'User not found.' });
  const posts = await Post.find({ author: user._id })
    .sort({ createdAt: -1, _id: -1 }).limit(30)
    .populate('author', 'name username avatar').lean();
  res.json({ posts: posts.map((post) => serializePost(post, req.user._id)) });
}));

router.get('/:username', protect, asyncHandler(async (req, res) => {
  const user = await User.findOne({ username: req.params.username.toLowerCase() })
    .select('name username bio avatar followers following createdAt');
  if (!user) return res.status(404).json({ message: 'User not found.' });
  res.json({ user: userSummary(user, req.user._id) });
}));

router.post('/:id/follow', protect, asyncHandler(async (req, res) => {
  if (String(req.params.id) === String(req.user._id)) return res.status(400).json({ message: 'You cannot follow yourself.' });
  const target = await User.findById(req.params.id);
  if (!target) return res.status(404).json({ message: 'User not found.' });
  const alreadyFollowing = target.followers.some((id) => String(id) === String(req.user._id));
  if (!alreadyFollowing) {
    await Promise.all([
      User.updateOne({ _id: target._id }, { $addToSet: { followers: req.user._id } }),
      User.updateOne({ _id: req.user._id }, { $addToSet: { following: target._id } })
    ]);
    await createNotification({ recipient: target._id, sender: req.user._id, type: 'follow' });
  }
  const updated = await User.findById(target._id).select('name username bio avatar followers following');
  res.json({ user: userSummary(updated, req.user._id) });
}));

router.delete('/:id/follow', protect, asyncHandler(async (req, res) => {
  const target = await User.findById(req.params.id);
  if (!target) return res.status(404).json({ message: 'User not found.' });
  await Promise.all([
    User.updateOne({ _id: target._id }, { $pull: { followers: req.user._id } }),
    User.updateOne({ _id: req.user._id }, { $pull: { following: target._id } })
  ]);
  const updated = await User.findById(target._id).select('name username bio avatar followers following');
  res.json({ user: userSummary(updated, req.user._id) });
}));

export default router;
