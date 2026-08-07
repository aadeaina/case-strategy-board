#!/usr/bin/env node
// Minimal self-hosted Yjs relay for real-time board collaboration.
// No third-party service involved — this process is the entire backend.
// Board state lives in memory for the life of this process; set YPERSISTENCE
// to a directory path (and `npm install y-leveldb`) for durability across restarts.

import { WebSocketServer } from 'ws';
import http from 'http';
import { setupWSConnection } from 'y-websocket/bin/utils';

const host = process.env.HOST || '0.0.0.0';
const port = parseInt(process.env.PORT || '1234', 10);

const server = http.createServer((_req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('case-strategy-board sync server: ok');
});

const wss = new WebSocketServer({ noServer: true });
wss.on('connection', setupWSConnection);

server.on('upgrade', (request, socket, head) => {
  wss.handleUpgrade(request, socket, head, (ws) => {
    wss.emit('connection', ws, request);
  });
});

server.listen(port, host, () => {
  console.log(`[sync-server] listening on ws://${host}:${port}`);
});
