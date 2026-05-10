import { nanoid } from 'nanoid';
import { roomQueries } from './db.js';

// In-memory store for active rooms with their messages
export const activeRooms = new Map();

// Generate random room token
function generateRoomToken() {
  return nanoid(6); // e.g., "x7k2p9"
}

// Create a new room
export function createRoom(ownerId, label) {
  const token = generateRoomToken();
  
  roomQueries.create(ownerId, token, label || 'Untitled Room', (err, id) => {
    if (err) {
      return { success: false, error: 'Failed to create room' };
    }
  });
  
  return { success: true, token, label: label || 'Untitled Room' };
}

// Get all rooms for a user
export function getUserRooms(userId) {
  return roomQueries.findByOwner.all(userId);
}

// Get room by token
export function getRoomByToken(token) {
  return roomQueries.findByToken.get(token);
}

// Delete a room
export function deleteRoom(roomId, ownerId) {
  roomQueries.delete(roomId, ownerId, (err) => {
    if (err) {
      return { success: false, error: 'Failed to delete room' };
    }
  });
  return { success: true };
}

// Initialize active room (in memory)
export function initializeActiveRoom(token) {
  if (!activeRooms.has(token)) {
    activeRooms.set(token, {
      messages: [],
      sockets: { A: null, B: null },
      lastOpener: null,
      lastPing: { A: Date.now(), B: Date.now() },
      connectedUsers: 0,
    });
  }
  return activeRooms.get(token);
}

// Add message to active room
export function addMessage(token, sender, text) {
  const room = activeRooms.get(token);
  if (!room) return false;

  room.messages.push({
    sender,
    text,
    time: Date.now(),
  });
  
  room.lastOpener = sender; // Track who sent the last message
  return true;
}

// Get messages for a room
export function getMessages(token) {
  const room = activeRooms.get(token);
  return room ? room.messages : [];
}

// Update last ping for a user
export function updateLastPing(token, userSide) {
  const room = activeRooms.get(token);
  if (room) {
    room.lastPing[userSide] = Date.now();
  }
}

// Update socket reference
export function setSocket(token, userSide, socket) {
  const room = activeRooms.get(token);
  if (room) {
    room.sockets[userSide] = socket;
  }
}

// Remove socket reference
export function removeSocket(token, userSide) {
  const room = activeRooms.get(token);
  if (room) {
    room.sockets[userSide] = null;
  }
}

// Get room status
export function getRoomStatus(token) {
  const room = activeRooms.get(token);
  if (!room) return 'empty';

  const aConnected = room.sockets.A !== null;
  const bConnected = room.sockets.B !== null;

  if (!aConnected && !bConnected) return 'empty'; // ⚪
  if ((aConnected && !bConnected) || (!aConnected && bConnected)) return 'waiting'; // 🟡
  return 'live'; // 🟢
}

// Wipe a room (clear messages)
export function wipeRoom(token) {
  const room = activeRooms.get(token);
  if (room) {
    room.messages = [];
    room.lastOpener = null;
    room.connectedUsers = 0;
    // Don't delete the room object yet, keep it for tracking
  }
  return true;
}

// Get all active room tokens
export function getActiveRoomTokens() {
  return Array.from(activeRooms.keys());
}

// Check if anyone is connected to a room
export function isRoomActive(token) {
  const room = activeRooms.get(token);
  if (!room) return false;
  return room.sockets.A !== null || room.sockets.B !== null;
}

// Delete room from memory (final cleanup)
export function deleteActiveRoom(token) {
  activeRooms.delete(token);
}
