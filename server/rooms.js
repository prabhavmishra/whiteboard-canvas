const { DrawingState } = require('./drawing-state');

/**
 * RoomManager - Manages rooms and their state.
 * Each room has its own drawing state and user list.
 */
class RoomManager {
  constructor() {
    this.rooms = new Map();
  }

  /**
   * Get or create a room by name.
   */
  getOrCreateRoom(roomName) {
    if (!this.rooms.has(roomName)) {
      this.rooms.set(roomName, {
        name: roomName,
        drawingState: new DrawingState(),
        users: new Map()  // socketId -> user info
      });
    }
    return this.rooms.get(roomName);
  }

  /**
   * Add a user to a room.
   */
  addUser(roomName, socketId, userInfo) {
    const room = this.getOrCreateRoom(roomName);
    room.users.set(socketId, {
      id: socketId,
      ...userInfo,
      cursor: { x: 0, y: 0 }
    });
    return room;
  }

  /**
   * Remove a user from a room.
   */
  removeUser(roomName, socketId) {
    const room = this.rooms.get(roomName);
    if (room) {
      room.users.delete(socketId);
      // Clean up empty rooms
      if (room.users.size === 0) {
        this.rooms.delete(roomName);
      }
    }
  }

  /**
   * Update user cursor position.
   */
  updateCursor(roomName, socketId, position) {
    const room = this.rooms.get(roomName);
    if (room && room.users.has(socketId)) {
      const user = room.users.get(socketId);
      user.cursor = position;
    }
  }

  /**
   * Get all users in a room.
   */
  getUsers(roomName) {
    const room = this.rooms.get(roomName);
    if (!room) return [];
    return Array.from(room.users.values());
  }

  /**
   * Get room by name.
   */
  getRoom(roomName) {
    return this.rooms.get(roomName);
  }
}

module.exports = { RoomManager };
