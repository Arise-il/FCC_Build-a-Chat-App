import http from 'http';
import fs from 'fs';
import WebSocket, { WebSocketServer } from 'ws';

const PORT = 3001;

const server = http.createServer((req, res) => {
    const isScript = new URL(req.url, 'http://localhost').pathname === '/script.js';
    const filePath = isScript ? './public/script.js' : './public/index.html';
    fs.readFile(filePath, 'utf8', (err, data) => {
        if (err) {
            res.writeHead(500, { 'Content-Type': 'text/plain' });
            res.end('Error reading file');
            return;
        }
        res.writeHead(200, {
            'Content-Type': isScript ? 'application/javascript' : 'text/html',
        });
        res.end(data);
    });
});

const wss = new WebSocketServer({ server });

function broadcast(data, excludeSocket = null) {
    const payload = JSON.stringify(data);
    wss.clients.forEach((client) => {
        if (client !== excludeSocket && client.readyState === WebSocket.OPEN) {
            client.send(payload);
        }
    });
}

wss.on('connection', (socket, req) => {
    const username = new URL(req.url, 'http://localhost').searchParams.get('username');
    socket.username = username;

    if (socket.username) {
        broadcast({ type: 'system', text: `${socket.username} joined` });
    }

    socket.on('message', (message) => {
        try {
            const { username: msgUser, text } = JSON.parse(message);
            const sender = typeof msgUser === 'string' ? msgUser : socket.username;

            if (typeof sender !== 'string' || typeof text !== 'string') {
                return;
            }

            broadcast({
                type: 'chat',
                username: sender,
                text,
            });
        } catch (err) {
            console.error('Invalid JSON message:', err);
        }
    });

    socket.on('close', () => {
        if (!socket.username) return;

        broadcast({ type: 'system', text: `${socket.username} left` }, socket);
    });
});

server.listen(PORT, () => {
    console.log(`Chat server running at http://localhost:${PORT}`);
});