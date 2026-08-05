import { WebSocketServer } from "ws";
import http from "http";

console.log("web_server started")

const port = 22006;
const server = http.createServer();

// Enable TCP_NODELAY for minimal latency
server.on('connection', (socket) => {
    socket.setNoDelay(true);
    socket.setKeepAlive(true, 30000);
});

const web_socket_server = new WebSocketServer({
    server: server,
    path: "/foresight",
    perMessageDeflate: false, // Disable compression for lower latency
    clientTracking: true,
    maxPayload: 100 * 1024 * 1024 // 100MB max payload
});

web_socket_server.on("connection", (web_socket, request) => {
    const client_address = request.socket.remoteAddress.replace("::ffff:", "");
    console.info(`${client_address} connected`);

    // Optimize socket for minimal latency
    web_socket._socket.setNoDelay(true);
    web_socket._socket.setKeepAlive(true, 30000);

    // Pre-allocate buffer for better performance
    let messageBuffer = [];
    let sendInProgress = false;

    const flushBuffer = () => {
        if (sendInProgress || messageBuffer.length === 0) return;

        sendInProgress = true;
        const message = messageBuffer.shift();

        web_socket_server.clients.forEach((client) => {
            if (client.readyState === 1) { // OPEN
                client.send(message, { binary: typeof message !== 'string' }, (err) => {
                    if (err) console.error('Send error:', err);
                });
            }
        });

        sendInProgress = false;
        if (messageBuffer.length > 0) {
            setImmediate(flushBuffer);
        }
    };

    web_socket.on("message", (message) => {
        // Immediate broadcast without buffering for lowest latency
        web_socket_server.clients.forEach((client) => {
            if (client.readyState === 1 && client !== web_socket) {
                client.send(message, { binary: Buffer.isBuffer(message) });
            }
        });
    });

    web_socket.on("close", () => {
        console.info(`${client_address} disconnected \n`);
        messageBuffer = [];
    });

    web_socket.on("error", (error) => {
        console.error(error);
    });
});

server.listen(port, "0.0.0.0");
console.info(`listening on port '${port}'`);