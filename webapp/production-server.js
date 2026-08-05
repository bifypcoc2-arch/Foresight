import express from 'express';
import { createServer } from 'http';
import { WebSocketServer } from 'ws';
import WebSocket from 'ws';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = 3000;

// Serve static files from dist
app.use(express.static(join(__dirname, 'dist')));

// Serve public assets
app.use('/data', express.static(join(__dirname, 'public/data')));
app.use('/assets', express.static(join(__dirname, 'public/assets')));
app.use('/lang', express.static(join(__dirname, 'public/lang')));

// Fallback to index.html for SPA - use middleware instead of route
app.use((req, res) => {
  res.sendFile(join(__dirname, 'dist', 'index.html'));
});

const server = createServer(app);

// WebSocket proxy to usermode
const wss = new WebSocketServer({
  server,
  path: '/foresight'
});

wss.on('connection', (clientWs) => {
  console.log('Client connected to proxy');

  // Connect to usermode WebSocket server
  const usermodeWs = new WebSocket('ws://localhost:22006/foresight');

  usermodeWs.onopen = () => {
    console.log('Connected to usermode server');
  };

  usermodeWs.onmessage = (event) => {
    if (clientWs.readyState === WebSocket.OPEN) {
      clientWs.send(event.data);
    }
  };

  usermodeWs.onerror = (error) => {
    console.error('Usermode connection error:', error);
  };

  usermodeWs.onclose = () => {
    console.log('Usermode disconnected');
    clientWs.close();
  };

  clientWs.on('message', (data) => {
    if (usermodeWs.readyState === WebSocket.OPEN) {
      usermodeWs.send(data);
    }
  });

  clientWs.on('close', () => {
    console.log('Client disconnected');
    usermodeWs.close();
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Production server running on http://0.0.0.0:${PORT}`);
});
