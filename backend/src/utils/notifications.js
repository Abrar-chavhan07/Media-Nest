import Notification from '../models/Notification.js';

let notificationIO = null;

export function setNotificationIO(io) {
  notificationIO = io;
}

export async function createNotification({ recipient, sender, type, post = null, message = '' }) {
  if (String(recipient) === String(sender)) return null;
  const notification = await Notification.create({ recipient, sender, type, post, message });
  await notification.populate('sender', 'name username avatar');
  notificationIO?.to(`user:${recipient}`).emit('new_notification', notification);
  return notification;
}
