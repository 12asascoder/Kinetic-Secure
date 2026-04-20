/**
 * LoginPage.jsx — Authentication screen
 * Control Régie 88 / Military tech aesthetic login form
 */
import React, { useState } from 'react';
import { api } from '../api/api.js';
import { IconShield, IconUser, IconKey } from './Icons.jsx';

export function LoginPage({ onLogin }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [form, setForm] = useState({ email: '', password: '', username: '', role: 'owner' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e) => {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      let data;
      if (mode === 'login') {
        data = await api.login(form.email, form.password);
      } else {
        data = await api.register(form.username, form.email, form.password, form.role);
      }
      onLogin(data.user);
    } catch (err) {
      setError(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  // Quick-fill demo credentials
  const fillDemo = (role) => {
    const creds = {
      owner: { email: 'owner@smartaccess.io', password: 'owner123' },
      guest: { email: 'guest@smartaccess.io', password: 'guest123' },
      admin: { email: 'admin@smartaccess.io', password: 'admin123' },
    };
    setForm(prev => ({ ...prev, ...creds[role] }));
    setError('');
  };

  return (
    <div style={styles.page}>
      {/* Background grid pattern */}
      <div style={styles.bgGrid} aria-hidden="true" />

      <div style={styles.card}>
        {/* Header */}
        <div style={styles.cardHeader}>
          <div style={styles.logoRow}>
            <div style={styles.logoIcon}>
              <IconShield size={20} />
            </div>
            <div>
              <div style={styles.logoTitle}>KINETIC_SECURE</div>
              <div style={styles.logoSub}>V1.0 // ACCESS TERMINAL</div>
            </div>
          </div>
          <div style={styles.systemStatus}>
            <span style={styles.statusDot} />
            <span style={styles.statusText}>SYSTEM ARMED</span>
          </div>
        </div>

        {/* Mode toggle */}
        <div style={styles.modeToggle}>
          <button
            style={{ ...styles.modeBtn, ...(mode === 'login' ? styles.modeBtnActive : {}) }}
            onClick={() => setMode('login')}
          >
            LOGIN
          </button>
          <button
            style={{ ...styles.modeBtn, ...(mode === 'register' ? styles.modeBtnActive : {}) }}
            onClick={() => setMode('register')}
          >
            REGISTER
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} style={styles.form}>
          {mode === 'register' && (
            <>
              <div className="form-group">
                <label className="form-label">Identity Handle</label>
                <input
                  className="form-input"
                  name="username"
                  type="text"
                  placeholder="username"
                  value={form.username}
                  onChange={handleChange}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Access Level</label>
                <select
                  className="form-select"
                  name="role"
                  value={form.role}
                  onChange={handleChange}
                >
                  <option value="owner">Owner</option>
                  <option value="guest">Guest</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
            </>
          )}

          <div className="form-group">
            <label className="form-label">Identification</label>
            <input
              className="form-input"
              name="email"
              type="email"
              placeholder="user@domain.sec"
              value={form.email}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Authorization Code</label>
            <input
              className="form-input"
              name="password"
              type="password"
              placeholder="••••••••"
              value={form.password}
              onChange={handleChange}
              required
            />
          </div>

          {error && (
            <div style={styles.errorBox}>
              <span style={{ marginRight: 6 }}>⚠</span>
              {error}
            </div>
          )}

          <button
            type="submit"
            className="btn btn-execute btn-full"
            disabled={loading}
            style={{ marginTop: 4 }}
          >
            {loading ? 'AUTHENTICATING...' : mode === 'login' ? 'AUTHENTICATE' : 'REGISTER IDENTITY'}
          </button>
        </form>

        {/* Demo accounts */}
        <div style={styles.demoSection}>
          <div style={styles.demoLabel}>DEMO CREDENTIALS</div>
          <div style={styles.demoRow}>
            {['owner', 'guest', 'admin'].map(role => (
              <button
                key={role}
                style={styles.demoBtn}
                onClick={() => fillDemo(role)}
                type="button"
              >
                {role.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div style={styles.footer}>
          <span style={styles.footerText}>KINETIC SECURE ©2026 — CLASSIFIED</span>
        </div>
      </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'var(--color-bg)',
    position: 'relative',
    padding: '24px',
  },
  bgGrid: {
    position: 'absolute',
    inset: 0,
    backgroundImage: `
      linear-gradient(rgba(32,5,162,0.04) 1px, transparent 1px),
      linear-gradient(90deg, rgba(32,5,162,0.04) 1px, transparent 1px)
    `,
    backgroundSize: '32px 32px',
    pointerEvents: 'none',
  },
  card: {
    background: 'var(--color-surface)',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius-lg)',
    width: '100%',
    maxWidth: 400,
    overflow: 'hidden',
    boxShadow: 'var(--shadow-lg)',
    position: 'relative',
    zIndex: 1,
  },
  cardHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '16px 20px',
    background: 'var(--color-primary)',
    borderBottom: '1px solid rgba(255,255,255,0.1)',
  },
  logoRow: { display: 'flex', alignItems: 'center', gap: 10 },
  logoIcon: {
    width: 36, height: 36,
    background: 'rgba(255,255,255,0.15)',
    borderRadius: 4,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    color: '#fff',
  },
  logoTitle: {
    fontFamily: 'var(--font-mono)',
    fontSize: 13,
    fontWeight: 700,
    letterSpacing: '0.08em',
    color: '#fff',
  },
  logoSub: {
    fontFamily: 'var(--font-mono)',
    fontSize: 9,
    color: 'rgba(255,255,255,0.6)',
    letterSpacing: '0.06em',
  },
  systemStatus: {
    display: 'flex', alignItems: 'center', gap: 5,
    background: 'rgba(229,33,18,0.2)',
    border: '1px solid rgba(229,33,18,0.4)',
    borderRadius: 20, padding: '3px 8px',
  },
  statusDot: {
    width: 6, height: 6, borderRadius: '50%',
    background: '#E52112',
    display: 'inline-block',
    animation: 'pulse-red 1.2s ease-in-out infinite',
  },
  statusText: {
    fontFamily: 'var(--font-mono)', fontSize: 8,
    fontWeight: 700, letterSpacing: '0.12em',
    color: '#E52112', textTransform: 'uppercase',
  },
  modeToggle: {
    display: 'flex',
    borderBottom: '1px solid var(--color-border)',
  },
  modeBtn: {
    flex: 1, padding: '10px', background: 'transparent', border: 'none',
    fontFamily: 'var(--font-mono)', fontSize: 10, fontWeight: 600,
    letterSpacing: '0.08em', textTransform: 'uppercase',
    color: 'var(--color-text-muted)', cursor: 'pointer',
    transition: 'all 0.15s ease',
    borderBottom: '2px solid transparent',
  },
  modeBtnActive: {
    color: 'var(--color-primary)',
    borderBottom: '2px solid var(--color-primary)',
    background: 'var(--color-primary-muted)',
  },
  form: {
    padding: '20px', display: 'flex', flexDirection: 'column', gap: 14,
  },
  errorBox: {
    background: 'var(--color-tertiary-muted)',
    border: '1px solid rgba(229,33,18,0.3)',
    borderRadius: 'var(--radius-sm)',
    padding: '8px 12px',
    fontFamily: 'var(--font-mono)',
    fontSize: 11,
    color: 'var(--color-tertiary-dark)',
  },
  demoSection: {
    padding: '0 20px 16px',
    borderTop: '1px solid var(--color-border)',
    paddingTop: 14,
  },
  demoLabel: {
    fontFamily: 'var(--font-mono)', fontSize: 8, fontWeight: 600,
    letterSpacing: '0.12em', color: 'var(--color-text-muted)',
    marginBottom: 8,
  },
  demoRow: { display: 'flex', gap: 6 },
  demoBtn: {
    flex: 1, padding: '6px', background: 'var(--color-bg-alt)',
    border: '1px solid var(--color-border)', borderRadius: 'var(--radius-sm)',
    fontFamily: 'var(--font-mono)', fontSize: 9, fontWeight: 600,
    letterSpacing: '0.06em', color: 'var(--color-text-muted)',
    cursor: 'pointer', transition: 'all 0.15s',
  },
  footer: {
    padding: '10px 20px',
    background: 'var(--color-bg-alt)',
    borderTop: '1px solid var(--color-border)',
    textAlign: 'center',
  },
  footerText: {
    fontFamily: 'var(--font-mono)', fontSize: 8, color: 'var(--color-text-faint)',
    letterSpacing: '0.08em',
  },
};
