import { useEffect, useState } from 'react';
import { Bookmark } from 'lucide-react';
import api from '../api';
import PostCard from '../components/PostCard';

export default function BookmarksPage() {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/posts/bookmarks');
      setPosts(data.posts);
      setError('');
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);
  return <div className="bookmarks-page">
    <div className="page-heading"><div><span className="eyebrow accent-eyebrow">KEEP WHAT YOU LOVE</span><h1>Saved posts<span className="heading-period">.</span></h1><p className="muted">Your little collection of moments worth coming back to.</p></div><span className="heading-icon"><Bookmark size={20}/></span></div>
    {error && <div className="state-card"><p>{error}</p><button className="subtle-button" onClick={load}>Try again</button></div>}
    {loading ? <div className="loading-line"><span className="loader small-loader"/> Loading saved posts…</div> : <div className="profile-posts">{posts.map((post) => <PostCard key={post._id} post={post} onDeleted={(id) => setPosts((current) => current.filter((item) => item._id !== id))}/>)}</div>}
    {!loading && !posts.length && !error && <div className="state-card"><div className="empty-icon"><Bookmark size={24}/></div><h3>No saved posts yet.</h3><p>Tap Save on a post to keep it here for later.</p></div>}
  </div>;
}
