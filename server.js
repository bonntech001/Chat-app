const express = require("express");
const http = require("http");
const path = require("path");
const { randomUUID } = require("crypto");
const { WebSocket, WebSocketServer } = require("ws");

const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || "0.0.0.0";
const MAX_HISTORY = 100;

const app = express();
app.use(express.static(path.join(__dirname, "public")));
app.get("/health", (_request, response) => {
  response.json({ status: "ok" });
});

const server = http.createServer(app);
const wss = new WebSocketServer({ server });

const rooms = new Map();

function getRoom(roomCode) {
  if (!rooms.has(roomCode)) {
    rooms.set(roomCode, {
      users: new Map(),
      history: []
    });
  }

  return rooms.get(roomCode);
}

function roomSnapshot(roomCode) {
  const room = getRoom(roomCode);

  return {
    roomCode,
    onlineUsers: Array.from(room.users.values()).map((user) => ({
      id: user.id,
      username: user.username
    }))
  };
}

function send(socket, payload) {
  if (socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(payload));
  }
}

function broadcast(roomCode, payload, exceptSocket = null) {
  const room = getRoom(roomCode);

  for (const user of room.users.values()) {
    if (user.socket !== exceptSocket) {
      send(user.socket, payload);
    }
  }
}

function leaveRoom(socket) {
  const { roomCode, userId } = socket.session || {};

  if (!roomCode || !userId || !rooms.has(roomCode)) {
    return;
  }

  const room = rooms.get(roomCode);
  const user = room.users.get(userId);
  room.users.delete(userId);

  if (user) {
    broadcast(roomCode, {
      type: "status",
      status: "offline",
      user: {
        id: user.id,
        username: user.username
      },
      timestamp: new Date().toISOString(),
      snapshot: roomSnapshot(roomCode)
    });
  }

  if (room.users.size === 0) {
    // Keep short history during the process lifetime, then clean empty rooms later.
    setTimeout(() => {
      const latest = rooms.get(roomCode);
      if (latest && latest.users.size === 0) {
        rooms.delete(roomCode);
      }
    }, 10 * 60 * 1000);
  }
}

function normalizeText(value, maxLength) {
  return String(value || "").trim().slice(0, maxLength);
}

wss.on("connection", (socket) => {
  socket.on("message", (rawMessage) => {
    let payload;

    try {
      payload = JSON.parse(rawMessage);
    } catch {
      send(socket, {
        type: "error",
        message: "Invalid message format."
      });
      return;
    }

    if (payload.type === "join") {
      const username = normalizeText(payload.username, 24);
      const roomCode = normalizeText(payload.roomCode, 32).toUpperCase();

      if (!username || !roomCode) {
        send(socket, {
          type: "error",
          message: "Username and room code are required."
        });
        return;
      }

      const room = getRoom(roomCode);

      if (room.users.size >= 2 && !socket.session) {
        send(socket, {
          type: "room-full",
          message: "This room already has two active users."
        });
        return;
      }

      if (socket.session) {
        leaveRoom(socket);
      }

      const userId = randomUUID();
      socket.session = { userId, username, roomCode };
      room.users.set(userId, { id: userId, username, socket });

      send(socket, {
        type: "joined",
        user: { id: userId, username },
        roomCode,
        history: room.history,
        snapshot: roomSnapshot(roomCode)
      });

      broadcast(
        roomCode,
        {
          type: "status",
          status: "online",
          user: { id: userId, username },
          timestamp: new Date().toISOString(),
          snapshot: roomSnapshot(roomCode)
        },
        socket
      );
      return;
    }

    if (!socket.session) {
      send(socket, {
        type: "error",
        message: "Join a room before sending messages."
      });
      return;
    }

    if (payload.type === "chat") {
      const messageText = normalizeText(payload.text, 1000);

      if (!messageText) {
        return;
      }

      const { roomCode, userId, username } = socket.session;
      const message = {
        id: randomUUID(),
        type: "chat",
        text: messageText,
        senderId: userId,
        senderName: username,
        timestamp: new Date().toISOString()
      };
      const room = getRoom(roomCode);

      room.history.push(message);
      if (room.history.length > MAX_HISTORY) {
        room.history.shift();
      }

      broadcast(roomCode, message);
      return;
    }

    if (payload.type === "typing") {
      const { roomCode, userId, username } = socket.session;
      broadcast(
        roomCode,
        {
          type: "typing",
          senderId: userId,
          senderName: username,
          isTyping: Boolean(payload.isTyping)
        },
        socket
      );
    }
  });

  socket.on("close", () => leaveRoom(socket));
  socket.on("error", () => leaveRoom(socket));
});

server.listen(PORT, HOST, () => {
  console.log(`Chat server listening on ${HOST}:${PORT}`);
});
