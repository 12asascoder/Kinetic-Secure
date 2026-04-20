/**
 * ToastSystem.jsx — Notification toast overlay
 * Animated toasts for access decisions, alerts, and system events.
 */
import React, { useState, useCallback, useEffect, useRef } from 'react';

let toastId = 0;
let globalAddToast = null;

export function useToast() {
  const addToast = useCallback((toast) => {
    if (globalAddToast) globalAddToast(toast);
  }, []);
  return { addToast };
}

export function ToastContainer() {
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    globalAddToast = (toast) => {
      const id = ++toastId;
      setToasts(prev => [{ ...toast, id }, ...prev].slice(0, 5));
      // Auto remove after 5s
      setTimeout(() => {
        setToasts(prev => prev.filter(t => t.id !== id));
      }, 5000);
    };
    return () => { globalAddToast = null; };
  }, []);

  const dismiss = (id) => setToasts(prev => prev.filter(t => t.id !== id));

  const typeClass = (type) => {
    if (type === 'ALLOW') return 'toast-allow';
    if (type === 'DENY')  return 'toast-deny';
    if (type === 'ALERT') return 'toast-alert';
    return 'toast-info';
  };

  if (!toasts.length) return null;

  return (
    <div className="toast-container">
      {toasts.map(t => (
        <div
          key={t.id}
          className={`toast ${typeClass(t.type)} animate-slide-up`}
          onClick={() => dismiss(t.id)}
          style={{ cursor: 'pointer' }}
        >
          <div className="toast-title">{t.title}</div>
          {t.body && <div className="toast-body">{t.body}</div>}
        </div>
      ))}
    </div>
  );
}
