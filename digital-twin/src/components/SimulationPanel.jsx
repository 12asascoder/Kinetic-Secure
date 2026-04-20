/**
 * SimulationPanel.jsx — Input Parameters Panel (MODULE > SIMULATION)
 * Corresponds to the top section of the design image:
 * Identity Matrix, Temporal, Proximity, Trusted Device, Execute button
 */
import React, { useState } from 'react';
import { api } from '../api/api.js';
import { IconPlay, IconRefresh } from './Icons.jsx';

const ROLES = ['Owner', 'Guest', 'Admin', 'Unknown'];

export function SimulationPanel({ onResult, token }) {
  const [role, setRole] = useState('Owner');
  const [time, setTime] = useState('DAY');
  const [proximity, setProximity] = useState('NEAR');
  const [trustedDevice, setTrustedDevice] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const execute = async () => {
    if (!token) { setError('Not authenticated'); return; }
    setLoading(true);
    setError('');
    try {
      const result = await api.requestAccess({
        time_of_day: time.toLowerCase(),
        proximity: proximity.toLowerCase(),
        trusted_device: trustedDevice,
      });
      onResult(result);
    } catch (err) {
      setError(err.message || 'Request failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="panel">
      {/* Panel Header */}
      <div style={styles.headerRow}>
        <div>
          <div className="section-label">Module › Simulation</div>
          <div className="section-title">Input Parameters</div>
        </div>
      </div>

      {/* Identity Matrix */}
      <div style={styles.fieldGroup}>
        <div className="form-label">Identity Matrix</div>
        <select
          id="identity-select"
          className="form-select"
          value={role}
          onChange={e => setRole(e.target.value)}
        >
          {ROLES.map(r => (
            <option key={r} value={r}>{r}</option>
          ))}
        </select>
      </div>

      {/* Temporal + Proximity */}
      <div style={styles.twoCol}>
        <div className="form-group">
          <div className="form-label">Temporal</div>
          <div className="segmented-control">
            {['DAY', 'NIGHT'].map(t => (
              <button
                key={t}
                id={`time-${t.toLowerCase()}`}
                className={time === t ? 'active' : ''}
                onClick={() => setTime(t)}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
        <div className="form-group">
          <div className="form-label">Proximity</div>
          <div className="segmented-control">
            {['NEAR', 'FAR'].map(p => (
              <button
                key={p}
                id={`prox-${p.toLowerCase()}`}
                className={proximity === p ? 'active' : ''}
                onClick={() => setProximity(p)}
              >
                {p}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Trusted Device */}
      <div style={styles.toggleRow}>
        <div>
          <div className="form-label">Trusted Device</div>
          <div style={styles.toggleSub}>MAC Address Verification</div>
        </div>
        <label className="toggle-switch" id="trusted-toggle">
          <input
            type="checkbox"
            checked={trustedDevice}
            onChange={e => setTrustedDevice(e.target.checked)}
          />
          <span className="toggle-slider" />
        </label>
      </div>

      {error && (
        <div style={styles.errorBox}>⚠ {error}</div>
      )}

      {/* Execute Button */}
      <button
        id="execute-simulation-btn"
        className="btn btn-execute btn-full"
        onClick={execute}
        disabled={loading}
        style={{ marginTop: 4 }}
      >
        {loading ? (
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={styles.spinner} />
            PROCESSING...
          </span>
        ) : (
          <>
            <IconPlay size={14} />
            EXECUTE SIMULATION
          </>
        )}
      </button>
    </div>
  );
}

const styles = {
  headerRow: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  fieldGroup: { marginBottom: 14 },
  twoCol: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: 12,
    marginBottom: 14,
  },
  toggleRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '12px 0',
    borderTop: '1px solid var(--color-border)',
    borderBottom: '1px solid var(--color-border)',
    marginBottom: 14,
  },
  toggleSub: {
    fontFamily: 'var(--font-mono)',
    fontSize: 9,
    color: 'var(--color-text-faint)',
    marginTop: 2,
  },
  errorBox: {
    background: 'var(--color-tertiary-muted)',
    border: '1px solid rgba(229,33,18,0.3)',
    borderRadius: 'var(--radius-sm)',
    padding: '8px 12px',
    fontFamily: 'var(--font-mono)',
    fontSize: 10,
    color: 'var(--color-tertiary-dark)',
    marginBottom: 8,
  },
  spinner: {
    width: 12, height: 12,
    border: '2px solid rgba(255,255,255,0.3)',
    borderTopColor: '#fff',
    borderRadius: '50%',
    display: 'inline-block',
    animation: 'spin 0.8s linear infinite',
  },
};
