/**
 * OtpPanel.jsx — OTP Fallback Verification (Scenario 4: Camera Failure)
 * Triggered when camera fails. Allows access via OTP code.
 */
import React, { useState } from 'react';
import { api } from '../api/api.js';
import { IconKey, IconCamera, IconShield } from './Icons.jsx';

export function OtpPanel({ onVerified, onClose }) {
  const [step, setStep] = useState('idle'); // 'idle' | 'generated' | 'verified'
  const [otp, setOtp] = useState('');
  const [inputOtp, setInputOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [expiry, setExpiry] = useState('');

  const generateOtp = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.generateOtp();
      setOtp(data.otp); // In prod, this wouldn't be shown
      setExpiry(data.expiresIn);
      setStep('generated');
    } catch (err) {
      setError(err.message || 'Failed to generate OTP');
    } finally {
      setLoading(false);
    }
  };

  const verifyOtp = async () => {
    if (!inputOtp) { setError('Enter OTP'); return; }
    setLoading(true);
    setError('');
    try {
      await api.verifyOtp(inputOtp);
      setStep('verified');
      setTimeout(() => onVerified?.(), 1500);
    } catch (err) {
      setError(err.message || 'Invalid OTP');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.overlay}>
      <div style={styles.modal}>
        {/* Header */}
        <div style={styles.header}>
          <div style={styles.headerLeft}>
            <div style={styles.cameraIcon}>
              <IconCamera size={18} />
            </div>
            <div>
              <div style={styles.headerTitle}>CAMERA FAILURE</div>
              <div style={styles.headerSub}>OTP FALLBACK ACTIVATED</div>
            </div>
          </div>
          <button onClick={onClose} style={styles.closeBtn}>✕</button>
        </div>

        {/* Warning banner */}
        <div style={styles.warningBanner}>
          <IconKey size={14} />
          <span>Primary identification offline. One-Time Password required for access.</span>
        </div>

        {step === 'idle' && (
          <div style={styles.body}>
            <p style={styles.desc}>
              The entrance camera is offline. Generate a secure OTP to authenticate. 
              In production, this would be sent via SMS to your registered device.
            </p>
            {error && <div style={styles.error}>⚠ {error}</div>}
            <button
              className="btn btn-primary btn-full"
              onClick={generateOtp}
              disabled={loading}
            >
              {loading ? 'GENERATING...' : 'GENERATE OTP'}
            </button>
          </div>
        )}

        {step === 'generated' && (
          <div style={styles.body}>
            {/* Demo: show OTP (production would send via SMS) */}
            <div style={styles.otpDisplay}>
              <div style={styles.otpLabel}>DEMO — Your OTP (sent via SMS in prod)</div>
              <div style={styles.otpCode}>{otp}</div>
              <div style={styles.otpExpiry}>Expires in: {expiry}</div>
            </div>

            <div className="form-group">
              <label className="form-label">Enter OTP Code</label>
              <input
                className="form-input"
                type="text"
                maxLength={6}
                placeholder="000000"
                value={inputOtp}
                onChange={e => setInputOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                style={{ letterSpacing: '0.3em', fontSize: 18, textAlign: 'center', fontFamily: 'var(--font-mono)' }}
              />
            </div>
            {error && <div style={styles.error}>⚠ {error}</div>}
            <button
              className="btn btn-primary btn-full"
              onClick={verifyOtp}
              disabled={loading || inputOtp.length < 6}
            >
              {loading ? 'VERIFYING...' : 'VERIFY & GRANT ACCESS'}
            </button>
          </div>
        )}

        {step === 'verified' && (
          <div style={{ ...styles.body, textAlign: 'center', padding: '32px 20px' }}>
            <div style={styles.successIcon}><IconShield size={40} /></div>
            <div style={styles.successTitle}>ACCESS GRANTED</div>
            <div style={styles.successSub}>OTP verification successful.</div>
          </div>
        )}
      </div>
    </div>
  );
}

const styles = {
  overlay: {
    position: 'fixed', inset: 0, zIndex: 500,
    background: 'rgba(13,14,26,0.75)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    padding: 20,
  },
  modal: {
    background: 'var(--color-surface)',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius-lg)',
    width: '100%', maxWidth: 380,
    boxShadow: 'var(--shadow-lg)',
    overflow: 'hidden',
    animation: 'slide-in-up 0.25s ease',
  },
  header: {
    background: 'var(--color-tertiary)',
    padding: '14px 16px',
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
  },
  headerLeft: { display: 'flex', alignItems: 'center', gap: 10 },
  cameraIcon: {
    width: 32, height: 32,
    background: 'rgba(0,0,0,0.2)',
    borderRadius: 4,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    color: '#fff',
  },
  headerTitle: {
    fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 700,
    letterSpacing: '0.08em', color: '#fff',
  },
  headerSub: {
    fontFamily: 'var(--font-mono)', fontSize: 8, color: 'rgba(255,255,255,0.7)',
    letterSpacing: '0.05em',
  },
  closeBtn: {
    background: 'rgba(255,255,255,0.15)', border: 'none',
    color: '#fff', width: 26, height: 26, borderRadius: 4,
    cursor: 'pointer', fontWeight: 700, fontSize: 12,
  },
  warningBanner: {
    background: 'rgba(229,33,18,0.08)',
    borderBottom: '1px solid rgba(229,33,18,0.2)',
    padding: '10px 16px',
    display: 'flex', alignItems: 'center', gap: 8,
    fontFamily: 'var(--font-mono)', fontSize: 10,
    color: 'var(--color-tertiary-dark)',
  },
  body: { padding: '20px 20px', display: 'flex', flexDirection: 'column', gap: 14 },
  desc: {
    fontFamily: 'var(--font-mono)', fontSize: 11, lineHeight: 1.6,
    color: 'var(--color-text-muted)',
  },
  error: {
    background: 'var(--color-tertiary-muted)',
    border: '1px solid rgba(229,33,18,0.3)',
    borderRadius: 'var(--radius-sm)',
    padding: '8px 12px',
    fontFamily: 'var(--font-mono)', fontSize: 10,
    color: 'var(--color-tertiary-dark)',
  },
  otpDisplay: {
    background: 'var(--color-primary)',
    borderRadius: 'var(--radius-sm)',
    padding: '16px', textAlign: 'center',
  },
  otpLabel: {
    fontFamily: 'var(--font-mono)', fontSize: 8, fontWeight: 600,
    color: 'rgba(255,255,255,0.6)', letterSpacing: '0.08em',
    marginBottom: 8,
  },
  otpCode: {
    fontFamily: 'var(--font-mono)', fontSize: 28, fontWeight: 700,
    color: '#fff', letterSpacing: '0.3em',
  },
  otpExpiry: {
    fontFamily: 'var(--font-mono)', fontSize: 9,
    color: 'rgba(255,255,255,0.5)', marginTop: 6,
  },
  successIcon: { color: 'var(--color-secondary)', marginBottom: 12 },
  successTitle: {
    fontFamily: 'var(--font-headline)', fontSize: 18, fontWeight: 700,
    color: 'var(--color-secondary)', letterSpacing: '0.05em',
  },
  successSub: {
    fontFamily: 'var(--font-mono)', fontSize: 11,
    color: 'var(--color-text-muted)', marginTop: 4,
  },
};
