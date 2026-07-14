import { io, Socket } from 'socket.io-client';

let socket: Socket | null = null;

export const initSocket = (): Socket => {
  if (!socket) {
    socket = io({
      autoConnect: false,
      reconnection: true,
    });
  }
  return socket;
};

export const getSocket = (): Socket | null => socket;
