/**
 * WebSocket Manager — Singleton for managing WS connections
 * Broadcasts real-time device state updates, logs, and alerts to all clients
 */
const WebSocket = require('ws');

class WebSocketManager {
  constructor() {
    this.wss = null;
    this.clients = new Map(); // clientId -> { ws, userId, role, type }
  }

  /**
   * Initialize the WebSocket server
   */
  initialize(server) {
    this.wss = new WebSocket.Server({ server });

    this.wss.on('connection', (ws, req) => {
      const clientId = `client_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

      this.clients.set(clientId, {
        ws,
        userId: null,
        role: null,
        type: 'unknown', // 'mobile', 'twin', 'admin'
        connectedAt: new Date()
      });

      console.log(`[WS] Client connected: ${clientId} | Total: ${this.clients.size}`);

      // Send welcome message
      this.sendToClient(clientId, {
        type: 'connection',
        payload: {
          clientId,
          message: 'Connected to SmartAccess WebSocket',
          timestamp: new Date().toISOString()
        }
      });

      // Handle incoming messages
      ws.on('message', (data) => {
        try {
          const message = JSON.parse(data.toString());
          this.handleMessage(clientId, message);
        } catch (err) {
          console.error(`[WS] Invalid message from ${clientId}:`, err.message);
        }
      });

      // Handle disconnection
      ws.on('close', () => {
        console.log(`[WS] Client disconnected: ${clientId}`);
        this.clients.delete(clientId);
      });

      ws.on('error', (err) => {
        console.error(`[WS] Error on ${clientId}:`, err.message);
        this.clients.delete(clientId);
      });
    });

    console.log('[WS] WebSocket server initialized');
  }

  /**
   * Handle incoming WebSocket messages
   */
  handleMessage(clientId, message) {
    const client = this.clients.get(clientId);
    if (!client) return;

    switch (message.type) {
      case 'identify':
        // Client identifies itself (mobile, twin, admin)
        client.userId = message.userId || null;
        client.role = message.role || null;
        client.type = message.clientType || 'unknown';
        console.log(`[WS] Client ${clientId} identified as: ${client.type} (${client.role})`);
        break;

      case 'ping':
        this.sendToClient(clientId, { type: 'pong', timestamp: new Date().toISOString() });
        break;

      default:
        console.log(`[WS] Unknown message type from ${clientId}:`, message.type);
    }
  }

  /**
   * Send message to a specific client
   */
  sendToClient(clientId, data) {
    const client = this.clients.get(clientId);
    if (client && client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(JSON.stringify(data));
    }
  }

  /**
   * Broadcast to all connected clients
   */
  broadcast(data, excludeClientId = null) {
    const message = JSON.stringify(data);
    this.clients.forEach((client, clientId) => {
      if (clientId !== excludeClientId && client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(message);
      }
    });
  }

  /**
   * Broadcast to clients of a specific type
   */
  broadcastToType(type, data) {
    const message = JSON.stringify(data);
    this.clients.forEach((client) => {
      if (client.type === type && client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(message);
      }
    });
  }

  /**
   * Broadcast device state update
   */
  broadcastDeviceUpdate(deviceStates) {
    this.broadcast({
      type: 'device_update',
      payload: {
        devices: deviceStates,
        timestamp: new Date().toISOString()
      }
    });
  }

  /**
   * Broadcast access decision
   */
  broadcastAccessDecision(decision) {
    this.broadcast({
      type: 'access_decision',
      payload: {
        ...decision,
        timestamp: new Date().toISOString()
      }
    });
  }

  /**
   * Broadcast new log entry
   */
  broadcastLog(logEntry) {
    this.broadcast({
      type: 'new_log',
      payload: {
        log: logEntry,
        timestamp: new Date().toISOString()
      }
    });
  }

  /**
   * Broadcast alert
   */
  broadcastAlert(alert) {
    this.broadcast({
      type: 'alert',
      payload: {
        alert,
        timestamp: new Date().toISOString()
      }
    });
  }

  /**
   * Broadcast notification (simulated FCM)
   */
  broadcastNotification(notification) {
    this.broadcast({
      type: 'notification',
      payload: {
        title: notification.title,
        body: notification.body,
        data: notification.data || {},
        timestamp: new Date().toISOString()
      }
    });
  }

  /**
   * Get connection stats
   */
  getStats() {
    const stats = { total: this.clients.size, mobile: 0, twin: 0, admin: 0, unknown: 0 };
    this.clients.forEach((client) => {
      stats[client.type] = (stats[client.type] || 0) + 1;
    });
    return stats;
  }
}

// Singleton instance
module.exports = new WebSocketManager();
