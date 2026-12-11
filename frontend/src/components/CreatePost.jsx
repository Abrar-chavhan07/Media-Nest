import { ImagePlus, Send, X } from 'lucide-react';
import { useRef, useState } from 'react';
import Avatar from './Avatar';
import { useAuth } from '../context/AuthContext';
import api from '../api';

export default function CreatePost({ onCreated }) {
  const { user } = useAuth();
  const [caption, setCaption] = useState('');
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef(null);

  const chooseFile = (event) => {
    const next = event.target.files?.[0];
    if (!next) return;
    if (!next.type.startsWith('image/')) { setError('Choose an image file.'); return; }
    if (next.size > 8 * 1024 * 1024) { setError('Image must be 8 MB or smaller.'); return; }
    setFile(next);
    setPreview(URL.createObjectURL(next));
    setError('');
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!caption.trim() && !file) return;
    setBusy(true); setError('');
    const body = new FormData();
    body.append('caption', caption);
    if (file) body.append('image', file);
    try {
      const { data } = await api.post('/posts', body, { headers: { 'Content-Type': 'multipart/form-data' } });
      setCaption(''); setFile(null); setPreview('');
      if (fileRef.current) fileRef.current.value = '';
      onCreated?.(data.post);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };

  return <form className="create-card" onSubmit={submit}>
    <div className="create-top"><Avatar user={user}/><textarea value={caption} onChange={(event) => setCaption(event.target.value)} placeholder={`What's happening, ${user.name.split(' ')[0]}?`} maxLength={2200} rows={2}/></div>
    {preview && <div className="preview-wrap"><img src={preview} alt="Selected upload preview"/><button type="button" className="preview-remove" onClick={() => { setFile(null); setPreview(''); if (fileRef.current) fileRef.current.value = ''; }}><X size={16}/></button></div>}
    {error && <p className="form-error inline-error">{error}</p>}
    <div className="create-actions"><div><input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={chooseFile}/><button type="button" className="subtle-button" onClick={() => fileRef.current?.click()}><ImagePlus size={17}/> Add photo</button><span className="char-count">{caption.length}/2200</span></div><button className="primary-button small-button" disabled={busy || (!caption.trim() && !file)}>{busy ? 'Sharing…' : 'Share'} <Send size={15}/></button></div>
  </form>;
}
