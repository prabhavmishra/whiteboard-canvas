/**
 * Main application entry point.
 * Initializes WebSocket connection, canvas manager, and UI controls.
 */
(function() {
  // Initialize components
  const wsClient = new WebSocketClient();
  const canvasManager = new CanvasManager('base-canvas', 'live-canvas');

  // Remote cursors tracking
  const remoteCursors = new Map();
  const cursorsLayer = document.getElementById('cursors-layer');

  // Connect to server
  wsClient.connect();

  // Set up canvas event handlers after connection
  canvasManager.setupEventHandlers(wsClient);

  // Handle incoming draw broadcasts
  wsClient.on('draw:broadcast', (data) => {
    canvasManager.handleRemoteDraw(data);
  });

  // Handle history sync (undo/redo or initial load)
  wsClient.on('history:sync', (data) => {
    canvasManager.handleHistorySync(data);
    updateUndoRedoButtons(data.canUndo, data.canRedo);
  });

  // Handle cursor updates from other users
  wsClient.on('cursor:update', (data) => {
    updateRemoteCursor(data);
  });

  // Handle user list updates
  wsClient.on('user:list', (users) => {
    document.getElementById('users-count').textContent = `${users.length} user${users.length !== 1 ? 's' : ''}`;

    // Clean up cursors for disconnected users
    const currentUserIds = new Set(users.map(u => u.id));
    for (const [userId, cursorEl] of remoteCursors) {
      if (!currentUserIds.has(userId)) {
        cursorEl.remove();
        remoteCursors.delete(userId);
      }
    }
  });

  /**
   * Update or create a remote cursor.
   */
  function updateRemoteCursor(data) {
    // Don't show our own cursor
    if (data.userId === wsClient.getId()) return;

    let cursorEl = remoteCursors.get(data.userId);

    if (!cursorEl) {
      // Create cursor element
      cursorEl = document.createElement('div');
      cursorEl.className = 'remote-cursor';
      cursorEl.innerHTML = `
        <div class="cursor-pointer" style="color: ${data.color}"></div>
        <div class="cursor-label" style="background: ${data.color}">${data.userId.slice(0, 6)}</div>
      `;
      cursorsLayer.appendChild(cursorEl);
      remoteCursors.set(data.userId, cursorEl);
    }

    cursorEl.style.transform = `translate(${data.x}px, ${data.y}px)`;
  }

  /**
   * Update undo/redo button states.
   */
  function updateUndoRedoButtons(canUndo, canRedo) {
    document.getElementById('undo-btn').disabled = !canUndo;
    document.getElementById('redo-btn').disabled = !canRedo;
  }

  // Set up toolbar controls
  const brushBtn = document.getElementById('brush-btn');
  const eraserBtn = document.getElementById('eraser-btn');
  const colorPicker = document.getElementById('color-picker');
  const strokeWidth = document.getElementById('stroke-width');
  const strokeWidthValue = document.getElementById('stroke-width-value');
  const undoBtn = document.getElementById('undo-btn');
  const redoBtn = document.getElementById('redo-btn');

  // Tool selection
  brushBtn.addEventListener('click', () => {
    brushBtn.classList.add('active');
    eraserBtn.classList.remove('active');
    canvasManager.setTool('brush');
  });

  eraserBtn.addEventListener('click', () => {
    eraserBtn.classList.add('active');
    brushBtn.classList.remove('active');
    canvasManager.setTool('eraser');
  });

  // Color picker
  colorPicker.addEventListener('input', (e) => {
    canvasManager.setColor(e.target.value);
  });

  // Stroke width
  strokeWidth.addEventListener('input', (e) => {
    const width = parseInt(e.target.value, 10);
    strokeWidthValue.textContent = width;
    canvasManager.setStrokeWidth(width);
  });

  // Undo/Redo
  undoBtn.addEventListener('click', () => {
    wsClient.sendUndo();
  });

  redoBtn.addEventListener('click', () => {
    wsClient.sendRedo();
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey) {
      if (e.key === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          wsClient.sendRedo();
        } else {
          wsClient.sendUndo();
        }
      }
    }
  });
})();
