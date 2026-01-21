/**
 * DrawingState - Manages the operation history for a room.
 * Operations are the source of truth, not the canvas pixels.
 */
class DrawingState {
  constructor() {
    this.operations = [];  // Committed drawing operations
    this.redoStack = [];   // Operations available for redo
    this.nextId = 1;       // Server-assigned operation IDs
  }

  /**
   * Add a new operation to history.
   * Clears redo stack since new action invalidates redo history.
   */
  addOperation(operation) {
    operation.id = this.nextId++;
    this.operations.push(operation);
    this.redoStack = [];  // New operation clears redo stack
    return operation;
  }

  /**
   * Undo the last operation.
   * Moves it to redo stack.
   */
  undo() {
    if (this.operations.length === 0) {
      return null;
    }
    const operation = this.operations.pop();
    this.redoStack.push(operation);
    return operation;
  }

  /**
   * Redo the last undone operation.
   * Moves it back to operations.
   */
  redo() {
    if (this.redoStack.length === 0) {
      return null;
    }
    const operation = this.redoStack.pop();
    this.operations.push(operation);
    return operation;
  }

  /**
   * Get all operations for full sync.
   */
  getHistory() {
    return [...this.operations];
  }

  /**
   * Check if undo is available.
   */
  canUndo() {
    return this.operations.length > 0;
  }

  /**
   * Check if redo is available.
   */
  canRedo() {
    return this.redoStack.length > 0;
  }
}

module.exports = { DrawingState };
