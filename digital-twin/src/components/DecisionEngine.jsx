/**
 * DecisionEngine.jsx — AI Decision Output Panel (SYSTEM > OUTPUT)
 * Displays real-time AI decision with confidence, terminal log, and explanation.
 */
import React, { useRef, useEffect } from 'react';
import { IconCpu, IconActivity } from './Icons.jsx';

const DECISION_CONFIG = {
  ALLOW:   { label: 'ALLOW',   className: 'badge badge-allow',   dotClass: 'dot dot-green',  color: 'var(--color-secondary)' },
  DENY:    { label: 'DENY',    className: 'badge badge-deny',    dotClass: 'dot dot-red',    color: 'var(--color-tertiary)' },
  ALERT:   { label: 'ALERT',   className: 'badge badge-alert',   dotClass: 'dot dot-yellow', color: 'var(--color-alert-yellow)' },
  LIMITED: { label: 'LIMITED', className: 'badge badge-limited', dotClass: 'dot dot-blue',   color: 'var(--color-primary)' },
};

function TerminalLine({ time, tag, tagClass, message }) {
  return (
    <div className="terminal-line animate-slide-up">
      <span className="terminal-time">{time}</span>
      <span className={`terminal-tag ${tagClass}`}>[{tag}]</span>
      <span className="terminal-msg">{message}</span>
    </div>
  );
}

export function DecisionEngine({ decision, logs }) {
  const terminalRef = useRef(null);

  useEffect(() => {
    if (terminalRef.current) {
      terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
    }
  }, [logs]);

  const config = decision ? (DECISION_CONFIG[decision.decision] || DECISION_CONFIG.DENY) : null;

  return (
    <div className="panel">
      {/* Header */}
      <div className="panel-header">
        <div style={styles.headerLeft}>
          <div className="section-label">System › Output</div>
          <div className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <IconCpu size={15} />
            Decision Engine
          </div>
        </div>
        {config && (
          <div className={config.className}>
            <span className={config.dotClass} />
            {config.label}
          </div>
        )}
      </div>

      {/* Confidence bar */}
      {decision && (
        <div style={styles.confidenceSection}>
          <div style={styles.confRow}>
            <span style={styles.confLabel}>Confidence</span>
            <span style={styles.confValue}>
              {((decision.confidence || 0) * 100).toFixed(1)}%
            </span>
          </div>
          <div className="confidence-bar-track">
            <div
              className={`confidence-bar-fill confidence-fill-${(decision.decision || 'deny').toLowerCase()}`}
              style={{ width: `${((decision.confidence || 0) * 100)}%` }}
            />
          </div>

          {/* Probabilities row */}
          {decision.probabilities && (
            <div style={styles.probRow}>
              {Object.entries(decision.probabilities).map(([label, prob]) => (
                <div key={label} style={styles.probItem}>
                  <span style={styles.probLabel}>{label}</span>
                  <span style={styles.probVal}>{(prob * 100).toFixed(0)}%</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Terminal log */}
      <div
        className="terminal"
        ref={terminalRef}
        style={{ minHeight: 150, maxHeight: 220 }}
        id="decision-terminal"
      >
        {logs.length === 0 && (
          <div className="terminal-line">
            <span className="terminal-time">--:--:--</span>
            <span className="terminal-tag terminal-tag-system">[SYS]</span>
            <span className="terminal-msg" style={{ color: '#5A5C62' }}>
              Awaiting simulation input...
            </span>
          </div>
        )}
        {logs.map((log, i) => (
          <TerminalLine key={i} {...log} />
        ))}
        {/* Cursor */}
        <div className="terminal-line">
          <span
            style={{
              display: 'inline-block', width: 7, height: 12,
              background: '#21B042',
              animation: 'terminal-cursor 1.1s ease-in-out infinite',
              verticalAlign: 'middle',
              marginLeft: 2,
            }}
          />
        </div>
      </div>

      {/* Explanation */}
      {decision?.explanation && (
        <div style={styles.explanationBox}>
          <div style={styles.expLabel}>XAI Explanation</div>
          <div style={styles.expText}>{decision.explanation}</div>
        </div>
      )}
    </div>
  );
}

const styles = {
  headerLeft: { display: 'flex', flexDirection: 'column', gap: 2 },
  confidenceSection: { marginBottom: 12 },
  confRow: {
    display: 'flex', justifyContent: 'space-between', alignItems: 'baseline',
    marginBottom: 4,
  },
  confLabel: {
    fontFamily: 'var(--font-mono)', fontSize: 9, fontWeight: 500,
    textTransform: 'uppercase', letterSpacing: '0.08em',
    color: 'var(--color-text-muted)',
  },
  confValue: {
    fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 700,
    color: 'var(--color-text)',
  },
  probRow: {
    display: 'flex', gap: 8, marginTop: 8,
  },
  probItem: {
    flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center',
    background: 'var(--color-bg-alt)',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius-sm)',
    padding: '4px 6px',
  },
  probLabel: {
    fontFamily: 'var(--font-mono)', fontSize: 8, fontWeight: 600,
    textTransform: 'uppercase', letterSpacing: '0.04em',
    color: 'var(--color-text-muted)',
  },
  probVal: {
    fontFamily: 'var(--font-mono)', fontSize: 11, fontWeight: 700,
    color: 'var(--color-text)',
  },
  explanationBox: {
    marginTop: 12,
    background: 'var(--color-bg-alt)',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius-sm)',
    padding: '10px 12px',
  },
  expLabel: {
    fontFamily: 'var(--font-mono)', fontSize: 8, fontWeight: 700,
    textTransform: 'uppercase', letterSpacing: '0.10em',
    color: 'var(--color-text-muted)', marginBottom: 4,
  },
  expText: {
    fontFamily: 'var(--font-mono)', fontSize: 10, lineHeight: 1.6,
    color: 'var(--color-text)',
  },
};
