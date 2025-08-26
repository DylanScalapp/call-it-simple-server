// server.js
const express = require("express");
const http = require("http");
const WebSocket = require("ws");

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

/** rooms: Map<roomId, Set<ws>> */
const rooms = new Map();

function joinRoom(room, socket) {
  if (!rooms.has(room)) rooms.set(room, new Set());
  rooms.get(room).add(socket);
  socket.roomId = room;
}

function leaveRoom(socket) {
  const room = socket.roomId;
  if (!room) return;
  const set = rooms.get(room);
  if (set) {
    set.delete(socket);
    for (const client of set) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify({ room, type: "peer-left" }));
      }
    }
    if (set.size === 0) rooms.delete(room);
  }
  socket.roomId = null;
}

wss.on("connection", (ws) => {
  ws.on("message", (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    const { room, type } = msg;
    if (!room) return;

    if (type === "join") {
      joinRoom(room, ws);
      return;
    }

    if (!rooms.has(room)) return;

    for (const client of rooms.get(room)) {
      if (client !== ws && client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify(msg));
      }
    }

    if (type === "leave") {
      leaveRoom(ws);
    }
  });

  ws.on("close", () => leaveRoom(ws));
});

app.get("/", (req, res) => {
  res.send("WebRTC signaling server is running 🚀");
});

const PORT = process.env.PORT || 10000;
server.listen(PORT, () => {
  console.log(`Server running on https://localhost:${PORT}`);
});
