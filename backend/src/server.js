/**
 * SmartAccess Backend — Main Server Entry Point
 * Express REST API + WebSocket server + MongoDB
 */
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const http = require('http');
const mongoose = require('mongoose');

// Import modules
const wsManager = require('./websocket/wsManager');
const deviceManager = require('./services/deviceManager');
const authRoutes = require('./routes/auth');
const accessRoutes = require('./routes/access');
const logRoutes = require('./routes/logs');

const app = express();
const server = http.createServer(app);

// ──────────────────────────────────────────────
// Middleware
// ──────────────────────────────────────────────
app.use(cors({
  origin: ['http://localhost:3000', 'http://localhost:3002', 'http://localhost:5173'],
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Request logging middleware
app.use((req, res, next) => {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] ${req.method} ${req.path}`);
  next();
});

// ──────────────────────────────────────────────
// Routes
// ──────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/access', accessRoutes);
app.use('/api/logs', logRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    data: {
      service: 'SmartAccess Backend',
      status: 'operational',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
      ws: wsManager.getStats()
    }
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: `Route ${req.method} ${req.path} not found.`
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('[SERVER] Unhandled error:', err);
  res.status(500).json({
    success: false,
    error: 'Internal server error.'
  });
});

// ──────────────────────────────────────────────
// Database Connection + Server Start
// ──────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/smartaccess';

async function startServer() {
  try {
    // Connect to MongoDB
    await mongoose.connect(MONGODB_URI);
    console.log('[DB] Connected to MongoDB');

    // Initialize device states
    await deviceManager.initializeDevices();

    // Initialize WebSocket on the same HTTP server
    wsManager.initialize(server);

    // Start listening on 0.0.0.0 to allow LAN WiFi connections from the Android app
    server.listen(PORT, '0.0.0.0', () => {
      console.log(`\n${'═'.repeat(50)}`);
      console.log(`  SmartAccess Backend Server`);
      console.log(`${'═'.repeat(50)}`);
      console.log(`  REST API:    http://localhost:${PORT}`);
      console.log(`  WebSocket:   ws://localhost:${PORT}`);
      console.log(`  MongoDB:     ${MONGODB_URI}`);
      console.log(`  Environment: ${process.env.NODE_ENV || 'development'}`);
      console.log(`${'═'.repeat(50)}\n`);
    });
  } catch (error) {
    console.error('[SERVER] Failed to start:', error);
    process.exit(1);
  }
}

// Handle graceful shutdown
process.on('SIGTERM', async () => {
  console.log('[SERVER] SIGTERM received. Shutting down gracefully...');
  await mongoose.disconnect();
  server.close();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('[SERVER] SIGINT received. Shutting down...');
  await mongoose.disconnect();
  server.close();
  process.exit(0);
});

startServer();
