import { activeRooms, getActiveRoomTokens, removeSocket, wipeRoom } from './rooms.js';

// Heartbeat interval (60 seconds)
const HEARTBEAT_INTERVAL = 60 * 1000;

// Timeout threshold (2 minutes)
const TIMEOUT_THRESHOLD = 2 * 60 * 1000;

export function startHeartbeat(io) {
  setInterval(() => {
    const now = Date.now();
    const tokens = getActiveRoomTokens();

    tokens.forEach((token) => {
      const room = activeRooms.get(token);
      if (!room) return;

      // Check if either side has timed out
      const aPinged = room.lastPing.A ? now - room.lastPing.A : Infinity;
      const bPinged = room.lastPing.B ? now - room.lastPing.B : Infinity;

      // If A has been silent for too long and B is still connected
      if (aPinged > TIMEOUT_THRESHOLD && room.sockets.A !== null) {
        console.log(`[Heartbeat] Side A timeout in room ${token}`);
        removeSocket(token, 'A');
        
        // Notify B
        if (room.sockets.B) {
          io.to(`room:${token}`).emit('user_disconnected', {
            message: 'Other user disconnected due to timeout',
          });
        }
      }

      // If B has been silent for too long and A is still connected
      if (bPinged > TIMEOUT_THRESHOLD && room.sockets.B !== null) {
        console.log(`[Heartbeat] Side B timeout in room ${token}`);
        removeSocket(token, 'B');
        
        // Notify A
        if (room.sockets.A) {
          io.to(`room:${token}`).emit('user_disconnected', {
            message: 'Other user disconnected due to timeout',
          });
        }
      }

      // Check if both are disconnected, wipe the room
      if (room.sockets.A === null && room.sockets.B === null) {
        console.log(`[Heartbeat] Wiping room ${token} - both users gone`);
        wipeRoom(token);
      }
    });
  }, HEARTBEAT_INTERVAL);
}

export function stopHeartbeat() {
  // This can be used if needed for cleanup
}
