require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
const server = http.createServer(app);

const PORT = process.env.PORT || 3001;

// CORS — liste blanche explicite
const ALLOWED_ORIGINS = (process.env.CORS_ORIGINS || 'http://localhost:5173').split(',').map(o => o.trim());

app.use(cors({ origin: ALLOWED_ORIGINS, credentials: true }));
app.use(express.json());

// ─── Socket.IO ────────────────────────────────────────────────────────────────
const io = new Server(server, {
  cors: {
    origin: ALLOWED_ORIGINS,
    methods: ['GET', 'POST'],
    credentials: true,
  },
  transports: ['websocket', 'polling'],
});

// Namespace Bureau Digital
const bureauNsp = io.of('/bureau-digital');

// Vérification token interne (shared secret entre backend et ce serveur)
bureauNsp.use((socket, next) => {
  const token = socket.handshake.auth?.token || socket.handshake.headers?.['x-internal-token'];
  if (token !== process.env.SOCKET_INTERNAL_SECRET) {
    // En développement on laisse passer si pas de secret configuré
    if (!process.env.SOCKET_INTERNAL_SECRET) return next();
    return next(new Error('Unauthorized'));
  }
  next();
});

bureauNsp.on('connection', (socket) => {
  console.log(`[bureau-digital] Client connecté: ${socket.id}`);

  // Rejoindre une room par agentId pour les updates ciblées
  socket.on('join:agent', (agentId) => {
    socket.join(`agent:${agentId}`);
    console.log(`[bureau-digital] ${socket.id} a rejoint room agent:${agentId}`);
  });

  // Écouter les updates depuis le backend (émis via HTTP POST /emit)
  socket.on('disconnect', () => {
    console.log(`[bureau-digital] Client déconnecté: ${socket.id}`);
  });
});

// ─── Routes HTTP (appelées par le backend Vercel) ────────────────────────────

// POST /emit/agent-status — Backend notifie un changement de statut agent
app.post('/emit/agent-status', verifyInternalToken, (req, res) => {
  const { agentId, status, currentTask } = req.body;
  if (!agentId) return res.status(400).json({ message: 'agentId requis' });

  bureauNsp.emit('agent:status_changed', { agentId, status, currentTask, timestamp: new Date().toISOString() });
  bureauNsp.to(`agent:${agentId}`).emit('agent:status_changed', { agentId, status, currentTask, timestamp: new Date().toISOString() });

  console.log(`[emit] agent:status_changed → agentId=${agentId}, status=${status}`);
  res.json({ ok: true });
});

// POST /emit/agent-task — Backend notifie une mise à jour de tâche agent
app.post('/emit/agent-task', verifyInternalToken, (req, res) => {
  const { agentId, currentTask } = req.body;
  if (!agentId) return res.status(400).json({ message: 'agentId requis' });

  bureauNsp.emit('agent:task_updated', { agentId, currentTask, timestamp: new Date().toISOString() });
  bureauNsp.to(`agent:${agentId}`).emit('agent:task_updated', { agentId, currentTask, timestamp: new Date().toISOString() });

  console.log(`[emit] agent:task_updated → agentId=${agentId}`);
  res.json({ ok: true });
});

// POST /emit/agent-skill — Backend notifie un changement de skill
app.post('/emit/agent-skill', verifyInternalToken, (req, res) => {
  const { agentId, skill, action } = req.body;
  if (!agentId) return res.status(400).json({ message: 'agentId requis' });

  bureauNsp.emit('agent:skill_updated', { agentId, skill, action, timestamp: new Date().toISOString() });
  bureauNsp.to(`agent:${agentId}`).emit('agent:skill_updated', { agentId, skill, action, timestamp: new Date().toISOString() });

  console.log(`[emit] agent:skill_updated → agentId=${agentId}, action=${action}`);
  res.json({ ok: true });
});

// GET /health — Healthcheck Render
app.get('/health', (req, res) => {
  res.json({ status: 'ok', clients: bureauNsp.sockets.size, timestamp: new Date().toISOString() });
});

// ─── Middleware vérification token interne ────────────────────────────────────
function verifyInternalToken(req, res, next) {
  const token = req.headers['x-internal-token'];
  if (!process.env.SOCKET_INTERNAL_SECRET) return next(); // dev mode
  if (token !== process.env.SOCKET_INTERNAL_SECRET) {
    return res.status(401).json({ message: 'Token interne invalide' });
  }
  next();
}

// ─── Démarrage ────────────────────────────────────────────────────────────────
server.listen(PORT, () => {
  console.log(`✅ FaytekAI Socket.IO démarré sur le port ${PORT}`);
  console.log(`   Namespace : /bureau-digital`);
  console.log(`   Origins autorisées : ${ALLOWED_ORIGINS.join(', ')}`);
});
