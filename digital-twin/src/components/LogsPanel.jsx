/**
 * LogsPanel.jsx — Access Logs + Alerts viewer
 * Real-time streamed access logs with filter and export.
 */
import React, { useState } from 'react';
import { IconList, IconAlertTriangle, IconRefresh } from './Icons.jsx';

const DECISION_BADGE = {
  ALLOW:   { cls: 'badge badge-allow',   dot: 'dot dot-green' },
  DENY:    { cls: 'badge badge-deny',    dot: 'dot dot-red' },
  ALERT:   { cls: 'badge badge-alert',   dot: 'dot dot-yellow' },
  LIMITED: { cls: 'badge badge-limited', dot: 'dot dot-blue' },
};

function fmt(ts) {
  if (!ts) return '—';
  const d = new Date(ts);
  return `${d.getHours().toString().padStart(2,'0')}:${d.getMinutes().toString().padStart(2,'0')}:${d.getSeconds().toString().padStart(2,'0')}`;
}

function LogEntry({ log }) {
  const badge = DECISION_BADGE[log.decision] || DECISION_BADGE.DENY;
  return (
    <div style={styles.logEntry} className="animate-slide-up">
      <div style={styles.logTime}>
        <span style={styles.timeText}>{fmt(log.createdAt || log.timestamp)}</span>
        {log.suspicious && (
          <span style={styles.suspiciousBadge}>⚠</span>
        )}
      </div>
      <div style={styles.logBody}>
        <div style={styles.logTop}>
          <div className={badge.cls}>
            <span className={badge.dot} />
            {log.decision}
          </div>
          <span style={styles.logUser}>{log.username || 'unknown'}</span>
          <span style={styles.logRole}>({log.userRole || '?'})</span>
        </div>
        <div style={styles.logContext}>
          {log.context && (
            <>
              <span style={styles.ctxTag}>{log.context.time_of_day}</span>
              <span style={styles.ctxTag}>{log.context.proximity}</span>
              {log.context.trusted_device && <span style={{ ...styles.ctxTag, color: 'var(--color-secondary)' }}>trusted</span>}
            </>
          )}
          {log.confidence != null && (
            <span style={styles.confTag}>{(log.confidence * 100).toFixed(0)}%</span>
          )}
          {log.manualOverride && (
            <span style={{ ...styles.ctxTag, color: 'var(--color-primary)' }}>manual</span>
          )}
        </div>
      </div>
    </div>
  );
}

function AlertEntry({ alert }) {
  const severityColor = {
    critical: 'var(--color-tertiary)',
    high: '#D4A017',
    medium: 'var(--color-primary)',
    low: 'var(--color-text-muted)',
  }[alert.severity] || 'var(--color-text-muted)';

  return (
    <div style={{ ...styles.logEntry, borderLeft: `3px solid ${severityColor}` }} className="animate-slide-up">
      <div style={styles.logTime}>
        <span style={styles.timeText}>{fmt(alert.createdAt || alert.timestamp)}</span>
      </div>
      <div style={styles.logBody}>
        <div style={{ ...styles.logTop, gap: 6 }}>
          <span style={{ ...styles.alertType, color: severityColor }}>
            {(alert.type || 'alert').toUpperCase().replace('_', ' ')}
          </span>
          <span style={{ ...styles.alertSeverity, color: severityColor }}>
            [{(alert.severity || '').toUpperCase()}]
          </span>
        </div>
        <div style={styles.alertMsg}>{alert.message || alert.body || 'System alert'}</div>
      </div>
    </div>
  );
}

export function LogsPanel({ logs, alerts }) {
  const [tab, setTab] = useState('logs');    // 'logs' | 'alerts'
  const [filter, setFilter] = useState('ALL'); // 'ALL' | 'ALLOW' | 'DENY' | 'ALERT' | 'LIMITED'

  const filteredLogs = filter === 'ALL'
    ? logs
    : logs.filter(l => l.decision === filter);

  const sortedAlerts = [...(alerts || [])].sort((a, b) =>
    new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
  );

  return (
    <div className="panel" style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
      {/* Tab bar */}
      <div className="panel-header">
        <div style={{ display: 'flex', gap: 0 }}>
          {['logs', 'alerts'].map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              style={{
                ...styles.tabBtn,
                ...(tab === t ? styles.tabBtnActive : {}),
              }}
            >
              {t === 'alerts' && alerts.length > 0 && (
                <span style={styles.alertCount}>{alerts.length}</span>
              )}
              {t.toUpperCase()}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <span style={styles.entryCount}>
            {tab === 'logs' ? filteredLogs.length : sortedAlerts.length} entries
          </span>
        </div>
      </div>

      {/* Log filter buttons */}
      {tab === 'logs' && (
        <div style={styles.filterRow}>
          {['ALL', 'ALLOW', 'DENY', 'ALERT', 'LIMITED'].map(f => (
            <button
              key={f}
              style={{
                ...styles.filterBtn,
                ...(filter === f ? styles.filterBtnActive : {}),
              }}
              onClick={() => setFilter(f)}
            >
              {f}
            </button>
          ))}
        </div>
      )}

      {/* Content */}
      <div style={styles.listContainer} id="logs-list">
        {tab === 'logs' ? (
          filteredLogs.length === 0 ? (
            <div style={styles.empty}>No log entries yet. Run a simulation.</div>
          ) : (
            [...filteredLogs].reverse().map((log, i) => (
              <LogEntry key={log._id || i} log={log} />
            ))
          )
        ) : (
          sortedAlerts.length === 0 ? (
            <div style={styles.empty}>No alerts. System nominal.</div>
          ) : (
            sortedAlerts.map((alert, i) => (
              <AlertEntry key={alert._id || i} alert={alert} />
            ))
          )
        )}
      </div>
    </div>
  );
}

const styles = {
  tabBtn: {
    padding: '6px 14px',
    background: 'transparent', border: 'none',
    fontFamily: 'var(--font-mono)', fontSize: 10, fontWeight: 600,
    letterSpacing: '0.08em', textTransform: 'uppercase',
    color: 'var(--color-text-muted)', cursor: 'pointer',
    borderBottom: '2px solid transparent',
    display: 'flex', alignItems: 'center', gap: 5,
    transition: 'all 0.15s',
  },
  tabBtnActive: {
    color: 'var(--color-primary)',
    borderBottom: '2px solid var(--color-primary)',
  },
  alertCount: {
    background: 'var(--color-tertiary)',
    color: '#fff',
    borderRadius: 10, padding: '1px 5px',
    fontSize: 8, fontWeight: 700,
  },
  entryCount: {
    fontFamily: 'var(--font-mono)', fontSize: 9,
    color: 'var(--color-text-faint)',
  },
  filterRow: {
    display: 'flex', gap: 4, marginBottom: 10, flexWrap: 'wrap',
  },
  filterBtn: {
    padding: '3px 8px',
    background: 'var(--color-bg-alt)',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius-sm)',
    fontFamily: 'var(--font-mono)', fontSize: 9, fontWeight: 600,
    letterSpacing: '0.05em', cursor: 'pointer',
    color: 'var(--color-text-muted)',
    transition: 'all 0.12s',
  },
  filterBtnActive: {
    background: 'var(--color-primary)',
    color: '#fff',
    borderColor: 'var(--color-primary)',
  },
  listContainer: {
    flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 2,
    maxHeight: 380,
  },
  logEntry: {
    display: 'flex', gap: 10, alignItems: 'flex-start',
    padding: '8px 0',
    borderBottom: '1px solid var(--color-border)',
  },
  logTime: {
    flexShrink: 0, width: 60, display: 'flex', flexDirection: 'column', alignItems: 'flex-end',
  },
  timeText: {
    fontFamily: 'var(--font-mono)', fontSize: 10,
    color: 'var(--color-text-muted)',
  },
  suspiciousBadge: {
    color: 'var(--color-tertiary)', fontSize: 11,
  },
  logBody: { flex: 1, display: 'flex', flexDirection: 'column', gap: 4 },
  logTop: { display: 'flex', alignItems: 'center', gap: 8 },
  logUser: {
    fontFamily: 'var(--font-mono)', fontSize: 11, fontWeight: 600,
    color: 'var(--color-text)',
  },
  logRole: {
    fontFamily: 'var(--font-mono)', fontSize: 10,
    color: 'var(--color-text-muted)',
  },
  logContext: { display: 'flex', flexWrap: 'wrap', gap: 4 },
  ctxTag: {
    fontFamily: 'var(--font-mono)', fontSize: 9,
    background: 'var(--color-bg-alt)',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius-sm)',
    padding: '1px 6px', color: 'var(--color-text-muted)',
    textTransform: 'uppercase', letterSpacing: '0.04em',
  },
  confTag: {
    fontFamily: 'var(--font-mono)', fontSize: 9,
    color: 'var(--color-text)', fontWeight: 600,
  },
  alertType: {
    fontFamily: 'var(--font-mono)', fontSize: 10, fontWeight: 700,
    letterSpacing: '0.06em',
  },
  alertSeverity: {
    fontFamily: 'var(--font-mono)', fontSize: 9, fontWeight: 500,
  },
  alertMsg: {
    fontFamily: 'var(--font-mono)', fontSize: 10,
    color: 'var(--color-text)',
    lineHeight: 1.5,
  },
  empty: {
    fontFamily: 'var(--font-mono)', fontSize: 11,
    color: 'var(--color-text-faint)', padding: '24px 0', textAlign: 'center',
  },
};
