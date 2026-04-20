/**
 * useWebSocket — Custom hook for managing WebSocket connection
 * Handles auto-reconnect, heartbeat, and message routing.
 */
import { useState, useEffect, useRef, useCallback } from 'react';

const WS_URL = import.meta.env.VITE_WS_URL || 'ws://localhost:3000';
const RECONNECT_DELAY = 3000;
const MAX_RECONNECT = 10;

export function useWebSocket({ onDeviceUpdate, onAccessDecision, onNewLog, onAlert, onNotification } = {}) {
  const [connected, setConnected] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const wsRef = useRef(null);
  const reconnectCount = useRef(0);
  const reconnectTimer = useRef(null);
  const mountedRef = useRef(true);

  const connect = useCallback(() => {
    if (!mountedRef.current) return;
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) return;

    try {
      const ws = new WebSocket(WS_URL);
      wsRef.current = ws;

      ws.onopen = () => {
        if (!mountedRef.current) return;
        setConnected(true);
        setReconnecting(false);
        reconnectCount.current = 0;

        // Identify as digital twin client
        ws.send(JSON.stringify({
          type: 'identify',
          clientType: 'twin',
          role: 'viewer',
        }));
      };

      ws.onclose = () => {
        if (!mountedRef.current) return;
        setConnected(false);
        // Auto-reconnect
        if (reconnectCount.current < MAX_RECONNECT) {
          reconnectCount.current += 1;
          setReconnecting(true);
          reconnectTimer.current = setTimeout(connect, RECONNECT_DELAY);
        }
      };

      ws.onerror = () => {
        ws.close();
      };

      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(evt.data);
          switch (msg.type) {
            case 'device_update':
              onDeviceUpdate?.(msg.payload.devices);
              break;
            case 'access_decision':
              onAccessDecision?.(msg.payload);
              break;
            case 'new_log':
              onNewLog?.(msg.payload.log);
              break;
            case 'alert':
              onAlert?.(msg.payload.alert);
              break;
            case 'notification':
              onNotification?.(msg.payload);
              break;
            default:
              break;
          }
        } catch (e) {
          // ignore parse errors
        }
      };
    } catch (err) {
      // WebSocket not available
      setConnected(false);
    }
  }, [onDeviceUpdate, onAccessDecision, onNewLog, onAlert, onNotification]);

  useEffect(() => {
    mountedRef.current = true;
    connect();
    return () => {
      mountedRef.current = false;
      clearTimeout(reconnectTimer.current);
      wsRef.current?.close();
    };
  }, [connect]);

  const send = useCallback((data) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(data));
    }
  }, []);

  return { connected, reconnecting, send };
}
