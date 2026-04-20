/**
 * DashboardPage.jsx — Main Control Dashboard (Tab 1)
 * Shows grid of device cards with quick stats and system status.
 */
import React, { useState } from 'react';
import { api } from '../api/api.js';
import {
  IconLock, IconUnlock, IconLightbulb, IconAlertTriangle,
  IconCamera, IconActivity, IconRefresh, IconShield
} from './Icons.jsx';

function DeviceCard({ id, title, icon: Icon, status, statusLabel, colorVar, darkLabel, subtitle, onToggle, toggling }) {
  return (
    <div
      id={id}
      style={{
        ...styles.deviceCard,
        borderColor: colorVar !== 'var(--color-border)' ? colorVar : 'var(--color-border)',
        boxShadow: colorVar !== 'var(--color-border)' ? `0 0 12px ${colorVar}40` : 'none',
      }}
    >
      <div style={styles.cardTop}>
        <div style={{ ...styles.cardIcon, background: `${colorVar}18`, color: colorVar }}>
          <Icon size={20} />
        </div>
        <div style={{ ...styles.cardDot, background: colorVar }}
          className={colorVar === 'var(--color-secondary)' ? 'animate-pulse-green' : ''}
        />
      </div>
      <div style={styles.cardTitle}>{title}</div>
      <div style={{ ...styles.cardStatus, color: colorVar }}>{statusLabel}</div>
      {subtitle && <div style={styles.cardSubtitle}>{subtitle}</div>}
      {onToggle && (
        <button
          style={styles.cardToggle}
          onClick={onToggle}
          disabled={toggling}
        >
          {toggling ? '...' : darkLabel}
        </button>
      )}
    </div>
  );
}

function StatRow({ label, value }) {
  return (
    <div style={styles.statRow}>
      <span style={styles.statLabel}>{label}</span>
      <span style={styles.statValue}>{value}</span>
    </div>
  );
}

export function DashboardPage({ devices, user, logs, alerts, onRefresh, onManualOverride }) {
  const [toggling, setToggling] = useState(null);

  const door  = devices?.door  || { locked: true };
  const light = devices?.light || { on: false, brightness: 0 };
  const alarm = devices?.alarm || { active: true, triggered: false };
  const cam   = devices?.camera || { operational: true };

  const stats = {
    total: logs.length,
    allowed: logs.filter(l => l.decision === 'ALLOW').length,
    denied:  logs.filter(l => l.decision === 'DENY').length,
    suspicious: logs.filter(l => l.suspicious).length,
  };

  const handleToggle = async (device, key, value) => {
    setToggling(device);
    try {
      await onManualOverride(device, { [key]: value });
    } finally {
      setToggling(null);
    }
  };

  return (
    <div style={styles.page}>
      {/* System Status Bar */}
      <div style={styles.statusBar}>
        <div style={styles.statusBarLeft}>
          <div style={styles.statusBarIcon}><IconShield size={16} /></div>
          <div>
            <div style={styles.statusBarTitle}>KINETIC SECURE — SYSTEM STATUS</div>
            <div style={styles.statusBarSub}>
              {user?.username} · {(user?.role || 'guest').toUpperCase()} · Device ID: {user?.deviceId || 'UNBOUND'}
            </div>
          </div>
        </div>
        <button style={styles.refreshBtn} onClick={onRefresh}>
          <IconRefresh size={14} />
          REFRESH
        </button>
      </div>

      {/* Stats row */}
      <div style={styles.statsRow}>
        {[
          { label: 'TOTAL REQUESTS', value: stats.total, color: 'var(--color-primary)' },
          { label: 'ALLOWED', value: stats.allowed, color: 'var(--color-secondary)' },
          { label: 'DENIED', value: stats.denied, color: 'var(--color-tertiary)' },
          { label: 'SUSPICIOUS', value: stats.suspicious, color: 'var(--color-alert-yellow)' },
        ].map(s => (
          <div key={s.label} style={styles.statCard}>
            <div style={{ ...styles.statNumber, color: s.color }}>{s.value}</div>
            <div style={styles.statLabel2}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Device grid */}
      <div style={styles.sectionHeader}>
        <div className="section-label">Device Matrix</div>
        <div className="section-title">Active Devices</div>
      </div>

      <div style={styles.deviceGrid}>
        <DeviceCard
          id="dash-door-card"
          title="FRONT ENTRY"
          icon={door.locked ? IconLock : IconUnlock}
          statusLabel={door.locked ? 'LOCKED' : 'UNLOCKED'}
          colorVar={door.locked ? 'var(--color-tertiary)' : 'var(--color-secondary)'}
          darkLabel={door.locked ? 'UNLOCK DOOR' : 'LOCK DOOR'}
          onToggle={() => handleToggle('door', 'locked', !door.locked)}
          toggling={toggling === 'door'}
        />
        <DeviceCard
          id="dash-light-card"
          title="LIVING ROOM"
          icon={IconLightbulb}
          statusLabel={light.on ? `ON — ${light.brightness}%` : 'OFF'}
          colorVar={light.on ? 'var(--color-alert-yellow)' : 'var(--color-border)'}
          subtitle={light.on ? `Brightness: ${light.brightness}%` : 'Dark mode'}
          darkLabel={light.on ? 'TURN OFF' : 'TURN ON'}
          onToggle={() => handleToggle('light', 'on', !light.on)}
          toggling={toggling === 'light'}
        />
        <DeviceCard
          id="dash-alarm-card"
          title="PERIMETER ALARM"
          icon={IconAlertTriangle}
          statusLabel={alarm.triggered ? 'TRIGGERED !' : alarm.active ? 'ARMED' : 'DISARMED'}
          colorVar={alarm.triggered ? 'var(--color-tertiary)' : alarm.active ? '#D4A017' : 'var(--color-secondary)'}
          darkLabel={alarm.triggered ? 'SILENCE' : alarm.active ? 'DISARM' : 'ARM'}
          onToggle={() => handleToggle('alarm', 'active', !alarm.active)}
          toggling={toggling === 'alarm'}
        />
        <DeviceCard
          id="dash-camera-card"
          title="ENTRANCE CAM"
          icon={IconCamera}
          statusLabel={cam.operational ? cam.recording ? 'RECORDING' : 'ONLINE' : 'OFFLINE'}
          colorVar={cam.operational ? 'var(--color-primary)' : 'var(--color-tertiary)'}
          subtitle={cam.recording ? 'Feed active' : 'Standby'}
          darkLabel={cam.operational ? 'SIMULATE FAIL' : 'RESTORE'}
        />
      </div>

      {/* Recent activity */}
      {logs.length > 0 && (
        <>
          <div style={{ ...styles.sectionHeader, marginTop: 20 }}>
            <div className="section-label">Recent Activity</div>
            <div className="section-title">Access Log — Last {Math.min(logs.length, 5)}</div>
          </div>
          <div style={styles.recentList}>
            {[...logs].reverse().slice(0, 5).map((log, i) => (
              <div key={i} style={styles.recentRow}>
                <div style={{
                  ...styles.recentDot,
                  background: {
                    ALLOW: 'var(--color-secondary)',
                    DENY: 'var(--color-tertiary)',
                    ALERT: '#D4A017',
                    LIMITED: 'var(--color-primary)',
                  }[log.decision] || '#ccc',
                }} />
                <span style={styles.recentText}>
                  {log.username} ({log.userRole}) → {log.decision}
                </span>
                {log.suspicious && <span style={styles.suspFlag}>⚠</span>}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

const styles = {
  page: { padding: 16, display: 'flex', flexDirection: 'column', gap: 12, overflow: 'auto' },
  statusBar: {
    background: 'var(--color-primary)',
    borderRadius: 'var(--radius-md)',
    padding: '12px 16px',
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
  },
  statusBarLeft: { display: 'flex', alignItems: 'center', gap: 10 },
  statusBarIcon: {
    width: 32, height: 32,
    background: 'rgba(255,255,255,0.15)',
    borderRadius: 4, display: 'flex', alignItems: 'center', justifyContent: 'center',
    color: '#fff',
  },
  statusBarTitle: {
    fontFamily: 'var(--font-mono)', fontSize: 11, fontWeight: 700,
    letterSpacing: '0.06em', color: '#fff',
  },
  statusBarSub: {
    fontFamily: 'var(--font-mono)', fontSize: 9,
    color: 'rgba(255,255,255,0.6)', letterSpacing: '0.04em', marginTop: 2,
  },
  refreshBtn: {
    display: 'flex', alignItems: 'center', gap: 6,
    background: 'rgba(255,255,255,0.15)', border: '1px solid rgba(255,255,255,0.25)',
    borderRadius: 'var(--radius-sm)', padding: '6px 12px',
    fontFamily: 'var(--font-mono)', fontSize: 9, fontWeight: 600,
    letterSpacing: '0.06em', color: '#fff', cursor: 'pointer',
    transition: 'all 0.15s',
  },
  statsRow: {
    display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8,
  },
  statCard: {
    background: 'var(--color-surface)',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius-md)', padding: '12px 10px',
    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4,
  },
  statNumber: {
    fontFamily: 'var(--font-mono)', fontSize: 22, fontWeight: 700, lineHeight: 1,
  },
  statLabel2: {
    fontFamily: 'var(--font-mono)', fontSize: 8, fontWeight: 600,
    textTransform: 'uppercase', letterSpacing: '0.06em',
    color: 'var(--color-text-muted)', textAlign: 'center',
  },
  sectionHeader: { display: 'flex', flexDirection: 'column', gap: 1 },
  deviceGrid: {
    display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10,
  },
  deviceCard: {
    background: 'var(--color-surface)',
    border: '1px solid',
    borderRadius: 'var(--radius-md)', padding: '14px',
    display: 'flex', flexDirection: 'column', gap: 6,
    transition: 'all 0.3s ease',
  },
  cardTop: { display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  cardIcon: {
    width: 36, height: 36, borderRadius: 'var(--radius-sm)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
  },
  cardDot: { width: 8, height: 8, borderRadius: 4 },
  cardTitle: {
    fontFamily: 'var(--font-mono)', fontSize: 9, fontWeight: 700,
    textTransform: 'uppercase', letterSpacing: '0.08em',
    color: 'var(--color-text-muted)',
  },
  cardStatus: {
    fontFamily: 'var(--font-headline)', fontSize: 14, fontWeight: 700,
  },
  cardSubtitle: {
    fontFamily: 'var(--font-mono)', fontSize: 9, color: 'var(--color-text-faint)',
  },
  cardToggle: {
    marginTop: 4,
    padding: '4px 10px',
    background: 'var(--color-bg-alt)',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius-sm)',
    fontFamily: 'var(--font-mono)', fontSize: 9, fontWeight: 600,
    textTransform: 'uppercase', letterSpacing: '0.04em',
    color: 'var(--color-text-muted)', cursor: 'pointer',
    transition: 'all 0.15s', alignSelf: 'flex-start',
  },
  recentList: {
    background: 'var(--color-surface)',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius-md)', padding: '10px 14px',
    display: 'flex', flexDirection: 'column', gap: 6,
  },
  recentRow: { display: 'flex', alignItems: 'center', gap: 8 },
  recentDot: { width: 6, height: 6, borderRadius: 3, flexShrink: 0 },
  recentText: {
    fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--color-text)', flex: 1,
  },
  suspFlag: { color: 'var(--color-tertiary)', fontSize: 11 },
  statRow: {
    display: 'flex', justifyContent: 'space-between', padding: '6px 0',
    borderBottom: '1px solid var(--color-border)',
  },
  statLabel: {
    fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--color-text-muted)',
  },
  statValue: { fontFamily: 'var(--font-mono)', fontSize: 10, fontWeight: 600, color: 'var(--color-text)' },
};
