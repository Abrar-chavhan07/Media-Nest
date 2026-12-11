import { useEffect, useState } from 'react';
import { Bell, Heart, MessageCircle, UserPlus } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../api';
import Avatar from '../components/Avatar';
import { useSocket } from '../context/SocketContext';

const actionText = { follow: 'started following you', like: 'liked your post', comment: 'commented on your post', message: 'sent you a message' };
const ActionIcon = ({ type }) => type === 'follow' ? <UserPlus size={16}/> : type === 'like' ? <Heart size={16}/> : type === 'message' ? <MessageCircle size={16}/> : <MessageCircle size={16}/>;

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const { socket } = useSocket();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = async () => {
    try { const { data } = await api.get('/notifications'); setNotifications(data.notifications.map((item) => ({ ...item, isRead: true }))); if (data.unreadCount) await api.patch('/notifications/read-all'); }
    catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);
  useEffect(() => {
    if (!socket) return undefined;
    const receive = (notification) => setNotifications((current) => [notification, ...current]);
    socket.on('new_notification', receive);
    return () => socket.off('new_notification', receive);
  }, [socket]);
  return <div className="notifications-page"><div className="page-heading"><div><span className="eyebrow accent-eyebrow">STAY IN THE LOOP</span><h1>Notifications<span className="heading-period">.</span></h1><p className="muted">The little signs that your people are around.</p></div><span className="heading-icon"><Bell size={20}/></span></div>
    {error && <p className="form-error">{error}</p>}
    {loading ? <div className="loading-line"><span className="loader small-loader"/> Checking updates…</div> : <div className="notification-list">{notifications.map((item) => <div className={`notification-item ${!item.isRead ? 'unread' : ''}`} key={item._id}><Avatar user={item.sender}/><div className="notification-copy"><p><Link to={`/profile/${item.sender?.username}`}><b>{item.sender?.name || 'Someone'}</b></Link> {actionText[item.type] || 'interacted with you'}.</p><small>{new Date(item.createdAt).toLocaleString()}</small></div><span className="notification-type"><ActionIcon type={item.type}/></span></div>)}{!notifications.length && <div className="state-card"><h3>All quiet for now.</h3><p>When people interact with you, updates will show up here.</p></div>}</div>}
  </div>;
}
