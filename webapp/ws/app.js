import { timingSafeEqual } from "node:crypto";
import http from "node:http";
import { WebSocket, WebSocketServer } from "ws";

const PORT = Number(process.env.WS_PORT || 22006);
const HOST = process.env.WS_HOST || "0.0.0.0";
const INGEST_SECRET = process.env.RADAR_INGEST_SECRET || "";
const APP_URL = (process.env.FORESIGHT_APP_URL || "").replace(/\/$/, "");
const ALLOWED_ORIGINS = new Set(
  (process.env.ALLOWED_ORIGINS || "http://localhost:3000")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
);
const SESSION_ID_PATTERN = /^[A-Z2-9]{8}$/;
const MAX_MESSAGES_PER_SECOND = 120;
const PERSIST_INTERVAL_MS = 250;

if (!INGEST_SECRET) {
  console.error("RADAR_INGEST_SECRET is required");
  process.exit(1);
}

const rooms = new Map();
const websocketServer = new WebSocketServer({
  noServer: true,
  perMessageDeflate: false,
  clientTracking: false,
  maxPayload: 256 * 1024,
});

function safeEqual(received, expected) {
  const receivedBuffer = Buffer.from(received || "");
  const expectedBuffer = Buffer.from(expected || "");
  return (
    receivedBuffer.length === expectedBuffer.length &&
    timingSafeEqual(receivedBuffer, expectedBuffer)
  );
}

function getRoom(sessionId) {
  let room = rooms.get(sessionId);
  if (!room) {
    room = {
      producer: null,
      viewers: new Set(),
      latestSnapshot: null,
      pendingSnapshot: null,
      persistTimer: null,
    };
    rooms.set(sessionId, room);
  }
  return room;
}

function removeEmptyRoom(sessionId) {
  const room = rooms.get(sessionId);
  if (!room || room.producer || room.viewers.size > 0) return;
  if (room.persistTimer) clearTimeout(room.persistTimer);
  rooms.delete(sessionId);
}

function sendJson(socket, payload) {
  if (socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(payload));
  }
}

function broadcastToViewers(room, payload) {
  for (const viewer of room.viewers) {
    if (viewer.readyState === WebSocket.OPEN) viewer.send(payload);
  }
}

function schedulePersistence(sessionId, room, snapshot) {
  if (!APP_URL) return;
  room.pendingSnapshot = snapshot;
  if (room.persistTimer) return;

  room.persistTimer = setTimeout(async () => {
    room.persistTimer = null;
    const pendingSnapshot = room.pendingSnapshot;
    room.pendingSnapshot = null;

    try {
      const response = await fetch(
        `${APP_URL}/api/radar/sessions/${sessionId}`,
        {
          method: "PATCH",
          headers: {
            "content-type": "application/json",
            "x-radar-secret": INGEST_SECRET,
          },
          body: JSON.stringify({ snapshot: pendingSnapshot, status: "live" }),
          signal: AbortSignal.timeout(2_000),
        },
      );

      if (!response.ok) {
        console.warn(`Session ${sessionId}: API returned ${response.status}`);
      }
    } catch (error) {
      console.warn(
        `Session ${sessionId}: snapshot persistence failed`,
        error.message,
      );
    }
  }, PERSIST_INTERVAL_MS);
}

function parseUpgradeRequest(request) {
  const url = new URL(
    request.url || "/",
    ["http:", "", request.headers.host || "localhost"].join("/"),
  );
  const match = url.pathname.match(/^\/foresight\/([A-Z2-9]{8})$/);
  if (!match) return { error: "Invalid WebSocket path" };

  const sessionId = match[1];
  const role = url.searchParams.get("role") || "viewer";
  if (role !== "viewer" && role !== "producer")
    return { error: "Invalid role" };

  if (!SESSION_ID_PATTERN.test(sessionId))
    return { error: "Invalid session ID" };

  if (role === "producer") {
    const bearer =
      request.headers.authorization?.replace(/^Bearer\s+/i, "") || "";
    const token =
      request.headers["x-radar-secret"] ||
      url.searchParams.get("token") ||
      bearer;
    if (typeof token !== "string" || !safeEqual(token, INGEST_SECRET)) {
      return { error: "Unauthorized producer", status: 401 };
    }
  }

  if (role === "viewer") {
    const origin = request.headers.origin;
    if (origin && ALLOWED_ORIGINS.size > 0 && !ALLOWED_ORIGINS.has(origin)) {
      return { error: "Origin is not allowed", status: 403 };
    }
  }

  return { sessionId, role };
}

function rejectUpgrade(socket, status, message) {
  socket.write(
    `HTTP/1.1 ${status} ${message}\r\nConnection: close\r\nContent-Type: text/plain\r\nContent-Length: ${Buffer.byteLength(message)}\r\n\r\n${message}`,
  );
  socket.destroy();
}

const server = http.createServer((request, response) => {
  if (request.method === "GET" && request.url === "/health") {
    const viewerCount = [...rooms.values()].reduce(
      (total, room) => total + room.viewers.size,
      0,
    );
    response.writeHead(200, {
      "content-type": "application/json; charset=utf-8",
    });
    response.end(
      JSON.stringify({
        status: "ok",
        rooms: rooms.size,
        producers: [...rooms.values()].filter((room) => room.producer).length,
        viewers: viewerCount,
      }),
    );
    return;
  }

  response.writeHead(404, {
    "content-type": "application/json; charset=utf-8",
  });
  response.end(JSON.stringify({ error: "Not found" }));
});

server.on("connection", (socket) => {
  socket.setNoDelay(true);
  socket.setKeepAlive(true, 30_000);
});

server.on("upgrade", (request, socket, head) => {
  const connection = parseUpgradeRequest(request);
  if (connection.error) {
    rejectUpgrade(socket, connection.status || 400, connection.error);
    return;
  }

  websocketServer.handleUpgrade(request, socket, head, (websocket) => {
    websocketServer.emit("connection", websocket, request, connection);
  });
});

websocketServer.on("connection", (socket, request, connection) => {
  const { role, sessionId } = connection;
  const room = getRoom(sessionId);
  const address =
    request.socket.remoteAddress?.replace("::ffff:", "") || "unknown";

  socket.isAlive = true;
  socket.role = role;
  socket.sessionId = sessionId;
  socket.messageWindowStartedAt = Date.now();
  socket.messageCount = 0;

  if (role === "producer") {
    if (room.producer && room.producer.readyState === WebSocket.OPEN) {
      room.producer.close(4009, "Replaced by a new producer");
    }
    room.producer = socket;
    broadcastToViewers(
      room,
      JSON.stringify({ type: "source_status", status: "online" }),
    );
  } else {
    room.viewers.add(socket);
    sendJson(socket, {
      type: "session_status",
      sessionId,
      source:
        room.producer?.readyState === WebSocket.OPEN ? "online" : "offline",
    });
    if (room.latestSnapshot) socket.send(room.latestSnapshot);
  }

  console.info(`${address} connected as ${role} to ${sessionId}`);

  socket.on("pong", () => {
    socket.isAlive = true;
  });

  socket.on("message", (data, isBinary) => {
    if (role !== "producer") {
      socket.close(1008, "Viewer connections are read-only");
      return;
    }

    const now = Date.now();
    if (now - socket.messageWindowStartedAt >= 1_000) {
      socket.messageWindowStartedAt = now;
      socket.messageCount = 0;
    }
    socket.messageCount += 1;
    if (socket.messageCount > MAX_MESSAGES_PER_SECOND) {
      socket.close(1008, "Message rate exceeded");
      return;
    }

    if (isBinary) {
      socket.close(1003, "Binary snapshots are not supported");
      return;
    }

    const text = data.toString("utf8");
    let snapshot;
    try {
      snapshot = JSON.parse(text);
    } catch {
      socket.close(1007, "Snapshot must be valid JSON");
      return;
    }

    if (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot)) {
      socket.close(1007, "Snapshot must be a JSON object");
      return;
    }

    room.latestSnapshot = text;
    broadcastToViewers(room, text);
    schedulePersistence(sessionId, room, snapshot);
  });

  socket.on("close", () => {
    if (role === "producer" && room.producer === socket) {
      room.producer = null;
      broadcastToViewers(
        room,
        JSON.stringify({ type: "source_status", status: "offline" }),
      );
    } else {
      room.viewers.delete(socket);
    }
    removeEmptyRoom(sessionId);
    console.info(`${address} disconnected from ${sessionId}`);
  });

  socket.on("error", (error) => {
    console.error(`Session ${sessionId}: WebSocket error`, error.message);
  });
});

const heartbeat = setInterval(() => {
  for (const room of rooms.values()) {
    const clients = room.producer
      ? [room.producer, ...room.viewers]
      : [...room.viewers];
    for (const socket of clients) {
      if (!socket.isAlive) {
        socket.terminate();
        continue;
      }
      socket.isAlive = false;
      socket.ping();
    }
  }
}, 30_000);

function shutdown(signal) {
  console.info(`${signal} received, shutting down`);
  clearInterval(heartbeat);
  for (const room of rooms.values()) {
    if (room.producer) room.producer.close(1001, "Server shutdown");
    for (const viewer of room.viewers) viewer.close(1001, "Server shutdown");
  }
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5_000).unref();
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

server.listen(PORT, HOST, () => {
  console.info(
    `Foresight realtime gateway listening on ws://${HOST}:${PORT}/foresight/{sessionId}`,
  );
});
