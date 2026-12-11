import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Camera, Compass, Heart, MessageCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function AuthPage({ mode = 'login' }) {
  const isRegister = mode === 'register';
  const { user, login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ name: '', username: '', email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (user) return <Navigate to="/" replace/>;

  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));
  const submit = async (event) => {
    event.preventDefault(); setBusy(true); setError('');
    try {
      if (isRegister) await register(form);
      else await login({ email: form.email, password: form.password });
      navigate(location.state?.from?.pathname || '/', { replace: true });
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };

  return <div className="auth-page"><section className="auth-visual"><div className="auth-brand"><span className="brand-mark">M</span> media<span className="brand-light">nest</span></div><div className="auth-copy"><span className="eyebrow">MAKE ROOM FOR MOMENTS</span><h1>A little more <em>connected.</em></h1><p>Find your people, share your world, and keep the good conversations going.</p><div className="feature-stack"><div><Camera size={19}/><span>Share photos and everyday stories</span></div><div><Heart size={19}/><span>Discover creators and communities</span></div><div><MessageCircle size={19}/><span>Chat in real time</span></div></div></div><div className="auth-orbit orbit-one"/><div className="auth-orbit orbit-two"/><div className="auth-visual-foot">A space that feels like yours. <Compass size={15}/></div></section>
    <section className="auth-form-side"><div className="auth-form-wrap"><span className="eyebrow accent-eyebrow">WELCOME TO THE NEST</span><h2>{isRegister ? 'Create your account' : 'Welcome back'}</h2><p className="muted">{isRegister ? 'Start sharing the moments that matter.' : 'Sign in and catch up with your people.'}</p>
      <form className="auth-form" onSubmit={submit}>
        {isRegister && <><label>Full name<input value={form.name} onChange={update('name')} placeholder="Your name" required minLength={2} maxLength={60}/></label><label>Username<input value={form.username} onChange={update('username')} placeholder="your.handle" required minLength={3} maxLength={24} pattern="[a-zA-Z0-9_.]+"/><small>Letters, numbers, dots, and underscores.</small></label></>}
        <label>Email address<input type="email" value={form.email} onChange={update('email')} placeholder="you@example.com" required autoComplete="email"/></label>
        <label>Password<input type="password" value={form.password} onChange={update('password')} placeholder="At least 8 characters" required minLength={isRegister ? 8 : 1} autoComplete={isRegister ? 'new-password' : 'current-password'}/></label>
        {error && <p className="form-error">{error}</p>}
        <button className="primary-button auth-submit" disabled={busy}>{busy ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'} <ArrowRight size={17}/></button>
      </form>
      <p className="auth-switch">{isRegister ? 'Already have an account?' : 'New around here?'} <Link to={isRegister ? '/login' : '/register'}>{isRegister ? 'Sign in' : 'Create an account'}</Link></p>
      <p className="legal-note">By continuing, you agree to use Media-Nest respectfully and keep your account details secure.</p>
    </div></section></div>;
}
