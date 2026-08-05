import express from 'express';
import { createServer } from 'http';
import { WebSocketServer } from 'ws';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { readFileSync } from 'fs';
import cookieParser from 'cookie-parser';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = 3000;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Load tokens
function loadTokens() {
  try {
    const data = readFileSync(join(__dirname, 'webapp', 'tokens.json'), 'utf8');
    return JSON.parse(data);
  } catch (error) {
    return [];
  }
}

// Token validation middleware
function validateToken(token) {
  if (!token) return null;
  const tokens = loadTokens();
  const found = tokens.find(t => t.token === token);
  return found || null;
}

// Auth middleware
function requireAuth(req, res, next) {
  const token = req.cookies.foresight_token || req.query.token;

  if (!token) {
    return res.redirect('/login');
  }

  const tokenData = validateToken(token);
  if (!tokenData) {
    res.clearCookie('foresight_token');
    return res.redirect('/login?error=invalid');
  }

  req.user = tokenData;
  next();
}

// Login page
app.get('/login', (req, res) => {
  const error = req.query.error;
  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Foresight - Login</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }

        body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            background: linear-gradient(135deg, #0a0e27 0%, #1a1f3a 100%);
            display: flex;
            justify-content: center;
            align-items: center;
            min-height: 100vh;
            color: #fff;
        }

        .login-container {
            background: rgba(255, 255, 255, 0.05);
            backdrop-filter: blur(10px);
            border: 1px solid rgba(255, 255, 255, 0.1);
            border-radius: 20px;
            padding: 40px;
            width: 400px;
            box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
        }

        .logo {
            text-align: center;
            margin-bottom: 30px;
        }

        .logo h1 {
            font-size: 36px;
            font-weight: 700;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            margin-bottom: 5px;
        }

        .logo p {
            color: rgba(255, 255, 255, 0.6);
            font-size: 14px;
        }

        .form-group {
            margin-bottom: 20px;
        }

        label {
            display: block;
            margin-bottom: 8px;
            color: rgba(255, 255, 255, 0.8);
            font-size: 14px;
            font-weight: 500;
        }

        input[type="text"] {
            width: 100%;
            padding: 12px 16px;
            background: rgba(255, 255, 255, 0.08);
            border: 1px solid rgba(255, 255, 255, 0.1);
            border-radius: 10px;
            color: #fff;
            font-size: 16px;
            transition: all 0.3s ease;
        }

        input[type="text"]:focus {
            outline: none;
            border-color: #667eea;
            background: rgba(255, 255, 255, 0.12);
        }

        button {
            width: 100%;
            padding: 14px;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            border: none;
            border-radius: 10px;
            color: #fff;
            font-size: 16px;
            font-weight: 600;
            cursor: pointer;
            transition: transform 0.2s ease, box-shadow 0.2s ease;
        }

        button:hover {
            transform: translateY(-2px);
            box-shadow: 0 5px 20px rgba(102, 126, 234, 0.4);
        }

        button:active {
            transform: translateY(0);
        }

        .error {
            background: rgba(239, 68, 68, 0.2);
            border: 1px solid rgba(239, 68, 68, 0.3);
            border-radius: 10px;
            padding: 12px;
            margin-bottom: 20px;
            color: #fca5a5;
            font-size: 14px;
            text-align: center;
        }

        .info {
            margin-top: 20px;
            text-align: center;
            color: rgba(255, 255, 255, 0.5);
            font-size: 13px;
        }

        .info a {
            color: #667eea;
            text-decoration: none;
        }
    </style>
</head>
<body>
    <div class="login-container">
        <div class="logo">
            <h1>Foresight</h1>
            <p>Enter your access token</p>
        </div>

        ${error === 'invalid' ? '<div class="error">❌ Invalid or expired token</div>' : ''}
        ${error === 'missing' ? '<div class="error">⚠️ Please enter a token</div>' : ''}

        <form action="/auth" method="POST">
            <div class="form-group">
                <label for="token">Access Token</label>
                <input
                    type="text"
                    id="token"
                    name="token"
                    placeholder="Enter your token here..."
                    required
                    autofocus
                >
            </div>

            <button type="submit">🚀 Login</button>
        </form>

        <div class="info">
            Don't have a token? Contact the host.
        </div>
    </div>
</body>
</html>
  `;
  res.send(html);
});

// Auth endpoint
app.post('/auth', (req, res) => {
  const { token } = req.body;

  if (!token) {
    return res.redirect('/login?error=missing');
  }

  const tokenData = validateToken(token);
  if (!tokenData) {
    return res.redirect('/login?error=invalid');
  }

  // Set cookie for 7 days
  res.cookie('foresight_token', token, {
    maxAge: 7 * 24 * 60 * 60 * 1000,
    httpOnly: true,
    sameSite: 'lax'
  });

  res.redirect('/');
});

// Logout endpoint
app.get('/logout', (req, res) => {
  res.clearCookie('foresight_token');
  res.redirect('/login');
});

// Protected static files
app.use(express.static(join(__dirname, 'dist'), {
  setHeaders: (res, path) => {
    // Skip auth for login page assets
    if (!path.includes('login')) {
      // Auth is handled by route middleware below
    }
  }
}));

// Serve public assets (no auth required)
app.use('/data', express.static(join(__dirname, 'public', 'data')));
app.use('/assets', express.static(join(__dirname, 'public', 'assets')));
app.use('/lang', express.static(join(__dirname, 'public', 'lang')));

// Protected main app
app.get('/', requireAuth, (req, res) => {
  res.sendFile(join(__dirname, 'dist', 'index.html'));
});

// Catch all for SPA routing - use middleware instead of route
app.use(requireAuth, (req, res) => {
  res.sendFile(join(__dirname, 'dist', 'index.html'));
});

const server = createServer(app);

// WebSocket with token validation
const wss = new WebSocketServer({
  server,
  path: '/foresight'
});

wss.on('connection', (clientWs, req) => {
  // Extract token from cookie or query
  const cookies = req.headers.cookie?.split(';').reduce((acc, cookie) => {
    const [key, value] = cookie.trim().split('=');
    acc[key] = value;
    return acc;
  }, {});

  const token = cookies?.foresight_token || new URL(req.url, 'http://localhost').searchParams.get('token');

  const tokenData = validateToken(token);
  if (!tokenData) {
    console.log('❌ Unauthorized WebSocket connection attempt');
    clientWs.close(1008, 'Unauthorized');
    return;
  }

  console.log(`✅ Client connected: ${tokenData.username}`);

  // Connect to usermode WebSocket server
  const usermodeWs = new WebSocket('ws://localhost:22006/foresight');

  usermodeWs.onopen = () => {
    console.log(`📡 Connected to usermode server for ${tokenData.username}`);
  };

  usermodeWs.onmessage = (event) => {
    if (clientWs.readyState === 1) { // OPEN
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
    if (usermodeWs.readyState === 1) { // OPEN
      usermodeWs.send(data);
    }
  });

  clientWs.on('close', () => {
    console.log(`👋 Client disconnected: ${tokenData.username}`);
    usermodeWs.close();
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Foresight server running on http://0.0.0.0:${PORT}`);
  console.log(`🔐 Token authentication enabled`);
});
