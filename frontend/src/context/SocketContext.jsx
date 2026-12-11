import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';

const SocketContext = createContext({ socket: null, onlineUsers: [] });

export function SocketProvider({ children }) {
  const { user } = useAuth();
  const [socket, setSocket] = useState(null);
  const [onlineUsers, setOnlineUsers] = useState([]);

  useEffect(() => {
    const token = localStorage.getItem('media-nest-token');
    if (!user || !token) {
      setSocket(null);
      setOnlineUsers([]);
      return undefined;
    }
    const connection = io(import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000', {
      auth: { token },
      transports: ['websocket', 'polling']
    });
    connection.on('online_users', setOnlineUsers);
    connection.on('presence_update', ({ userId, online }) => {
      setOnlineUsers((current) => online
        ? [...new Set([...current, userId])]
        : current.filter((id) => id !== userId));
    });
    setSocket(connection);
    return () => {
      connection.disconnect();
      setSocket(null);
    };
  }, [user?.id]);

  const value = useMemo(() => ({ socket, onlineUsers }), [socket, onlineUsers]);
  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}

export function useSocket() {
  return useContext(SocketContext);
}
