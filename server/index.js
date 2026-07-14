require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*', // For development. In production, specify your frontend domain.
    methods: ['GET', 'POST']
  }
});

// Store user connections map
// Map<userId, socket.id>
const userSockets = new Map();

io.on('connection', (socket) => {
  console.log(`Socket connected: ${socket.id}`);

  // User authenticates/connects
  socket.on('user_online', (userId) => {
    if (!userId) return;
    userSockets.set(userId, socket.id);
    socket.userId = userId;
    console.log(`User ${userId} is online (${socket.id})`);
    
    // Broadcast to others that this user is online
    socket.broadcast.emit('user_status_changed', { userId, isOnline: true });
  });

  // Typing indicators
  socket.on('typing_start', ({ conversationId, senderId, receiverId }) => {
    const receiverSocketId = userSockets.get(receiverId);
    if (receiverSocketId) {
      io.to(receiverSocketId).emit('typing_start', { conversationId, senderId });
    }
  });

  socket.on('typing_stop', ({ conversationId, senderId, receiverId }) => {
    const receiverSocketId = userSockets.get(receiverId);
    if (receiverSocketId) {
      io.to(receiverSocketId).emit('typing_stop', { conversationId, senderId });
    }
  });

  // Message delivery receipts (optimistic/fast paths)
  socket.on('message_sent', (data) => {
    // data = { messageId, conversationId, senderId, receiverId, ... }
    const receiverSocketId = userSockets.get(data.receiverId);
    if (receiverSocketId) {
      io.to(receiverSocketId).emit('new_message', data);
      
      // Auto-reply delivered status back to sender
      socket.emit('message_delivered', { messageId: data.messageId, conversationId: data.conversationId });
    }
  });

  socket.on('message_read', ({ messageId, conversationId, senderId, receiverId }) => {
    // receiverId is the original sender who needs to know it was read
    const receiverSocketId = userSockets.get(receiverId);
    if (receiverSocketId) {
      io.to(receiverSocketId).emit('message_read', { messageId, conversationId, readerId: senderId });
    }
  });

  // Disconnect handler
  socket.on('disconnect', () => {
    console.log(`Socket disconnected: ${socket.id}`);
    if (socket.userId) {
      userSockets.delete(socket.userId);
      // Broadcast offline status with timestamp
      io.emit('user_status_changed', { 
        userId: socket.userId, 
        isOnline: false, 
        lastSeen: Date.now() 
      });
    }
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`Socket.IO Server running on port ${PORT}`);
});
