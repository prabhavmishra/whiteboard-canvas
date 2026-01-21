/**
 * CanvasManager - Handles all canvas drawing operations.
 * Uses two-canvas approach: base for committed strokes, live for current stroke.
 */
class CanvasManager {
  constructor(baseCanvasId, liveCanvasId) {
    this.baseCanvas = document.getElementById(baseCanvasId);
    this.liveCanvas = document.getElementById(liveCanvasId);
    this.baseCtx = this.baseCanvas.getContext('2d');
    this.liveCtx = this.liveCanvas.getContext('2d');

    // Drawing state
    this.isDrawing = false;
    this.currentStroke = null;
    this.pointsBuffer = [];  // Buffer for batching points

    // Tool settings
    this.tool = 'brush';
    this.color = '#000000';
    this.strokeWidth = 4;

    // Remote users' active strokes
    this.remoteStrokes = new Map();

    // Committed operations history
    this.operations = [];

    // Set up canvas sizing
    this.resizeCanvas();
    window.addEventListener('resize', () => this.resizeCanvas());
  }

  /**
   * Resize canvases to fill container.
   */
  resizeCanvas() {
    const container = this.baseCanvas.parentElement;
    const width = container.clientWidth;
    const height = container.clientHeight;

    // Set canvas dimensions
    this.baseCanvas.width = width;
    this.baseCanvas.height = height;
    this.liveCanvas.width = width;
    this.liveCanvas.height = height;

    // Redraw after resize
    this.redrawFromHistory();
  }

  /**
   * Set up mouse event handlers.
   */
  setupEventHandlers(wsClient) {
    this.wsClient = wsClient;

    this.liveCanvas.addEventListener('mousedown', (e) => this.handleMouseDown(e));
    this.liveCanvas.addEventListener('mousemove', (e) => this.handleMouseMove(e));
    this.liveCanvas.addEventListener('mouseup', (e) => this.handleMouseUp(e));
    this.liveCanvas.addEventListener('mouseleave', (e) => this.handleMouseUp(e));
  }

  /**
   * Handle mouse down - start drawing.
   */
  handleMouseDown(e) {
    const point = this.getPoint(e);

    this.isDrawing = true;
    this.currentStroke = {
      tool: this.tool,
      color: this.tool === 'eraser' ? '#ffffff' : this.color,
      width: this.tool === 'eraser' ? this.strokeWidth * 3 : this.strokeWidth,
      points: [point]
    };
    this.pointsBuffer = [point];

    // Start drawing on live canvas
    this.drawStrokeStart(this.liveCtx, this.currentStroke);

    // Notify server
    this.wsClient.sendDrawStart({
      tool: this.currentStroke.tool,
      color: this.currentStroke.color,
      width: this.currentStroke.width,
      point: point
    });
  }

  /**
   * Handle mouse move - continue drawing or update cursor.
   */
  handleMouseMove(e) {
    const point = this.getPoint(e);

    // Always send cursor position (throttled)
    this.sendCursorThrottled(point);

    if (!this.isDrawing) return;

    // Add point to current stroke
    this.currentStroke.points.push(point);
    this.pointsBuffer.push(point);

    // Draw segment on live canvas
    const points = this.currentStroke.points;
    this.drawStrokeSegment(this.liveCtx, this.currentStroke, points.length - 2, points.length - 1);

    // Send batched points (every 3 points)
    if (this.pointsBuffer.length >= 3) {
      this.wsClient.sendDrawProgress({
        points: this.pointsBuffer
      });
      this.pointsBuffer = [];
    }
  }

  /**
   * Handle mouse up - end drawing.
   */
  handleMouseUp(e) {
    if (!this.isDrawing) return;

    this.isDrawing = false;

    // Send remaining points
    if (this.pointsBuffer.length > 0) {
      this.wsClient.sendDrawProgress({
        points: this.pointsBuffer
      });
    }

    // Clear live canvas
    this.clearLiveCanvas();

    // Send complete stroke to server
    this.wsClient.sendDrawEnd({
      tool: this.currentStroke.tool,
      color: this.currentStroke.color,
      width: this.currentStroke.width,
      points: this.currentStroke.points
    });

    this.currentStroke = null;
    this.pointsBuffer = [];
  }

  /**
   * Get point from mouse event.
   */
  getPoint(e) {
    const rect = this.liveCanvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };
  }

  /**
   * Throttled cursor position sending.
   */
  sendCursorThrottled(point) {
    if (this.cursorTimeout) return;

    this.wsClient.sendCursorMove(point.x, point.y);
    this.cursorTimeout = setTimeout(() => {
      this.cursorTimeout = null;
    }, 50);
  }

  /**
   * Draw the start of a stroke.
   */
  drawStrokeStart(ctx, stroke) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = stroke.width;

    if (stroke.points.length === 1) {
      // Draw a dot for single point
      ctx.beginPath();
      ctx.arc(stroke.points[0].x, stroke.points[0].y, stroke.width / 2, 0, Math.PI * 2);
      ctx.fillStyle = stroke.color;
      ctx.fill();
    }
  }

  /**
   * Draw a segment of a stroke.
   */
  drawStrokeSegment(ctx, stroke, fromIdx, toIdx) {
    if (fromIdx < 0 || toIdx >= stroke.points.length) return;

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = stroke.width;

    ctx.beginPath();
    ctx.moveTo(stroke.points[fromIdx].x, stroke.points[fromIdx].y);
    ctx.lineTo(stroke.points[toIdx].x, stroke.points[toIdx].y);
    ctx.stroke();
  }

  /**
   * Draw a complete stroke.
   */
  drawStroke(ctx, stroke) {
    if (!stroke.points || stroke.points.length === 0) return;

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = stroke.width;

    if (stroke.points.length === 1) {
      ctx.beginPath();
      ctx.arc(stroke.points[0].x, stroke.points[0].y, stroke.width / 2, 0, Math.PI * 2);
      ctx.fillStyle = stroke.color;
      ctx.fill();
      return;
    }

    ctx.beginPath();
    ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
    for (let i = 1; i < stroke.points.length; i++) {
      ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
    }
    ctx.stroke();
  }

  /**
   * Clear the live canvas.
   */
  clearLiveCanvas() {
    this.liveCtx.clearRect(0, 0, this.liveCanvas.width, this.liveCanvas.height);
  }

  /**
   * Clear the base canvas.
   */
  clearBaseCanvas() {
    this.baseCtx.clearRect(0, 0, this.baseCanvas.width, this.baseCanvas.height);
  }

  /**
   * Redraw all operations on base canvas.
   */
  redrawFromHistory() {
    this.clearBaseCanvas();
    for (const op of this.operations) {
      this.drawStroke(this.baseCtx, op);
    }
  }

  /**
   * Handle remote draw broadcast.
   */
  handleRemoteDraw(data) {
    const userId = data.userId;

    if (data.type === 'start') {
      // Start a new remote stroke
      this.remoteStrokes.set(userId, {
        tool: data.tool,
        color: data.color,
        width: data.width,
        points: [data.point]
      });
      this.drawStrokeStart(this.liveCtx, this.remoteStrokes.get(userId));

    } else if (data.type === 'progress') {
      // Add points to remote stroke
      const stroke = this.remoteStrokes.get(userId);
      if (stroke && data.points) {
        for (const point of data.points) {
          const prevIdx = stroke.points.length - 1;
          stroke.points.push(point);
          this.drawStrokeSegment(this.liveCtx, stroke, prevIdx, stroke.points.length - 1);
        }
      }

    } else if (data.type === 'end') {
      // Stroke completed, add to operations and redraw
      this.remoteStrokes.delete(userId);
      if (data.operation) {
        this.operations.push(data.operation);
        this.drawStroke(this.baseCtx, data.operation);
        // Clear live canvas to remove any in-progress strokes
        this.clearLiveCanvas();
        // Redraw current local stroke if drawing
        if (this.isDrawing && this.currentStroke) {
          this.drawStroke(this.liveCtx, this.currentStroke);
        }
      }
    }
  }

  /**
   * Handle full history sync.
   */
  handleHistorySync(data) {
    if (data.operations !== null) {
      this.operations = data.operations;
      this.redrawFromHistory();
      // Also clear live canvas and redraw current local stroke if any
      this.clearLiveCanvas();
      if (this.isDrawing && this.currentStroke) {
        this.drawStroke(this.liveCtx, this.currentStroke);
      }
    }
  }

  /**
   * Set current tool.
   */
  setTool(tool) {
    this.tool = tool;
  }

  /**
   * Set stroke color.
   */
  setColor(color) {
    this.color = color;
  }

  /**
   * Set stroke width.
   */
  setStrokeWidth(width) {
    this.strokeWidth = width;
  }
}

// Export as global
window.CanvasManager = CanvasManager;
