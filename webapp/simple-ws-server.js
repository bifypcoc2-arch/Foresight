import { WebSocketServer } from "ws";
import http from "http";

console.log("Starting simple WebSocket server for ForesightLauncher...");

const port = 22006;
const server = http.createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', clients: wss.clients.size }));
  } else {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not Found');
  }
});

// WebSocket server on /foresight path (without session ID requirement)
const wss = new WebSocketServer({
  server: server,
  path: "/foresight",
  verifyClient: (info) => {
    console.log(`[${new Date().toISOString()}] Connection attempt from ${info.req.socket.remoteAddress}:${info.req.socket.remotePort}`);
    console.log(`  - Origin: ${info.origin || 'none'}`);
    console.log(`  - Path: ${info.req.url}`);
    console.log(`  - Upgrade: ${info.req.headers.upgrade}`);
    return true; // Accept all connections
  }
});

wss.on("connection", (ws, request) => {
  const client_address = request.socket.remoteAddress?.replace("::ffff:", "") || "unknown";
  console.info(`[${new Date().toISOString()}] ${client_address} connected (Total clients: ${wss.clients.size})`);

  ws.on("message", (message) => {
    // Broadcast to all connected clients
    wss.clients.forEach((client) => {
      if (client.readyState === 1) { // WebSocket.OPEN
        client.send(message);
      }
    });
  });

  ws.on("close", () => {
    console.info(`[${new Date().toISOString()}] ${client_address} disconnected (Total clients: ${wss.clients.size})`);
  });

  ws.on("error", (error) => {
    console.error(`[${new Date().toISOString()}] WebSocket error from ${client_address}:`, error.message);
  });
});

server.listen(port, '0.0.0.0', () => {
  console.info(`===========================================`);
  console.info(`Simple WebSocket server running`);
  console.info(`Port: ${port}`);
  console.info(`Path: /foresight`);
  console.info(`URL: ws://localhost:${port}/foresight`);
  console.info(`Health check: http://localhost:${port}/health`);
  console.info(`===========================================`);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.info('\nShutting down server...');
  wss.clients.forEach((client) => {
    client.close(1000, 'Server shutdown');
  });
  server.close(() => {
    console.info('Server closed');
    process.exit(0);
  });
});
