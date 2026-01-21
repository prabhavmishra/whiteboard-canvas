# Architecture

## Why Operations Instead of Pixels

The canvas is a **render target**, not the state.

Storing raw pixel data would:
- Require sending large bitmap deltas
- Make undo/redo nearly impossible
- Not capture the "what" of user actions

Instead, we store **operations**:

```js
{
  id: 1,
  userId: "abc123",
  tool: "brush",
  color: "#ff0000",
  width: 4,
  points: [{x: 100, y: 100}, {x: 150, y: 120}, ...]
}
```

This enables:
- Efficient network sync (just points, not pixels)
- Easy undo/redo (pop/push operations)
- Deterministic replay across clients

---

## Real-Time Sync Strategy

### Event Flow

```
User draws → Client sends draw:start/progress/end → Server broadcasts → Other clients render
```

### Batched Points

We don't send every mousemove. Instead:
1. Buffer points locally
2. Send batches of 3+ points
3. Reduces network traffic significantly

### Two-Canvas Approach

| Canvas | Purpose |
|--------|---------|
| Base Canvas | Committed strokes (full history) |
| Live Canvas | Current stroke being drawn |

Why two canvases?
- Avoids flicker when clearing/redrawing
- Base canvas only redraws on undo/redo/sync
- Live canvas clears after each stroke

---

## Undo/Redo Logic

Simple stack-based approach:

```
State:
  operations = [op1, op2, op3]
  redoStack = []

Undo:
  operations = [op1, op2]
  redoStack = [op3]

Redo:
  operations = [op1, op2, op3]
  redoStack = []
```

### Global, Not Per-User

- Undo removes **any** user's last operation
- All users see the same history
- Order is the conflict resolution

### Full Sync on Undo/Redo

Instead of sending "remove operation X", we:
1. Server modifies history
2. Server sends full operation list
3. Clients rebuild canvas

Why? Simpler, correct, no sync issues.

---

## Server as Source of Truth

### Server Assigns IDs

```
Client sends: { tool, color, width, points }
Server adds:  { id: 42, ... }
```

This ensures:
- Unique, ordered operation IDs
- No client can fake IDs
- Consistent ordering across clients

### Server Maintains History

Only the server has the authoritative `operations[]` and `redoStack[]`.
Clients only render what server confirms.

---

## Trade-offs for Simplicity

| Choice | Trade-off |
|--------|-----------|
| Single room | No multi-room logic |
| In-memory state | No database complexity, but no persistence |
| Full sync on undo | More bandwidth, but simpler code |
| Global undo | No per-user tracking needed |
| White eraser strokes | Not true erasure, but simple |
| No CRDT/OT | Order is conflict resolution |

---

## File Responsibilities

### Server

| File | Purpose |
|------|---------|
| `server.js` | Socket.io handlers, event routing |
| `rooms.js` | Room creation, user tracking |
| `drawing-state.js` | Operation history, undo/redo |

### Client

| File | Purpose |
|------|---------|
| `main.js` | App init, toolbar wiring |
| `canvas.js` | Drawing logic, mouse handlers |
| `websocket.js` | Socket.io wrapper |
