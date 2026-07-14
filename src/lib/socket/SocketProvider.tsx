import React, { createContext, useContext, useEffect, useState } from 'react';
import { Socket } from 'socket.io-client';
import { initSocket, getSocket } from './client';
import { useAuth } from '../../providers/AuthProvider';

interface SocketContextType {
  socket: Socket | null;
  isConnected: boolean;
}

const SocketContext = createContext<SocketContextType>({
  socket: null,
  isConnected: false,
});

export const useSocket = () => useContext(SocketContext);

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const { user } = useAuth(); // Assume AuthProvider exists

  useEffect(() => {
    const s = initSocket();
    setSocket(s);

    s.on('connect', () => {
      setIsConnected(true);
      if (user) {
        s.emit('user_online', user.uid);
      }
    });

    s.on('disconnect', () => {
      setIsConnected(false);
    });

    // Backend Socket.io server is not implemented yet.
    // Commenting out connection to prevent 500 errors in console.
    // s.connect();

    return () => {
      s.off('connect');
      s.off('disconnect');
      s.disconnect();
    };
  }, []);

  // Update online status when user changes
  useEffect(() => {
    if (socket && isConnected && user) {
      // socket.emit('user_online', user.uid);
    }
  }, [user, socket, isConnected]);

  return (
    <SocketContext.Provider value={{ socket, isConnected }}>
      {children}
    </SocketContext.Provider>
  );
}
