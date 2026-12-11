import { Router } from 'express';
import { z } from 'zod';
import mongoose from 'mongoose';
import Post from '../models/Post.js';
import Comment from '../models/Comment.js';
import User from '../models/User.js';
import { protect } from '../middleware/auth.js';
import { imageUpload } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { uploadImage, deleteImage } from '../config/cloudinary.js';
import { createNotification } from '../utils/notifications.js';
import { serializePost } from '../utils/serializePost.js';

const router = Router();
const commentSchema = z.object({ body: z.object({ content: z.string().trim().min(1).max(1000) }) });

router.get('/feed', protect, asyncHandler(async (req, res) => {
  const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 10, 1), 20);
  const followingIds = req.user.following || [];
  const authorFilter = followingIds.length ? { $in: [req.user._id, ...followingIds] } : { $exists: true };
  const query = { author: authorFilter };

  if (req.query.cursor) {
    try {
      const decoded = Buffer.from(String(req.query.cursor), 'base64').toString('utf8');
      const [dateString, id] = decoded.split('|');
      const date = new Date(dateString);
      if (!Number.isNaN(date.getTime()) && mongoose.isValidObjectId(id)) {
        query.$or = [{ createdAt: { $lt: date } }, { createdAt: date, _id: { $lt: new mongoose.Types.ObjectId(id) } }];
      }
    } catch { /* An invalid cursor is ignored; the first page is returned. */ }
  }

  // One aggregation handles author lookup and viewer-specific engagement fields.
  const docs = await Post.aggregate([
    { $match: query },
    { $sort: { createdAt: -1, _id: -1 } },
    { $limit: limit + 1 },
    { $lookup: { from: User.collection.name, localField: 'author', foreignField: '_id', as: 'authorDoc' } },
    { $unwind: '$authorDoc' },
    { $addFields: {
      likesCount: { $size: { $ifNull: ['$likes', []] } },
      viewerLiked: { $in: [req.user._id, { $ifNull: ['$likes', []] }] },
      viewerBookmarked: { $in: [req.user._id, { $ifNull: ['$bookmarks', []] }] }
    } },
    { $project: {
      caption: 1, media: 1, commentsCount: 1, createdAt: 1, updatedAt: 1,
      likesCount: 1, viewerLiked: 1, viewerBookmarked: 1,
      author: { _id: '$authorDoc._id', name: '$authorDoc.name', username: '$authorDoc.username', avatar: '$authorDoc.avatar' }
    } }
  ]);
  const hasMore = docs.length > limit;
  const page = hasMore ? docs.slice(0, limit) : docs;
  const last = page.at(-1);
  const nextCursor = hasMore && last
    ? Buffer.from(`${new Date(last.createdAt).toISOString()}|${last._id}`).toString('base64')
    : null;
  res.json({ posts: page, nextCursor });
}));

router.get('/bookmarks', protect, asyncHandler(async (req, res) => {
  const posts = await Post.find({ bookmarks: req.user._id }).sort({ createdAt: -1 })
    .populate('author', 'name username avatar').lean();
  res.json({ posts: posts.map((post) => serializePost(post, req.user._id)) });
}));

router.post('/', protect, imageUpload.single('image'), asyncHandler(async (req, res) => {
  const caption = String(req.body.caption || '').trim();
  if (caption.length > 2200) return res.status(400).json({ message: 'Caption must be 2,200 characters or fewer.' });
  if (!caption && !req.file) return res.status(400).json({ message: 'Write a caption or attach an image.' });

  let media = {};
  if (req.file) media = await uploadImage(req.file.buffer);
  const post = await Post.create({ author: req.user._id, caption, media });
  await post.populate('author', 'name username avatar');
  res.status(201).json({ post: serializePost(post, req.user._id) });
}));

router.get('/:id/comments', protect, asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid post id.' });
  const comments = await Comment.find({ post: req.params.id }).sort({ createdAt: 1 })
    .populate('author', 'name username avatar').lean();
  res.json({ comments });
}));

router.post('/:id/comments', protect, validate(commentSchema), asyncHandler(async (req, res) => {
  const post = await Post.findById(req.params.id);
  if (!post) return res.status(404).json({ message: 'Post not found.' });
  const comment = await Comment.create({ post: post._id, author: req.user._id, content: req.validated.body.content });
  post.commentsCount += 1;
  await post.save();
  await comment.populate('author', 'name username avatar');
  await createNotification({ recipient: post.author, sender: req.user._id, type: 'comment', post: post._id, message: 'commented on your post' });
  res.status(201).json({ comment, commentsCount: post.commentsCount });
}));

router.post('/:id/like', protect, asyncHandler(async (req, res) => {
  const post = await Post.findById(req.params.id);
  if (!post) return res.status(404).json({ message: 'Post not found.' });
  const liked = post.likes.some((id) => String(id) === String(req.user._id));
  if (liked) post.likes.pull(req.user._id);
  else post.likes.addToSet(req.user._id);
  await post.save();
  if (!liked) {
    await createNotification({ recipient: post.author, sender: req.user._id, type: 'like', post: post._id, message: 'liked your post' });
  }
  res.json({ liked: !liked, likesCount: post.likes.length });
}));

router.post('/:id/bookmark', protect, asyncHandler(async (req, res) => {
  const post = await Post.findById(req.params.id);
  if (!post) return res.status(404).json({ message: 'Post not found.' });
  const bookmarked = post.bookmarks.some((id) => String(id) === String(req.user._id));
  if (bookmarked) post.bookmarks.pull(req.user._id);
  else post.bookmarks.addToSet(req.user._id);
  await post.save();
  res.json({ bookmarked: !bookmarked });
}));

router.delete('/:id', protect, asyncHandler(async (req, res) => {
  const post = await Post.findById(req.params.id);
  if (!post) return res.status(404).json({ message: 'Post not found.' });
  if (String(post.author) !== String(req.user._id) && req.user.role !== 'admin') {
    return res.status(403).json({ message: 'You can only delete your own posts.' });
  }
  await Promise.all([
    Comment.deleteMany({ post: post._id }),
    deleteImage(post.media?.publicId)
  ]);
  await post.deleteOne();
  res.json({ message: 'Post deleted.' });
}));

export default router;
