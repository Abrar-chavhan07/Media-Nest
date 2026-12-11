import { useEffect, useState } from 'react';
import { Bookmark, Heart, MessageCircle, MoreHorizontal, Send } from 'lucide-react';
import { Link } from 'react-router-dom';
import Avatar from './Avatar';
import api from '../api';
import { useAuth } from '../context/AuthContext';

const timeAgo = (date) => {
  const seconds = Math.max(1, Math.floor((Date.now() - new Date(date).getTime()) / 1000));
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return new Date(date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

export default function PostCard({ post: initialPost, onDeleted }) {
  const { user } = useAuth();
  const [post, setPost] = useState(initialPost);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState('');
  const [busyComment, setBusyComment] = useState(false);
  const [error, setError] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => setPost(initialPost), [initialPost]);

  const toggleLike = async () => {
    const before = post;
    setPost((current) => ({ ...current, viewerLiked: !current.viewerLiked, likesCount: current.likesCount + (current.viewerLiked ? -1 : 1) }));
    try { await api.post(`/posts/${post._id}/like`); }
    catch (err) { setPost(before); setError(err.message); }
  };

  const toggleBookmark = async () => {
    const before = post;
    setPost((current) => ({ ...current, viewerBookmarked: !current.viewerBookmarked }));
    try { await api.post(`/posts/${post._id}/bookmark`); }
    catch (err) { setPost(before); setError(err.message); }
  };

  const loadComments = async () => {
    try {
      const { data } = await api.get(`/posts/${post._id}/comments`);
      setComments(data.comments);
    } catch (err) { setError(err.message); }
  };

  const submitComment = async (event) => {
    event.preventDefault();
    if (!commentText.trim()) return;
    setBusyComment(true);
    try {
      const { data } = await api.post(`/posts/${post._id}/comments`, { content: commentText });
      setComments((current) => [...current, data.comment]);
      setPost((current) => ({ ...current, commentsCount: data.commentsCount }));
      setCommentText('');
    } catch (err) { setError(err.message); }
    finally { setBusyComment(false); }
  };

  const deletePost = async () => {
    if (!window.confirm('Delete this post? This cannot be undone.')) return;
    try { await api.delete(`/posts/${post._id}`); onDeleted?.(post._id); }
    catch (err) { setError(err.message); }
  };

  const openComments = async () => {
    const next = !commentsOpen;
    setCommentsOpen(next);
    if (next) await loadComments();
  };

  return <article className="post-card">
    <div className="post-header"><Link to={`/profile/${post.author?.username}`} className="post-author"><Avatar user={post.author}/><span><b>{post.author?.name || 'Member'}</b><small>@{post.author?.username} · {timeAgo(post.createdAt)}</small></span></Link>
      <div className="post-menu-wrap"><button className="icon-button" onClick={() => setMenuOpen((open) => !open)} aria-label="Post options"><MoreHorizontal size={20}/></button>{menuOpen && (post.author?._id === user.id || post.author?.id === user.id || post.author?._id === user._id || user.role === 'admin') && <div className="post-menu"><button onClick={deletePost}>Delete post</button></div>}</div>
    </div>
    {post.caption && <p className="post-caption">{post.caption}</p>}
    {post.media?.url && <img className="post-image" src={post.media.url} alt="Post attachment" loading="lazy"/>}
    <div className="post-stats"><span>{post.likesCount || 0} likes</span><span>{post.commentsCount || 0} comments</span></div>
    <div className="post-actions"><button className={post.viewerLiked ? 'liked' : ''} onClick={toggleLike}><Heart size={19} fill={post.viewerLiked ? 'currentColor' : 'none'}/> Like</button><button onClick={openComments}><MessageCircle size={19}/> Comment</button><button className={post.viewerBookmarked ? 'saved' : ''} onClick={toggleBookmark}><Bookmark size={18} fill={post.viewerBookmarked ? 'currentColor' : 'none'}/> Save</button></div>
    {error && <p className="form-error compact-error">{error}</p>}
    {commentsOpen && <div className="comments-panel"><div className="comment-list">{comments.map((comment) => <div className="comment" key={comment._id}><Avatar user={comment.author} size="xs"/><div><b>{comment.author?.name}</b><p>{comment.content}</p><small>{timeAgo(comment.createdAt)}</small></div></div>)}{!comments.length && <p className="muted empty-comments">No comments yet. Start the conversation.</p>}</div><form className="comment-form" onSubmit={submitComment}><input value={commentText} onChange={(event) => setCommentText(event.target.value)} placeholder="Write a comment…" maxLength={1000}/><button disabled={busyComment || !commentText.trim()} aria-label="Send comment"><Send size={17}/></button></form></div>}
  </article>;
}
