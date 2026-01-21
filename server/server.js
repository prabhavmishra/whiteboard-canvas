const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const { RoomManager } = require('./rooms');

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const roomManager = new RoomManager();

// Serve static files from client directory
app.use(express.static(path.join(__dirname, '../client')));

// Default room name for simplicity
const DEFAULT_ROOM = 'main';

io.on('connection', (socket) => {
  console.log(`User connected: ${socket.id}`);

  // Generate a random color for this user
  const userColor = '#' + Math.floor(Math.random() * 16777215).toString(16).padStart(6, '0');

  // Join the default room
  socket.join(DEFAULT_ROOM);
  const room = roomManager.addUser(DEFAULT_ROOM, socket.id, { color: userColor });

  // Send initial state to the new user
  socket.emit('history:sync', {
    operations: room.drawingState.getHistory(),
    canUndo: room.drawingState.canUndo(),
    canRedo: room.drawingState.canRedo()
  });

  // Broadcast updated user list
  io.to(DEFAULT_ROOM).emit('user:list', roomManager.getUsers(DEFAULT_ROOM));

  // Handle draw start
  socket.on('draw:start', (data) => {
    if (!data || typeof data !== 'object') return;

    // Broadcast to others (not back to sender)
    socket.to(DEFAULT_ROOM).emit('draw:broadcast', {
      type: 'start',
      userId: socket.id,
      ...data
    });
  });

  // Handle draw progress (streaming points)
  socket.on('draw:progress', (data) => {
    if (!data || typeof data !== 'object') return;

    socket.to(DEFAULT_ROOM).emit('draw:broadcast', {
      type: 'progress',
      userId: socket.id,
      ...data
    });
  });

  // Handle draw end (complete stroke)
  socket.on('draw:end', (data) => {
    if (!data || typeof data !== 'object') return;
    if (!Array.isArray(data.points) || data.points.length === 0) return;

    // Create the operation
    const operation = {
      userId: socket.id,
      tool: data.tool || 'brush',
      color: data.color || '#000000',
      width: data.width || 2,
      points: data.points
    };

    // Add to room's drawing state (server assigns ID)
    const savedOperation = room.drawingState.addOperation(operation);

    // Broadcast the complete operation to all clients
    io.to(DEFAULT_ROOM).emit('draw:broadcast', {
      type: 'end',
      operation: savedOperation
    });

    // Update undo/redo availability
    io.to(DEFAULT_ROOM).emit('history:sync', {
      operations: null,  // Don't send full history, just update buttons
      canUndo: room.drawingState.canUndo(),
      canRedo: room.drawingState.canRedo()
    });
  });

  // Handle undo
  socket.on('undo', () => {
    const undone = room.drawingState.undo();
    if (undone) {
      // Broadcast full history to all clients
      io.to(DEFAULT_ROOM).emit('history:sync', {
        operations: room.drawingState.getHistory(),
        canUndo: room.drawingState.canUndo(),
        canRedo: room.drawingState.canRedo()
      });
    }
  });

  // Handle redo
  socket.on('redo', () => {
    const redone = room.drawingState.redo();
    if (redone) {
      // Broadcast full history to all clients
      io.to(DEFAULT_ROOM).emit('history:sync', {
        operations: room.drawingState.getHistory(),
        canUndo: room.drawingState.canUndo(),
        canRedo: room.drawingState.canRedo()
      });
    }
  });

  // Handle cursor movement
  socket.on('cursor:move', (data) => {
    if (!data || typeof data.x !== 'number' || typeof data.y !== 'number') return;

    roomManager.updateCursor(DEFAULT_ROOM, socket.id, { x: data.x, y: data.y });

    socket.to(DEFAULT_ROOM).emit('cursor:update', {
      userId: socket.id,
      x: data.x,
      y: data.y,
      color: userColor
    });
  });

  // Handle disconnect
  socket.on('disconnect', () => {
    console.log(`User disconnected: ${socket.id}`);
    roomManager.removeUser(DEFAULT_ROOM, socket.id);
    io.to(DEFAULT_ROOM).emit('user:list', roomManager.getUsers(DEFAULT_ROOM));
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
