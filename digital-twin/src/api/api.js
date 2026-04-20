/**
 * api.js — Typed API client for SmartAccess Backend
 */

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

let authToken = localStorage.getItem('sa_token') || null;

function setToken(token) {
  authToken = token;
  if (token) localStorage.setItem('sa_token', token);
  else localStorage.removeItem('sa_token');
}

function getToken() { return authToken; }

async function request(method, path, body) {
  const headers = { 'Content-Type': 'application/json' };
  if (authToken) headers['Authorization'] = `Bearer ${authToken}`;

  const resp = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await resp.json();
  if (!resp.ok) throw new Error(data.error || `HTTP ${resp.status}`);
  return data;
}

export const api = {
  // ── Auth ──────────────────────────────────────
  async login(email, password) {
    const res = await request('POST', '/auth/login', { email, password });
    setToken(res.data.token);
    return res.data;
  },

  async register(username, email, password, role = 'guest') {
    const res = await request('POST', '/auth/register', { username, email, password, role });
    setToken(res.data.token);
    return res.data;
  },

  async me() {
    const res = await request('GET', '/auth/me');
    return res.data.user;
  },

  async bindDevice(deviceId) {
    const res = await request('POST', '/auth/bind-device', { deviceId });
    return res.data;
  },

  async generateOtp() {
    const res = await request('POST', '/auth/generate-otp', {});
    return res.data;
  },

  async verifyOtp(otp) {
    const res = await request('POST', '/auth/verify-otp', { otp });
    return res.data;
  },

  logout() {
    setToken(null);
  },

  // ── Access ─────────────────────────────────────
  async requestAccess(params) {
    const res = await request('POST', '/access/request', params);
    return res.data;
  },

  async getDevices() {
    const res = await request('GET', '/access/devices');
    return res.data.devices;
  },

  async manualOverride(device, state) {
    const res = await request('POST', '/access/manual-override', { device, state });
    return res.data;
  },

  async simulateFailure() {
    const res = await request('POST', '/access/simulate-failure', {});
    return res.data;
  },

  async resetDevices() {
    const res = await request('POST', '/access/reset-devices', {});
    return res.data;
  },

  // ── Logs ───────────────────────────────────────
  async getLogs(params = {}) {
    const qs = new URLSearchParams(params).toString();
    const res = await request('GET', `/logs?${qs}`);
    // If user is owner/admin, also fetch alerts
    let alerts = [];
    try {
      const alertRes = await request('GET', '/logs/alerts');
      alerts = alertRes.data?.alerts || [];
    } catch (_) {
      // guests can't access alerts — that's fine
    }
    return { ...(res.data || {}), alerts };
  },

  async getAlerts() {
    const res = await request('GET', '/logs/alerts');
    return res.data;
  },

  // ── Health ─────────────────────────────────────
  async health() {
    const res = await request('GET', '/health');
    return res.data;
  },

  getToken,
  setToken,
  isAuthenticated: () => !!authToken,
};
