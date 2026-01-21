/**
 * WebSocket client wrapper for Socket.io communication.
 */
class WebSocketClient {
  constructor() {
    this.socket = null;
    this.handlers = {};
  }

  /**
   * Connect to the server.
   */
  connect() {
    this.socket = io();

    this.socket.on('connect', () => {
      console.log('Connected to server');
      this.emit('_connected');
    });

    this.socket.on('disconnect', () => {
      console.log('Disconnected from server');
      this.emit('_disconnected');
    });

    // Forward server events to registered handlers
    this.socket.on('draw:broadcast', (data) => this.emit('draw:broadcast', data));
    this.socket.on('history:sync', (data) => this.emit('history:sync', data));
    this.socket.on('cursor:update', (data) => this.emit('cursor:update', data));
    this.socket.on('user:list', (data) => this.emit('user:list', data));
  }

  /**
   * Register an event handler.
   */
  on(event, handler) {
    if (!this.handlers[event]) {
      this.handlers[event] = [];
    }
    this.handlers[event].push(handler);
  }

  /**
   * Emit event to local handlers.
   */
  emit(event, data) {
    const handlers = this.handlers[event] || [];
    handlers.forEach(handler => handler(data));
  }

  /**
   * Send draw:start event.
   */
  sendDrawStart(data) {
    this.socket.emit('draw:start', data);
  }

  /**
   * Send draw:progress event (batched points).
   */
  sendDrawProgress(data) {
    this.socket.emit('draw:progress', data);
  }

  /**
   * Send draw:end event (complete stroke).
   */
  sendDrawEnd(data) {
    this.socket.emit('draw:end', data);
  }

  /**
   * Send undo request.
   */
  sendUndo() {
    this.socket.emit('undo');
  }

  /**
   * Send redo request.
   */
  sendRedo() {
    this.socket.emit('redo');
  }

  /**
   * Send cursor position.
   */
  sendCursorMove(x, y) {
    this.socket.emit('cursor:move', { x, y });
  }

  /**
   * Get socket ID.
   */
  getId() {
    return this.socket ? this.socket.id : null;
  }
}

// Export as global for simplicity
window.WebSocketClient = WebSocketClient;
