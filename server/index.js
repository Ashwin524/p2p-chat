import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import {
  registerUser,
  loginUser,
  verifyToken,
  getUserFromToken,
} from './auth.js';
import {
  createRoom,
  getUserRooms,
  getRoomByToken,
  deleteRoom,
  initializeActiveRoom,
  addMessage,
  getMessages,
  setSocket,
  removeSocket,
  getRoomStatus,
  wipeRoom,
  updateLastPing,
  deleteActiveRoom,
  isRoomActive,
} from './rooms.js';
import { startHeartbeat } from './heartbeat.js';
import { roomQueries, userQueries } from './db.js';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

console.log('[Server] Starting P2P Chat Server...');
console.log('[Server] Static files from:', path.join(__dirname, '../public'));

// Utility to determine which side a user is (A or B)
let sideAssignments = new Map();

function assignUserSide(token, userId) {
  if (!sideAssignments.has(token)) {
    sideAssignments.set(token, new Map());
  }
  
  const assignment = sideAssignments.get(token);
  
  if (assignment.has(userId)) {
    return assignment.get(userId);
  }

  if (assignment.size === 0) {
    assignment.set(userId, 'A');
    return 'A';
  } else {
    assignment.set(userId, 'B');
    return 'B';
  }
}

function clearUserSideIfNeeded(token, userId) {
  const assignment = sideAssignments.get(token);
  if (assignment) {
    assignment.delete(userId);
    if (assignment.size === 0) {
      sideAssignments.delete(token);
    }
  }
}

// ========== HTTP ROUTES ==========

// Serve login page
app.get('/', (req, res) => {
  console.log('[Server] GET / - Serving login page');
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

// Register endpoint
app.post('/api/register', async (req, res) => {
  const { email, password } = req.body;
  console.log('[Server] POST /api/register -', email);
  
  if (!email || !password) {
    console.log('[Server] Missing email or password');
    return res.status(400).json({ error: 'Email and password required' });
  }

  if (password.length < 6) {
    console.log('[Server] Password too short');
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }

  try {
    const result = await registerUser(email, password);
    
    if (result.success) {
      console.log('[Server] ✅ Registration successful:', email);
      res.json({
        success: true,
        token: result.token,
        userId: result.userId,
      });
    } else {
      console.log('[Server] Registration failed:', result.error);
      res.status(400).json({ error: result.error });
    }
  } catch (err) {
    console.error('[Server] Registration error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
});

// Login endpoint
app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;
  console.log('[Server] POST /api/login -', email);
  
  if (!email || !password) {
    console.log('[Server] Missing email or password');
    return res.status(400).json({ error: 'Email and password required' });
  }

  try {
    const result = await loginUser(email, password);
    
    if (result.success) {
      console.log('[Server] ✅ Login successful:', email);
      res.json({
        success: true,
        token: result.token,
        userId: result.userId,
        email: result.email,
      });
    } else {
      console.log('[Server] Login failed:', result.error);
      res.status(400).json({ error: result.error });
    }
  } catch (err) {
    console.error('[Server] Login error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
});

// Verify token endpoint
app.post('/api/verify', async (req, res) => {
  const { token } = req.body;
  console.log('[Server] POST /api/verify');
  
  if (!token) {
    return res.status(400).json({ error: 'Token required' });
  }

  try {
    const user = await getUserFromToken(token);
    
    if (user) {
      console.log('[Server] ✅ Token verified for:', user.email);
      res.json({ success: true, userId: user.id, email: user.email });
    } else {
      console.log('[Server] Invalid token');
      res.status(401).json({ error: 'Invalid token' });
    }
  } catch (err) {
    console.error('[Server] Token verification error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get user's rooms endpoint
app.get('/api/rooms', async (req, res) => {
  const token = req.headers.authorization?.split(' ')[1];
  console.log('[Server] GET /api/rooms');
  
  if (!token) {
    return res.status(401).json({ error: 'Token required' });
  }

  try {
    const user = await getUserFromToken(token);
    
    if (!user) {
      return res.status(401).json({ error: 'Invalid token' });
    }

    roomQueries.findByOwner(user.id, (err, rooms) => {
      if (err) {
        console.error('[Server] Error loading rooms:', err.message);
        return res.status(500).json({ error: 'Failed to load rooms' });
      }

      const roomsWithStatus = (rooms || []).map((room) => ({
        ...room,
        status: getRoomStatus(room.token),
      }));

      console.log('[Server] ✅ Loaded', roomsWithStatus.length, 'rooms');
      res.json({ rooms: roomsWithStatus });
    });
  } catch (err) {
    console.error('[Server] Rooms loading error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
});

// Create new room endpoint
app.post('/api/rooms', async (req, res) => {
  const token = req.headers.authorization?.split(' ')[1];
  const { label } = req.body;
  console.log('[Server] POST /api/rooms -', label);
  
  if (!token) {
    return res.status(401).json({ error: 'Token required' });
  }

  try {
    const user = await getUserFromToken(token);
    
    if (!user) {
      return res.status(401).json({ error: 'Invalid token' });
    }

    const result = createRoom(user.id, label);
    
    if (result.success) {
      console.log('[Server] ✅ Room created:', result.token);
      res.json({
        success: true,
        token: result.token,
        label: result.label,
      });
    } else {
      console.log('[Server] Room creation failed:', result.error);
      res.status(400).json({ error: result.error });
    }
  } catch (err) {
    console.error('[Server] Room creation error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
});

// Delete room endpoint
app.delete('/api/rooms/:roomId', async (req, res) => {
  const token = req.headers.authorization?.split(' ')[1];
  const { roomId } = req.params;
  console.log('[Server] DELETE /api/rooms/' + roomId);
  
  if (!token) {
    return res.status(401).json({ error: 'Token required' });
  }

  try {
    const user = await getUserFromToken(token);
    
    if (!user) {
      return res.status(401).json({ error: 'Invalid token' });
    }

    const result = deleteRoom(roomId, user.id);
    
    if (result.success) {
      console.log('[Server] ✅ Room deleted');
      res.json({ success: true });
    } else {
      console.log('[Server] Room deletion failed:', result.error);
      res.status(400).json({ error: result.error });
    }
  } catch (err) {
    console.error('[Server] Room deletion error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
});

// Serve chat page
app.get('/r/:token', (req, res) => {
  const { token } = req.params;
  console.log('[Server] GET /r/' + token);
  
  roomQueries.findByToken(token, (err, room) => {
    if (err || !room) {
      console.log('[Server] Room not found:', token);
      return res.status(404).send('Room not found');
    }
    console.log('[Server] ✅ Serving chat page for room:', token);
    res.sendFile(path.join(__dirname, '../public/chat.html'));
  });
});

// Serve dashboard after login
app.get('/dashboard', (req, res) => {
  console.log('[Server] GET /dashboard');
  res.sendFile(path.join(__dirname, '../public/dashboard.html'));
});

// ========== SOCKET.IO EVENTS ==========

io.on('connection', (socket) => {
  console.log(`[Socket] New connection: ${socket.id}`);

  socket.on('join_room', (data) => {
    const { token, userId } = data;
    console.log(`[Socket] User ${userId} joining room ${token}`);

    roomQueries.findByToken(token, (err, room) => {
      if (err || !room) {
        console.log('[Socket] Room not found:', token);
        socket.emit('error', { message: 'Room not found' });
        return;
      }

      const activeRoom = initializeActiveRoom(token);
      const userSide = assignUserSide(token, userId);

      socket.roomToken = token;
      socket.userId = userId;
      socket.userSide = userSide;

      socket.join(`room:${token}`);

      setSocket(token, userSide, socket);
      updateLastPing(token, userSide);

      const messages = getMessages(token);
      socket.emit('load_messages', { messages });

      const status = getRoomStatus(token);
      io.to(`room:${token}`).emit('room_status', { status });

      io.to(`room:${token}`).emit('user_joined', {
        side: userSide,
        message: `User ${userSide} joined the chat`,
      });

      console.log(`[Socket] ✅ User ${userSide} (${userId}) joined room ${token}`);
    });
  });

  socket.on('send_message', (data) => {
    const { text } = data;
    const { roomToken, userSide } = socket;

    if (!roomToken) return;

    addMessage(roomToken, userSide, text);

    io.to(`room:${roomToken}`).emit('message', {
      sender: userSide,
      text,
      time: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
    });

    console.log(`[Message] Room ${roomToken}, ${userSide}: ${text.substring(0, 30)}...`);
  });

  socket.on('heartbeat', () => {
    const { roomToken, userSide } = socket;
    if (roomToken && userSide) {
      updateLastPing(roomToken, userSide);
    }
  });

  socket.on('leaving', () => {
    const { roomToken, userSide, userId } = socket;

    if (!roomToken) return;

    console.log(`[Socket] User ${userSide} explicitly leaving room ${roomToken}`);

    const activeRoom = initializeActiveRoom(roomToken);

    const isLastToClose = activeRoom.sockets.A === socket || activeRoom.sockets.B === socket;

    removeSocket(roomToken, userSide);
    clearUserSideIfNeeded(roomToken, userId);

    if (isLastToClose && activeRoom.lastOpener === userSide) {
      console.log(`[Wipe] Room ${roomToken} wiped by ${userSide}`);
      wipeRoom(roomToken);

      io.to(`room:${roomToken}`).emit('session_ended', {
        message: 'Other user closed the chat. Messages have been cleared.',
      });
    } else {
      const newStatus = getRoomStatus(roomToken);
      io.to(`room:${roomToken}`).emit('room_status', { status: newStatus });
      io.to(`room:${roomToken}`).emit('user_left', {
        side: userSide,
        message: `User ${userSide} left the chat`,
      });
    }
  });

  socket.on('disconnect', () => {
    const { roomToken, userSide, userId } = socket;

    if (!roomToken) return;

    console.log(`[Socket] User ${userSide} disconnected from room ${roomToken}`);

    removeSocket(roomToken, userSide);
    clearUserSideIfNeeded(roomToken, userId);

    const newStatus = getRoomStatus(roomToken);
    io.to(`room:${roomToken}`).emit('room_status', { status: newStatus });
  });
});

// ========== START SERVER ==========

startHeartbeat(io);

httpServer.listen(PORT, () => {
  console.log('');
  console.log('╔═══════════════════════════════════════════════════════╗');
  console.log('║          P2P Chat Server Started Successfully         ║');
  console.log('╚═══════════════════════════════════════════════════════╝');
  console.log('');
  console.log('[Server] 🚀 Listening on port:', PORT);
  console.log('[Server] 📂 Static files:', path.join(__dirname, '../public'));
  console.log('[Server] 🌐 Open http://localhost:' + PORT + ' in your browser');
  console.log('[Server] 💬 WebSocket ready for real-time messaging');
  console.log('');
});
