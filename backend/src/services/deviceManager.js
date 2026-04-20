/**
 * Device State Manager — Centralized in-memory + DB state management
 * Manages all smart home device states and executes scenario-based actions
 */
const Device = require('../models/Device');
const wsManager = require('../websocket/wsManager');

// In-memory device state (fast reads, persisted to DB)
let deviceStates = {
  door: { locked: true, lastAction: null },
  light: { on: false, brightness: 0, lastAction: null },
  alarm: { active: true, triggered: false, lastAction: null },
  camera: { recording: true, operational: true, lastAction: null }
};

/**
 * Initialize device states from DB or create defaults
 */
async function initializeDevices() {
  const defaults = [
    { deviceId: 'door_main', name: 'Front Door', type: 'door', state: { locked: true }, location: 'main_entrance' },
    { deviceId: 'light_living', name: 'Living Room Light', type: 'light', state: { on: false, brightness: 0 }, location: 'living_room' },
    { deviceId: 'alarm_perimeter', name: 'Perimeter Alarm', type: 'alarm', state: { active: true, triggered: false }, location: 'perimeter' },
    { deviceId: 'camera_entrance', name: 'Entrance Camera', type: 'camera', state: { recording: true, operational: true }, location: 'main_entrance' }
  ];

  for (const def of defaults) {
    const existing = await Device.findOne({ deviceId: def.deviceId });
    if (!existing) {
      await Device.create(def);
    } else {
      // Sync in-memory state from DB
      deviceStates[def.type] = { ...deviceStates[def.type], ...existing.state };
    }
  }

  console.log('[DEVICES] Device states initialized');
  return deviceStates;
}

/**
 * Get current device states
 */
function getDeviceStates() {
  return { ...deviceStates };
}

/**
 * Update a specific device state
 */
async function updateDevice(type, newState) {
  deviceStates[type] = {
    ...deviceStates[type],
    ...newState,
    lastAction: new Date().toISOString()
  };

  // Persist to DB
  const deviceIdMap = {
    door: 'door_main',
    light: 'light_living',
    alarm: 'alarm_perimeter',
    camera: 'camera_entrance'
  };

  await Device.findOneAndUpdate(
    { deviceId: deviceIdMap[type] },
    { state: deviceStates[type], lastUpdated: new Date() }
  );

  // Broadcast update via WebSocket
  wsManager.broadcastDeviceUpdate(deviceStates);

  return deviceStates[type];
}

/**
 * Execute scenario-based actions based on AI decision
 * Returns array of actions taken
 */
async function executeScenario(decision, context) {
  const actions = [];

  switch (decision) {
    case 'ALLOW': {
      // Scenario 1: Owner/Trusted entry — unlock door, lights ON, disarm alarm
      await updateDevice('door', { locked: false });
      actions.push({ device: 'door', action: 'unlocked' });

      await updateDevice('light', { on: true, brightness: 100 });
      actions.push({ device: 'light', action: 'turned_on' });

      await updateDevice('alarm', { active: false, triggered: false });
      actions.push({ device: 'alarm', action: 'disarmed' });

      // Simulate notification
      wsManager.broadcastNotification({
        title: '🔓 Access Granted',
        body: `Welcome home! Door unlocked for ${context.user_role}.`,
        data: { decision: 'ALLOW' }
      });

      // Auto-relock after 30 seconds
      setTimeout(async () => {
        await updateDevice('door', { locked: true });
        await updateDevice('alarm', { active: true });
        wsManager.broadcastNotification({
          title: '🔒 Auto-Lock',
          body: 'Door has been automatically locked. Alarm re-armed.',
          data: { autoAction: true }
        });
      }, 30000);
      break;
    }

    case 'LIMITED': {
      // Scenario 2: Guest entry — unlock door only, limited time
      await updateDevice('door', { locked: false });
      actions.push({ device: 'door', action: 'unlocked_limited' });

      await updateDevice('light', { on: true, brightness: 50 });
      actions.push({ device: 'light', action: 'dimmed_50' });

      wsManager.broadcastNotification({
        title: '🔑 Limited Access',
        body: `Guest access granted. Limited privileges active.`,
        data: { decision: 'LIMITED' }
      });

      // Auto-relock after 15 seconds
      setTimeout(async () => {
        await updateDevice('door', { locked: true });
      }, 15000);
      break;
    }

    case 'DENY': {
      // Scenario 3: Intruder — lock everything, trigger alarm
      await updateDevice('door', { locked: true });
      actions.push({ device: 'door', action: 'locked' });

      await updateDevice('alarm', { active: true, triggered: true });
      actions.push({ device: 'alarm', action: 'triggered' });

      await updateDevice('light', { on: true, brightness: 100 });
      actions.push({ device: 'light', action: 'security_mode' });

      wsManager.broadcastNotification({
        title: '🚨 INTRUDER ALERT',
        body: 'Unauthorized access attempt detected! Alarm triggered.',
        data: { decision: 'DENY', alert: true }
      });

      // Reset alarm after 60 seconds
      setTimeout(async () => {
        await updateDevice('alarm', { triggered: false });
      }, 60000);
      break;
    }

    case 'ALERT': {
      // Scenario 4: Suspicious — alert but don't unlock
      await updateDevice('door', { locked: true });
      actions.push({ device: 'door', action: 'locked' });

      await updateDevice('alarm', { active: true, triggered: false });
      actions.push({ device: 'alarm', action: 'armed_alert' });

      wsManager.broadcastNotification({
        title: '⚠️ Suspicious Activity',
        body: 'Unusual access pattern detected. Monitoring active.',
        data: { decision: 'ALERT' }
      });
      break;
    }
  }

  return actions;
}

/**
 * Simulate camera failure — triggers OTP fallback
 */
async function simulateCameraFailure() {
  await updateDevice('camera', { operational: false, recording: false });

  wsManager.broadcastNotification({
    title: '📷 Camera Failure',
    body: 'Entrance camera offline. OTP verification required.',
    data: { cameraFailure: true, otpRequired: true }
  });

  wsManager.broadcastAlert({
    type: 'device_failure',
    severity: 'high',
    message: 'Camera system failure detected. Fallback to OTP verification.',
    device: 'camera'
  });

  return { cameraOperational: false, otpRequired: true };
}

/**
 * Manual override — owner/admin force device state
 */
async function manualOverride(type, newState) {
  await updateDevice(type, newState);
  
  wsManager.broadcastNotification({
    title: '🔧 Manual Override',
    body: `${type} state manually changed.`,
    data: { manualOverride: true, device: type }
  });

  return deviceStates[type];
}

/**
 * Reset all devices to default secure state
 */
async function resetToDefault() {
  await updateDevice('door', { locked: true });
  await updateDevice('light', { on: false, brightness: 0 });
  await updateDevice('alarm', { active: true, triggered: false });
  await updateDevice('camera', { recording: true, operational: true });
  return deviceStates;
}

module.exports = {
  initializeDevices,
  getDeviceStates,
  updateDevice,
  executeScenario,
  simulateCameraFailure,
  manualOverride,
  resetToDefault
};
