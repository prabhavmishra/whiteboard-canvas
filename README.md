# Real-Time Collaborative Canvas

This is a minimal implementation of a real-time drawing app for the coding assignment. I kept things strict to the requirements: vanilla JavaScript, no frontend frameworks, and a simple Node.js + Socket.io backend.

The simplified approach helps keep the code readable and the logic easy to follow—especially the "undo/redo" system, which relies on replaying history rather than saving pixel data.

## Quick Start

1. Install dependencies:
   ```bash
   npm install
   ```

2. Run the server:
   ```bash
   npm start
   ```

3. Open `http://localhost:3000` in a few different tabs to test it out.

## What's Implemented

- **Real-time Drawing**: You can see strokes from other users as they happen.
- **Global Undo/Redo**: If anyone hits undo, it updates the state for everyone (since we're sharing a single "room").
- **Tools**: Brush, Eraser, Color Picker, and Stroke Width.
- **Cursors**: You can see where other users are hovering.

## How it Works (Briefly)

I used a **two-canvas strategy**:
1. **Live Canvas**: Where the current stroke is drawn while the mouse is down.
2. **Base Canvas**: Where confirmed strokes are painted after the mouse is lifted.

This separates the temporary rendering from the committed state, which makes the "draw:progress" events much smoother to handle.

The server is the source of truth. It stores a list of operations (not an image), and clients just replay those operations to sync up.

## Notes / Trade-offs

- **No Persistence**: If you restart the server, the drawing is gone. It's all in-memory.
- **Eraser**: It's technically just painting white strokes over the canvas. Simple but effective for this demo.
- **Scaling**: I didn't add complex responsiveness for mobile since the focus was on the sync logic.

Took about 2-3 hours to put this together. Let me know if you have any questions about the architecture!
