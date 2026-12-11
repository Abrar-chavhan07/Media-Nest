import { useEffect, useState } from 'react';
import { Search, UserPlus } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../api';
import Avatar from '../components/Avatar';

export default function ExplorePage() {
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = async (value = '') => {
    setLoading(true);
    try { const { data } = await api.get('/users/search', { params: { q: value || 'a' } }); setUsers(data.users); setError(''); }
    catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(''); }, []);
  const search = (event) => { event.preventDefault(); load(query); };
  const follow = async (person) => {
    try { await api.post(`/users/${person.id}/follow`); setUsers((current) => current.filter((item) => item.id !== person.id)); }
    catch (err) { setError(err.message); }
  };
  return <div className="explore-page"><div className="page-heading"><div><span className="eyebrow accent-eyebrow">FIND YOUR PEOPLE</span><h1>Explore<span className="heading-period">.</span></h1><p className="muted">A few new faces can make your feed feel like home.</p></div></div>
    <form className="explore-search" onSubmit={search}><Search size={18}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by name or username…"/><button className="primary-button small-button">Search</button></form>
    {error && <p className="form-error">{error}</p>}
    {loading ? <div className="loading-line"><span className="loader small-loader"/> Finding people…</div> : <div className="people-grid">{users.map((person) => <article className="person-card" key={person.id}><Avatar user={person} size="lg"/><h3>{person.name}</h3><p className="muted">@{person.username}</p><p className="person-bio">{person.bio || 'Finding their place in the nest.'}</p><div className="person-meta">{person.followersCount} followers</div><div className="person-actions"><Link className="outline-button" to={`/profile/${person.username}`}>View profile</Link><button className="primary-button small-button" onClick={() => follow(person)}><UserPlus size={15}/> Follow</button></div></article>)}</div>}
    {!loading && !users.length && <div className="state-card"><h3>No matches found.</h3><p>Try another name or username.</p></div>}
  </div>;
}
