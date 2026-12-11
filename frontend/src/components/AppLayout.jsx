import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Bell, Bookmark, Compass, Home, LogOut, MessageCircle, Search, UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import Avatar from './Avatar';
import api from '../api';

export default function AppLayout() {
  const { user, logout } = useAuth();
  const { socket } = useSocket();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [unread, setUnread] = useState(0);

  const search = async (value) => {
    setQuery(value);
    if (value.trim().length < 2) { setResults([]); return; }
    try {
      const { data } = await api.get('/users/search', { params: { q: value } });
      setResults(data.users);
      setSearchOpen(true);
    } catch { setResults([]); }
  };

  const loadNotifications = async () => {
    try {
      const { data } = await api.get('/notifications');
      setUnread(data.unreadCount);
    } catch { /* Navigation should not depend on notification polling. */ }
  };
  useEffect(() => { loadNotifications(); }, []);
  useEffect(() => {
    if (!socket) return undefined;
    const handleNotification = () => setUnread((count) => count + 1);
    socket.on('new_notification', handleNotification);
    return () => socket.off('new_notification', handleNotification);
  }, [socket]);

  const doLogout = () => { logout(); navigate('/login'); };

  return <div className="app-shell">
    <header className="topbar">
      <NavLink to="/" className="brand"><span className="brand-mark">M</span><span>media<span className="brand-light">nest</span></span></NavLink>
      <div className="top-search">
        <Search size={17} />
        <input value={query} onChange={(event) => search(event.target.value)} onFocus={() => results.length && setSearchOpen(true)} placeholder="Search people…" aria-label="Search people" />
        {searchOpen && <div className="search-results">
          {results.length ? results.map((person) => <button className="search-result" key={person.id} onClick={() => { navigate(`/profile/${person.username}`); setSearchOpen(false); setQuery(''); }}><Avatar user={person} size="sm" /><span><b>{person.name}</b><small>@{person.username}</small></span></button>) : <p className="muted small-pad">No people found.</p>}
          <button className="search-close" onClick={() => setSearchOpen(false)}>Close</button>
        </div>}
      </div>
      <div className="top-actions">
        <NavLink title="Notifications" to="/notifications" className="icon-link"><Bell size={20}/>{unread > 0 && <span className="notification-dot"/>}</NavLink>
        <button className="icon-link logout-button" title="Sign out" onClick={doLogout}><LogOut size={19}/></button>
        <button className="user-chip" onClick={() => navigate(`/profile/${user.username}`)}><Avatar user={user} size="sm"/><span>@{user.username}</span></button>
      </div>
    </header>
    <div className="main-frame">
      <aside className="sidebar">
        <nav>
          <NavLink to="/" end><Home size={19}/> Feed</NavLink>
          <NavLink to="/explore"><Compass size={19}/> Explore</NavLink>
          <NavLink to="/messages"><MessageCircle size={19}/> Messages</NavLink>
          <NavLink to="/bookmarks"><Bookmark size={19}/> Saved</NavLink>
          <NavLink to="/notifications"><Bell size={19}/> Notifications{unread > 0 && <span className="nav-count">{unread}</span>}</NavLink>
          <NavLink to={`/profile/${user.username}`}><UserRound size={19}/> Profile</NavLink>
        </nav>
        <div className="sidebar-note"><span className="sparkle">✦</span><b>Your corner of the internet.</b><p>Share a moment, find your people, and stay connected.</p></div>
        <div className="sidebar-footer">© {new Date().getFullYear()} Media-Nest</div>
      </aside>
      <main className="page-content"><Outlet /></main>
    </div>
  </div>;
}
