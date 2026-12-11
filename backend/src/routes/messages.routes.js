import { Router } from 'express';
import mongoose from 'mongoose';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import User from '../models/User.js';
import { protect } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.get('/conversations', protect, asyncHandler(async (req, res) => {
  const conversations = await Conversation.find({ participants: req.user._id })
    .sort({ updatedAt: -1 })
    .populate('participants', 'name username avatar')
    .populate({ path: 'lastMessage', select: 'text sender createdAt' });
  res.json({ conversations });
}));

router.post('/conversations', protect, asyncHandler(async (req, res) => {
  const { userId } = req.body;
  if (!mongoose.isValidObjectId(userId) || String(userId) === String(req.user._id)) {
    return res.status(400).json({ message: 'Choose a valid user to message.' });
  }
  const other = await User.findById(userId).select('_id');
  if (!other) return res.status(404).json({ message: 'User not found.' });

  let conversation = await Conversation.findOne({
    participants: { $all: [req.user._id, other._id], $size: 2 }
  });
  if (!conversation) {
    conversation = await Conversation.create({ participants: [req.user._id, other._id] });
  }
  await conversation.populate('participants', 'name username avatar');
  await conversation.populate({ path: 'lastMessage', select: 'text sender createdAt' });
  res.status(200).json({ conversation });
}));

router.get('/conversations/:id', protect, asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid conversation id.' });
  const conversation = await Conversation.findOne({ _id: req.params.id, participants: req.user._id });
  if (!conversation) return res.status(404).json({ message: 'Conversation not found.' });

  const messages = await Message.find({ conversation: conversation._id })
    .sort({ createdAt: 1 }).limit(100)
    .populate('sender', 'name username avatar');
  await Message.updateMany({ conversation: conversation._id, sender: { $ne: req.user._id }, readBy: { $ne: req.user._id } }, { $addToSet: { readBy: req.user._id } });
  res.json({ messages });
}));

export default router;
