import 'dotenv/config';
import http from 'http';
import jwt from 'jsonwebtoken';
import { Server } from 'socket.io';
import app from './app.js';
import { connectDB } from './config/db.js';
import User from './models/User.js';
import Conversation from './models/Conversation.js';
import Message from './models/Message.js';
import { createNotification, setNotificationIO } from './utils/notifications.js';

const PORT = process.env.PORT || 5000;
const httpServer = http.createServer(app);
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173').split(',').map((origin) => origin.trim());

const io = new Server(httpServer, {
  cors: { origin: allowedOrigins, methods: ['GET', 'POST'], credentials: true }
});

setNotificationIO(io);

const onlineUsers = new Map(); // userId -> Set(socketId), supports multiple browser tabs/devices

io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('Authentication required'));
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.sub).select('_id name username avatar');
    if (!user) return next(new Error('User not found'));
    socket.user = user;
    next();
  } catch {
    next(new Error('Invalid or expired token'));
  }
});

io.on('connection', (socket) => {
  const userId = String(socket.user._id);
  socket.join(`user:${userId}`);

  const socketSet = onlineUsers.get(userId) || new Set();
  const wasOffline = socketSet.size === 0;
  socketSet.add(socket.id);
  onlineUsers.set(userId, socketSet);
  if (wasOffline) io.emit('presence_update', { userId, online: true });
  socket.emit('online_users', Array.from(onlineUsers.keys()));

  socket.on('join_conversation', async (conversationId, acknowledge = () => {}) => {
    try {
      const conversation = await Conversation.findOne({ _id: conversationId, participants: socket.user._id }).select('_id');
      if (!conversation) return acknowledge({ ok: false, message: 'Conversation not found.' });
      socket.join(`conversation:${conversationId}`);
      acknowledge({ ok: true });
    } catch {
      acknowledge({ ok: false, message: 'Could not join conversation.' });
    }
  });

  socket.on('typing', async ({ conversationId, isTyping } = {}) => {
    if (!conversationId) return;
    const allowed = await Conversation.exists({ _id: conversationId, participants: socket.user._id });
    if (allowed) socket.to(`conversation:${conversationId}`).emit('typing', {
      conversationId, userId, isTyping: Boolean(isTyping)
    });
  });

  socket.on('send_message', async ({ conversationId, text } = {}, acknowledge = () => {}) => {
    try {
      const content = String(text || '').trim();
      if (!conversationId || !content || content.length > 4000) {
        return acknowledge({ ok: false, message: 'A message between 1 and 4,000 characters is required.' });
      }
      const conversation = await Conversation.findOne({ _id: conversationId, participants: socket.user._id });
      if (!conversation) return acknowledge({ ok: false, message: 'Conversation not found.' });

      const message = await Message.create({
        conversation: conversation._id,
        sender: socket.user._id,
        text: content,
        readBy: [socket.user._id]
      });
      conversation.lastMessage = message._id;
      conversation.updatedAt = new Date();
      await conversation.save();
      await message.populate('sender', 'name username avatar');

      const messagePayload = message.toObject();
      io.to(`conversation:${conversationId}`).emit('new_message', messagePayload);
      for (const participantId of conversation.participants) {
        if (String(participantId) !== userId) {
          io.to(`user:${participantId}`).emit('conversation_updated', { conversationId });
          await createNotification({ recipient: participantId, sender: socket.user._id, type: 'message', message: content.slice(0, 80) });
        }
      }
      acknowledge({ ok: true, message: messagePayload });
    } catch (error) {
      console.error('Socket message error:', error);
      acknowledge({ ok: false, message: 'Message could not be sent.' });
    }
  });

  socket.on('disconnect', () => {
    const current = onlineUsers.get(userId);
    if (!current) return;
    current.delete(socket.id);
    if (current.size === 0) {
      onlineUsers.delete(userId);
      io.emit('presence_update', { userId, online: false });
    }
  });
});

async function start() {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 24) {
    throw new Error('JWT_SECRET must be set and contain at least 24 characters.');
  }
  await connectDB();
  httpServer.listen(PORT, () => console.log(`Media-Nest API running on http://localhost:${PORT}`));
}

start().catch((error) => {
  console.error('Failed to start Media-Nest:', error.message);
  process.exit(1);
});
