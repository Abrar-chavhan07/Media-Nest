import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, MessageCircle, Plus, Search, Send } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import api from '../api';
import Avatar from '../components/Avatar';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';

const clock = (value) => new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

export default function MessagesPage() {
  const { user } = useAuth();
  const { socket, onlineUsers } = useSocket();
  const location = useLocation();
  const navigate = useNavigate();
  const [conversations, setConversations] = useState([]);
  const [selected, setSelected] = useState(location.state?.conversationId || null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState([]);
  const [typingUser, setTypingUser] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef(null);
  const selectedConversation = useMemo(() => conversations.find((item) => item._id === selected), [conversations, selected]);
  const otherPerson = selectedConversation?.participants?.find((person) => person._id !== user.id && person._id !== user._id);

  const loadConversations = async () => {
    try {
      const { data } = await api.get('/messages/conversations');
      setConversations(data.conversations);
      if (!selected && data.conversations.length) setSelected(data.conversations[0]._id);
    } catch (err) { setError(err.message); }
  };

  useEffect(() => { loadConversations(); }, []);
  useEffect(() => { if (location.state?.conversationId) setSelected(location.state.conversationId); }, [location.state?.conversationId]);

  useEffect(() => {
    if (!selected) { setMessages([]); return; }
    let active = true;
    setLoadingMessages(true);
    api.get(`/messages/conversations/${selected}`)
      .then(({ data }) => { if (active) setMessages(data.messages); })
      .catch((err) => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoadingMessages(false); });
    socket?.emit('join_conversation', selected, (result) => { if (!result?.ok) setError(result?.message || 'Unable to join chat.'); });
    return () => { active = false; };
  }, [selected, socket]);

  useEffect(() => {
    if (!socket) return undefined;
    const receive = (message) => {
      if (String(message.conversation) === String(selected)) {
        setMessages((current) => current.some((item) => item._id === message._id) ? current : [...current, message]);
      }
      loadConversations();
    };
    const typing = (payload) => {
      if (String(payload.conversationId) === String(selected) && payload.userId !== user.id) setTypingUser(payload.isTyping);
    };
    const update = () => loadConversations();
    socket.on('new_message', receive);
    socket.on('typing', typing);
    socket.on('conversation_updated', update);
    return () => {
      socket.off('new_message', receive);
      socket.off('typing', typing);
      socket.off('conversation_updated', update);
    };
  }, [socket, selected, user.id]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, typingUser]);
  useEffect(() => {
    if (!socket || !selected) return undefined;
    if (!text.trim()) {
      socket.emit('typing', { conversationId: selected, isTyping: false });
      return undefined;
    }
    const timeout = window.setTimeout(() => {
      socket.emit('typing', { conversationId: selected, isTyping: false });
    }, 1100);
    return () => window.clearTimeout(timeout);
  }, [text, selected, socket]);

  const searchUsers = async (value) => {
    setQuery(value);
    if (value.trim().length < 2) { setUsers([]); return; }
    try { const { data } = await api.get('/users/search', { params: { q: value } }); setUsers(data.users); }
    catch (err) { setError(err.message); }
  };

  const startConversation = async (person) => {
    try {
      const { data } = await api.post('/messages/conversations', { userId: person.id });
      await loadConversations();
      setSelected(data.conversation._id);
      setUsers([]); setQuery('');
      navigate('/messages', { replace: true, state: { conversationId: data.conversation._id } });
    } catch (err) { setError(err.message); }
  };

  const sendMessage = (event) => {
    event.preventDefault();
    const value = text.trim();
    if (!value || !selected || !socket) return;
    setText('');
    socket.emit('send_message', { conversationId: selected, text: value }, (result) => {
      if (!result?.ok) { setText(value); setError(result?.message || 'Message could not be sent.'); }
      else loadConversations();
    });
    socket.emit('typing', { conversationId: selected, isTyping: false });
  };

  const handleTyping = (value) => {
    setText(value);
    if (selected) socket?.emit('typing', { conversationId: selected, isTyping: Boolean(value.trim()) });
  };

  return <div className="messages-page"><div className="page-heading messages-heading"><div><span className="eyebrow accent-eyebrow">SAY HELLO</span><h1>Messages<span className="heading-period">.</span></h1><p className="muted">Good conversations start somewhere.</p></div></div>
    <div className="chat-window"><aside className={`chat-sidebar ${selected ? 'chat-sidebar-hidden-mobile' : ''}`}><div className="chat-sidebar-head"><h3>Inbox</h3><span className="chat-count">{conversations.length}</span></div><div className="chat-search"><Search size={16}/><input value={query} onChange={(event) => searchUsers(event.target.value)} placeholder="Find someone to chat…"/></div>
      {users.length > 0 && <div className="people-results">{users.map((person) => <button key={person.id} onClick={() => startConversation(person)}><Avatar user={person} size="sm"/><span><b>{person.name}</b><small>@{person.username}</small></span><Plus size={16}/></button>)}</div>}
      <div className="conversation-list">{conversations.map((conversation) => { const person = conversation.participants.find((item) => item._id !== user.id && item._id !== user._id); const online = onlineUsers.includes(person?._id); return <button key={conversation._id} className={`conversation-item ${selected === conversation._id ? 'active' : ''}`} onClick={() => setSelected(conversation._id)}><div className="avatar-wrap"><Avatar user={person} size="md"/>{online && <span className="online-indicator"/>}</div><span className="conversation-info"><b>{person?.name || 'Member'}</b><small>{conversation.lastMessage?.text || 'Start a conversation'}</small></span><small className="conversation-time">{conversation.lastMessage?.createdAt ? clock(conversation.lastMessage.createdAt) : ''}</small></button>; })}
      {!conversations.length && <div className="chat-empty"><MessageCircle size={24}/><p>Your inbox is quiet.</p><small>Search for someone above to start chatting.</small></div>}</div></aside>
      <section className={`chat-panel ${!selected ? 'chat-panel-hidden-mobile' : ''}`}>{selectedConversation && otherPerson ? <><div className="chat-header"><button className="mobile-back icon-button" onClick={() => setSelected(null)}><ArrowLeft size={19}/></button><Avatar user={otherPerson} size="sm"/><div><b>{otherPerson.name}</b><small>{onlineUsers.includes(otherPerson._id) ? 'Online now' : `@${otherPerson.username}`}</small></div><span className={`presence-label ${onlineUsers.includes(otherPerson._id) ? 'is-online' : ''}`}>{onlineUsers.includes(otherPerson._id) ? 'Online' : 'Offline'}</span></div>
        <div className="message-list">{loadingMessages ? <div className="loading-line"><span className="loader small-loader"/> Loading messages…</div> : messages.map((message) => { const mine = message.sender?._id === user.id || message.sender?._id === user._id || message.sender === user.id; return <div key={message._id} className={`message-row ${mine ? 'mine' : ''}`}><div className="message-bubble"><p>{message.text}</p><small>{clock(message.createdAt)}</small></div></div>; })}{typingUser && <div className="typing-indicator">{otherPerson.name.split(' ')[0]} is typing…</div>}<div ref={bottomRef}/></div>
        <form className="message-composer" onSubmit={sendMessage}><input value={text} onChange={(event) => handleTyping(event.target.value)} placeholder="Write a message…" maxLength={4000}/><button className="primary-button" disabled={!text.trim() || !socket} aria-label="Send message"><Send size={18}/></button></form></> : <div className="no-chat-selected"><div className="empty-icon"><MessageCircle size={28}/></div><h3>Your next good conversation starts here.</h3><p>Choose an existing chat or search for someone in the inbox.</p></div>}</section>
    </div>{error && <p className="form-error messages-error">{error}</p>}</div>;
}
