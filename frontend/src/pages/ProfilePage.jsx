import { useEffect, useState } from 'react';
import { CalendarDays, Edit3, MessageCircle, Users } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../api';
import Avatar from '../components/Avatar';
import PostCard from '../components/PostCard';
import { useAuth } from '../context/AuthContext';

export default function ProfilePage() {
  const { username } = useParams();
  const { user: currentUser, updateUser } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ name: '', bio: '' });
  const [error, setError] = useState('');
  const isOwn = currentUser.username === username;

  const load = async () => {
    setLoading(true); setError('');
    try {
      const [profileResponse, postsResponse] = await Promise.all([
        api.get(`/users/${username}`), api.get(`/users/${username}/posts`)
      ]);
      setProfile(profileResponse.data.user);
      setDraft({ name: profileResponse.data.user.name, bio: profileResponse.data.user.bio || '' });
      setPosts(postsResponse.data.posts);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [username]);

  const toggleFollow = async () => {
    try {
      const { data } = profile.isFollowing
        ? await api.delete(`/users/${profile.id}/follow`)
        : await api.post(`/users/${profile.id}/follow`);
      setProfile(data.user);
    } catch (err) { setError(err.message); }
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    try {
      const { data } = await api.patch('/users/me', draft);
      setProfile((current) => ({ ...current, ...data.user }));
      updateUser(data.user);
      setEditing(false);
    } catch (err) { setError(err.message); }
  };

  const startMessage = async () => {
    try {
      const { data } = await api.post('/messages/conversations', { userId: profile.id });
      navigate('/messages', { state: { conversationId: data.conversation._id } });
    } catch (err) { setError(err.message); }
  };

  if (loading) return <div className="screen-center"><span className="loader"/> Loading profile…</div>;
  if (error && !profile) return <div className="state-card"><p>{error}</p><button className="subtle-button" onClick={load}>Try again</button></div>;
  if (!profile) return null;

  return <div className="profile-page"><section className="profile-card"><div className="profile-cover"><div className="cover-orb cover-orb-a"/><div className="cover-orb cover-orb-b"/></div><div className="profile-details"><Avatar user={profile} size="xl" className="profile-avatar"/><div className="profile-primary"><div><h1>{profile.name}</h1><p className="muted">@{profile.username}</p></div><div className="profile-buttons">{isOwn ? <button className="outline-button" onClick={() => setEditing((value) => !value)}><Edit3 size={16}/> Edit profile</button> : <><button className={profile.isFollowing ? 'outline-button' : 'primary-button small-button'} onClick={toggleFollow}>{profile.isFollowing ? 'Following' : 'Follow'}</button><button className="outline-button" onClick={startMessage}><MessageCircle size={16}/> Message</button></>}</div></div>
      {editing ? <form className="edit-profile-form" onSubmit={saveProfile}><label>Name<input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} maxLength={60} required/></label><label>Bio<textarea value={draft.bio} onChange={(event) => setDraft({ ...draft, bio: event.target.value })} maxLength={160} rows={2}/></label><div><button className="primary-button small-button">Save changes</button><button type="button" className="subtle-button" onClick={() => setEditing(false)}>Cancel</button></div></form> : <p className="profile-bio">{profile.bio || (isOwn ? 'Add a short bio to let people know a little about you.' : 'No bio yet.')}</p>}
      <div className="profile-meta"><span><Users size={16}/><b>{profile.followersCount}</b> followers</span><span><b>{profile.followingCount}</b> following</span><span><CalendarDays size={16}/> On Media-Nest</span></div></div></section>
    {error && <p className="form-error">{error}</p>}
    <div className="section-title"><div><span className="eyebrow accent-eyebrow">THE HIGHLIGHTS</span><h2>Posts</h2></div><span className="muted">{posts.length} shared</span></div>
    <div className="profile-posts">{posts.map((post) => <PostCard key={post._id} post={post} onDeleted={(id) => setPosts((current) => current.filter((item) => item._id !== id))}/>)}</div>
    {!posts.length && <div className="state-card"><h3>No posts here yet.</h3><p>When {isOwn ? 'you share something' : `${profile.name.split(' ')[0]} shares something`}, it will appear here.</p></div>}
  </div>;
}
