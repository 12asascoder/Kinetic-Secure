/**
 * App.jsx — Root Application Shell
 * KINETIC_SECURE V1.0 — Digital Twin Dashboard
 * 
 * Architecture:
 *   LoginPage → (authenticated) → Shell with 3 tabs:
 *     Tab 1 — Dashboard (device cards + quick stats)
 *     Tab 2 — Twin (simulation input + AI output + digital twin)
 *     Tab 3 — Logs (access logs + alerts)
 */
import React, { useState, useCallback, useEffect, useRef } from 'react';
import { api } from './api/api.js';
import { useWebSocket } from './hooks/useWebSocket.js';
import { LoginPage } from './components/LoginPage.jsx';
import { SimulationPanel } from './components/SimulationPanel.jsx';
import { DecisionEngine } from './components/DecisionEngine.jsx';
import { DigitalTwin } from './components/DigitalTwin.jsx';
import { LogsPanel } from './components/LogsPanel.jsx';
import { DashboardPage } from './components/DashboardPage.jsx';
import { OtpPanel } from './components/OtpPanel.jsx';
import { ToastContainer, useToast } from './components/ToastSystem.jsx';
import {
  IconHome, IconGrid, IconList, IconShield, IconWifi, IconWifiOff,
  IconUser, IconLogOut, IconCamera, IconAlertTriangle
} from './components/Icons.jsx';

// ── Terminal log helpers ───────────────────────────────
function makeLog(time, tag, tagClass, message) {
  return { time: time || now(), tag, tagClass, message };
}
function now() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}:${String(d.getSeconds()).padStart(2,'0')}`;
}

// ── App Shell ─────────────────────────────────────────
export default function App() {
  const [user, setUser] = useState(null);
  const [tab, setTab]   = useState('dashboard');
  const [devices, setDevices]           = useState(null);
  const [decision, setDecision]         = useState(null);
  const [termLogs, setTermLogs]         = useState([]);
  const [accessLogs, setAccessLogs]     = useState([]);
  const [alerts, setAlerts]             = useState([]);
  const [showOtp, setShowOtp]           = useState(false);
  const [initializing, setInitializing] = useState(false);
  const { addToast } = useToast();

  // ── Token check ─────────────────────────────────────
  useEffect(() => {
    if (api.isAuthenticated()) {
      setInitializing(true);
      api.me()
        .then(u => { setUser(u); return Promise.all([api.getDevices(), api.getLogs({ limit: 50 })]); })
        .then(([devs, logsData]) => {
          setDevices(devs);
          setAccessLogs(logsData.logs || []);
          setAlerts(logsData.alerts || []);
        })
        .catch(() => { api.logout(); })
        .finally(() => setInitializing(false));
    }
  }, []);

  // ── WebSocket callbacks ──────────────────────────────
  const handleDeviceUpdate = useCallback((devs) => {
    setDevices(devs);
  }, []);

  const handleAccessDecision = useCallback((payload) => {
    setDecision(payload);

    // Build terminal log sequence
    const t = now();
    setTermLogs(prev => [
      ...prev,
      makeLog(t, 'INPUT', 'terminal-tag-input',
        `Matrix: ${(payload.context?.user_role || 'unknown').toUpperCase()}, Time: ${(payload.context?.time_of_day || '?').toUpperCase()}, Prox: ${(payload.context?.proximity || '?').toUpperCase()}`),
      makeLog(t, 'AI_MODEL', 'terminal-tag-ai',
        'Processing contextual parameters...'),
      makeLog(t, 'AI_MODEL', 'terminal-tag-ai',
        `Confidence score: ${((payload.confidence || 0) * 100).toFixed(1)}%. Threat: ${payload.suspicious ? 'HIGH' : 'LOW'}.`),
      makeLog(t, 'BACKEND', 'terminal-tag-backend',
        `Access ${payload.decision}. ${payload.actions?.map(a => `${a.device}:${a.action}`).join(', ') || 'No actions.'}`),
    ].slice(-40)); // keep last 40 lines

    // Toast notification
    const toastType = payload.decision;
    const toastTitles = {
      ALLOW:   '🔓 Access Granted',
      DENY:    '🚨 Access Denied',
      ALERT:   '⚠️ Suspicious Activity',
      LIMITED: '🔑 Limited Access',
    };
    addToast({
      type: toastType,
      title: toastTitles[toastType] || 'Decision',
      body: payload.explanation?.split(' | ').at(-1) || '',
    });
  }, [addToast]);

  const handleNewLog = useCallback((log) => {
    setAccessLogs(prev => [...prev, log].slice(-200));
  }, []);

  const handleAlert = useCallback((alert) => {
    setAlerts(prev => [alert, ...prev].slice(-50));
    addToast({ type: 'DENY', title: '🚨 ' + (alert.type || 'Alert'), body: alert.message });
  }, [addToast]);

  const handleNotification = useCallback((notif) => {
    addToast({ type: 'ALLOW', title: notif.title, body: notif.body });
  }, [addToast]);

  const { connected, reconnecting } = useWebSocket({
    onDeviceUpdate:    handleDeviceUpdate,
    onAccessDecision:  handleAccessDecision,
    onNewLog:          handleNewLog,
    onAlert:           handleAlert,
    onNotification:    handleNotification,
  });

  // ── Login handler ────────────────────────────────────
  const handleLogin = async (userData) => {
    setUser(userData);
    // Initialize terminal
    setTermLogs([
      makeLog(null, 'INIT', 'terminal-tag-init', 'Simulation sequence started.'),
      makeLog(null, 'INIT', 'terminal-tag-init', `Identity bound: ${userData.username} [${userData.role?.toUpperCase()}]`),
    ]);
    try {
      const [devs, logsData] = await Promise.all([
        api.getDevices(),
        api.getLogs({ limit: 50 }),
      ]);
      setDevices(devs);
      setAccessLogs(logsData.logs || []);
      setAlerts(logsData.alerts || []);
    } catch (e) {
      // Non-critical; WS will sync
    }
  };

  // ── Simulation result handler ────────────────────────
  const handleSimResult = (result) => {
    const t = now();
    setTermLogs(prev => [
      ...prev,
      makeLog(t, 'INIT', 'terminal-tag-init', 'Simulation sequence started.'),
    ]);
    // Decision + devices come via WebSocket, but also update locally
    if (result.devices) setDevices(result.devices);
    if (result.decision) {
      setDecision({
        decision: result.decision,
        confidence: result.confidence,
        explanation: result.explanation,
        probabilities: result.probabilities,
        context: result.context,
        actions: result.actions,
        suspicious: result.suspicious,
      });
    }
    // Add to logs locally
    if (result.logId) {
      setAccessLogs(prev => [...prev, {
        _id: result.logId,
        decision: result.decision,
        confidence: result.confidence,
        context: result.context,
        actions: result.actions,
        suspicious: result.suspicious,
        username: user?.username,
        userRole: user?.role,
        createdAt: new Date().toISOString(),
      }]);
    }
  };

  // ── Manual override ──────────────────────────────────
  const handleManualOverride = async (device, state) => {
    try {
      await api.manualOverride(device, state);
      // WS will broadcast the update
    } catch (e) {
      // If WS not available, refresh manually
      const devs = await api.getDevices();
      setDevices(devs);
    }
  };

  // ── Refresh data ─────────────────────────────────────
  const handleRefresh = async () => {
    try {
      const [devs, logsData] = await Promise.all([
        api.getDevices(),
        api.getLogs({ limit: 100 }),
      ]);
      setDevices(devs);
      setAccessLogs(logsData.logs || []);
    } catch (e) {}
  };

  // ── Logout ───────────────────────────────────────────
  const handleLogout = () => {
    api.logout();
    setUser(null);
    setDevices(null);
    setDecision(null);
    setTermLogs([]);
    setAccessLogs([]);
    setAlerts([]);
  };

  // ── Simulate camera failure ──────────────────────────
  const handleCameraFailure = async () => {
    try {
      await api.simulateFailure();
      setShowOtp(true);
    } catch (e) {
      setShowOtp(true); // show OTP anyway for demo
    }
  };

  // ── Reset all devices ────────────────────────────────
  const handleReset = async () => {
    try {
      const res = await api.resetDevices();
      if (res.devices) setDevices(res.devices);
    } catch (e) {}
  };

  // ── Loading state ────────────────────────────────────
  if (initializing) {
    return (
      <div style={styles.loadingScreen}>
        <div style={styles.loadingBox}>
          <div style={styles.loadingIcon}><IconShield size={32} /></div>
          <div style={styles.loadingTitle}>KINETIC_SECURE</div>
          <div style={styles.loadingDots}>
            <div style={{ ...styles.loadingDot, animationDelay: '0ms' }} />
            <div style={{ ...styles.loadingDot, animationDelay: '160ms' }} />
            <div style={{ ...styles.loadingDot, animationDelay: '320ms' }} />
          </div>
        </div>
      </div>
    );
  }

  // ── Auth gate ────────────────────────────────────────
  if (!user) return <LoginPage onLogin={handleLogin} />;

  const systemArmed = devices?.alarm?.active ?? true;

  return (
    <div style={styles.shell}>
      <ToastContainer />

      {/* OTP Modal */}
      {showOtp && (
        <OtpPanel
          onVerified={() => setShowOtp(false)}
          onClose={() => setShowOtp(false)}
        />
      )}

      {/* ── Header ── */}
      <header className="app-header">
        <div className="header-brand">
          <div className="header-brand-icon">
            <IconShield size={16} />
          </div>
          <span className="header-brand-name">KINETIC_SECURE_V1.0</span>
        </div>

        <div style={styles.headerCenter}>
          <div className={`header-status-pill ${systemArmed ? 'armed' : 'disarmed'}`}>
            <span
              className={`dot ${systemArmed ? 'dot-red animate-pulse-red' : 'dot-green animate-pulse-green'}`}
            />
            <span className="header-status-text">
              {systemArmed ? 'SYSTEM ARMED' : 'SYSTEM DISARMED'}
            </span>
          </div>
        </div>

        <div style={styles.headerRight}>
          {/* Connection indicator */}
          <div className={`ws-indicator ${connected ? '' : 'disconnected'}`}>
            {connected ? <IconWifi size={13} /> : <IconWifiOff size={13} />}
            <span className="ws-label" style={{ color: connected ? 'var(--color-secondary)' : 'var(--color-tertiary)' }}>
              {connected ? 'LIVE' : reconnecting ? 'CONN...' : 'OFF'}
            </span>
          </div>

          {/* Camera fail button */}
          {(user.role === 'owner' || user.role === 'admin') && (
            <button
              className="btn btn-ghost btn-sm"
              onClick={handleCameraFailure}
              title="Simulate camera failure → OTP fallback"
            >
              <IconCamera size={13} />
            </button>
          )}

          {/* Reset */}
          {(user.role === 'owner' || user.role === 'admin') && (
            <button
              className="btn btn-ghost btn-sm"
              onClick={handleReset}
              title="Reset all devices"
            >
              RESET
            </button>
          )}

          {/* User badge */}
          <div style={styles.userBadge}>
            <div style={styles.userAvatar}>{user.username?.[0]?.toUpperCase()}</div>
            <span style={styles.userRole}>{user.role?.toUpperCase()}</span>
          </div>

          <button className="btn btn-ghost btn-sm" onClick={handleLogout} title="Logout">
            <IconLogOut size={14} />
          </button>
        </div>
      </header>

      {/* ── Content area ── */}
      <main style={styles.main}>
        {tab === 'dashboard' && (
          <DashboardPage
            devices={devices}
            user={user}
            logs={accessLogs}
            alerts={alerts}
            onRefresh={handleRefresh}
            onManualOverride={handleManualOverride}
          />
        )}

        {tab === 'twin' && (
          <div style={styles.twinLayout}>
            {/* Left column: Simulation inputs + Decision engine */}
            <div style={styles.leftCol}>
              <SimulationPanel
                onResult={handleSimResult}
                token={api.getToken()}
              />
              <DecisionEngine
                decision={decision}
                logs={termLogs}
              />
            </div>
            {/* Right column: Digital Twin visualization */}
            <div style={styles.rightCol}>
              <DigitalTwin
                devices={devices}
                decision={decision}
                onOverride={handleManualOverride}
              />
            </div>
          </div>
        )}

        {tab === 'logs' && (
          <div style={{ padding: 16, height: '100%', display: 'flex', flexDirection: 'column' }}>
            <LogsPanel
              logs={accessLogs}
              alerts={alerts}
            />
          </div>
        )}
      </main>

      {/* ── Bottom Nav ── */}
      <nav className="bottom-nav">
        {[
          { id: 'dashboard', icon: IconHome,  label: 'Dashboard' },
          { id: 'twin',      icon: IconGrid,  label: 'Twin' },
          { id: 'logs',      icon: IconList,  label: 'Logs',
            badge: alerts.filter(a => !a.read).length },
        ].map(({ id, icon: Icon, label, badge }) => (
          <button
            key={id}
            id={`nav-${id}`}
            className={`bottom-nav-item ${tab === id ? 'active' : ''}`}
            onClick={() => setTab(id)}
          >
            <div style={{ position: 'relative' }}>
              <Icon size={18} />
              {badge > 0 && (
                <span style={styles.navBadge}>{badge}</span>
              )}
            </div>
            <span className="bottom-nav-label">{label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}

const styles = {
  shell: {
    display: 'flex', flexDirection: 'column',
    height: '100vh', overflow: 'hidden',
    background: 'var(--color-bg)',
  },
  headerCenter: { position: 'absolute', left: '50%', transform: 'translateX(-50%)' },
  headerRight: {
    display: 'flex', alignItems: 'center', gap: 8,
  },
  userBadge: {
    display: 'flex', alignItems: 'center', gap: 6,
    background: 'var(--color-bg-alt)',
    border: '1px solid var(--color-border)',
    borderRadius: 20, padding: '3px 10px 3px 3px',
  },
  userAvatar: {
    width: 20, height: 20,
    background: 'var(--color-primary)',
    borderRadius: '50%', color: '#fff',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    fontFamily: 'var(--font-mono)', fontSize: 10, fontWeight: 700,
  },
  userRole: {
    fontFamily: 'var(--font-mono)', fontSize: 9, fontWeight: 600,
    letterSpacing: '0.06em', color: 'var(--color-text-muted)',
  },
  main: {
    flex: 1, overflow: 'auto',
  },

  // Twin page layout
  twinLayout: {
    display: 'grid',
    gridTemplateColumns: '340px 1fr',
    gap: 12,
    padding: 12,
    height: '100%',
    overflow: 'auto',
  },
  leftCol: { display: 'flex', flexDirection: 'column', gap: 12 },
  rightCol: { display: 'flex', flexDirection: 'column', gap: 12 },

  // Nav badge
  navBadge: {
    position: 'absolute', top: -4, right: -6,
    background: 'var(--color-tertiary)', color: '#fff',
    width: 14, height: 14, borderRadius: 7,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    fontFamily: 'var(--font-mono)', fontSize: 8, fontWeight: 700,
  },

  // Loading
  loadingScreen: {
    height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
    background: 'var(--color-bg)',
  },
  loadingBox: {
    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16,
  },
  loadingIcon: { color: 'var(--color-primary)' },
  loadingTitle: {
    fontFamily: 'var(--font-mono)', fontSize: 14, fontWeight: 700,
    letterSpacing: '0.12em', color: 'var(--color-text)',
  },
  loadingDots: { display: 'flex', gap: 6 },
  loadingDot: {
    width: 8, height: 8, borderRadius: 4,
    background: 'var(--color-primary)',
    animation: 'pulse-green 1.2s ease-in-out infinite',
  },
};
