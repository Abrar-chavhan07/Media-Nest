import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, Sparkles } from 'lucide-react';
import api from '../api';
import CreatePost from '../components/CreatePost';
import PostCard from '../components/PostCard';
import { useAuth } from '../context/AuthContext';

export default function FeedPage() {
  const { user } = useAuth();
  const [posts, setPosts] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const sentinel = useRef(null);
  const loadingMore = useRef(false);

  const load = useCallback(async (reset = false) => {
    if (loadingMore.current || (!reset && !hasMore)) return;
    loadingMore.current = true;
    if (reset) setLoading(true);
    try {
      const { data } = await api.get('/posts/feed', { params: { limit: 10, ...(!reset && cursor ? { cursor } : {}) } });
      setPosts((current) => reset ? data.posts : [...current, ...data.posts]);
      setCursor(data.nextCursor);
      setHasMore(Boolean(data.nextCursor));
      setError('');
    } catch (err) { setError(err.message); }
    finally { setLoading(false); loadingMore.current = false; }
  }, [cursor, hasMore]);

  useEffect(() => { load(true); }, []); // first page only
  useEffect(() => {
    if (!sentinel.current || !hasMore) return undefined;
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting && !loadingMore.current) load(); }, { rootMargin: '500px' });
    observer.observe(sentinel.current);
    return () => observer.disconnect();
  }, [load, hasMore]);

  const addPost = (post) => setPosts((current) => [post, ...current]);
  const removePost = (id) => setPosts((current) => current.filter((post) => post._id !== id));

  return <div className="feed-layout"><section className="feed-main"><div className="page-heading"><div><span className="eyebrow accent-eyebrow">YOUR DAILY DOSE</span><h1>Your feed<span className="heading-period">.</span></h1><p className="muted">The latest moments from your corner of the nest.</p></div><span className="heading-icon"><Sparkles size={20}/></span></div>
    <CreatePost onCreated={addPost}/>
    <div className="feed-list">{posts.map((post) => <PostCard key={post._id} post={post} onDeleted={removePost}/>)}</div>
    {error && <div className="state-card"><p>{error}</p><button className="subtle-button" onClick={() => load(posts.length === 0)}>Try again</button></div>}
    {loading && <div className="loading-line"><span className="loader small-loader"/> Loading your feed…</div>}
    {!loading && posts.length === 0 && !error && <div className="state-card"><div className="empty-icon">✦</div><h3>Your feed is ready for a first post.</h3><p>Share something above, or explore people to follow and see what they are sharing.</p></div>}
    {!loading && posts.length > 0 && !hasMore && <p className="feed-end">You’re all caught up, {user.name.split(' ')[0]} <span>✦</span></p>}
    <div ref={sentinel} className="feed-sentinel"/>
  </section><aside className="feed-aside"><div className="welcome-card"><span className="welcome-icon">✦</span><span className="eyebrow">A NOTE FROM THE NEST</span><h3>Good things happen when we connect.</h3><p>Follow people you enjoy, leave a thoughtful comment, and make this space your own.</p></div><div className="tip-card"><b>Little reminder</b><p>Be kind. Give credit. Share what inspires you.</p><span>— The Media-Nest community</span></div></aside></div>;
}
