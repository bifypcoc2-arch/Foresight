import { WebSocketServer } from "ws";
import http from "http";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

console.log("Starting combined server...");

const port = 22006;
const app = express();

// Serve static files from dist
app.use(express.static(path.join(__dirname, 'dist')));

const server = http.createServer(app);

// WebSocket server
const web_socket_server = new WebSocketServer({
  server: server,
  path: "/cs2_webradar"
});

web_socket_server.on("connection", (web_socket, request) => {
  const client_address = request.socket.remoteAddress.replace("::ffff:", "");
  console.info(`${client_address} connected`);

  web_socket.on("message", (message) => {
    web_socket_server.clients.forEach((client) => {
      client.send(message);
    });
  });

  web_socket.on("close", () => {
    console.info(`${client_address} disconnected`);
  });

  web_socket.on("error", (error) => {
    console.error(error);
  });
});

server.listen(port, '0.0.0.0', () => {
  console.info(`Server listening on port ${port}`);
  console.info(`HTTP: http://localhost:${port}`);
  console.info(`WebSocket: ws://localhost:${port}/cs2_webradar`);
});
