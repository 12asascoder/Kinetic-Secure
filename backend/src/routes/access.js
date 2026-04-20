/**
 * Access Control Routes
 * POST /api/access/request — Submit access request → AI decision → execute scenario
 * POST /api/access/manual-override — Owner/admin force device state
 * POST /api/access/simulate-failure — Simulate camera failure
 * POST /api/access/reset-devices — Reset all devices to default
 * GET  /api/access/devices — Get current device states
 */
const express = require('express');
const axios = require('axios');
const AccessLog = require('../models/AccessLog');
const Alert = require('../models/Alert');
const { authenticate, authorize } = require('../middleware/auth');
const deviceManager = require('../services/deviceManager');
const wsManager = require('../websocket/wsManager');

const router = express.Router();

/**
 * POST /api/access/request
 * Core endpoint — processes access request through AI engine
 */
router.post('/request', authenticate, async (req, res) => {
  try {
    const { time_of_day, proximity, trusted_device } = req.body;
    const user = req.user;

    // Build context for AI engine
    const context = {
      user_role: user.role,
      time_of_day: time_of_day || (new Date().getHours() >= 6 && new Date().getHours() < 18 ? 'day' : 'night'),
      proximity: proximity || 'far',
      trusted_device: trusted_device !== undefined ? trusted_device : user.trustedDevice
    };

    let aiResponse;
    try {
      // Call Python AI Engine
      const aiResult = await axios.post(
        `${process.env.AI_ENGINE_URL}/predict`,
        context,
        { timeout: 5000 }
      );
      aiResponse = aiResult.data;
    } catch (aiError) {
      console.error('[ACCESS] AI Engine unavailable, using fallback rules:', aiError.message);
      // Fallback rule-based decision if AI engine is down
      aiResponse = fallbackDecision(context);
    }

    const decisionMap = { 0: 'DENY', 1: 'ALLOW', 2: 'ALERT', 3: 'LIMITED' };
    const decision = decisionMap[aiResponse.decision] || 'DENY';

    // Suspicious activity detection (rule-based)
    const suspicious = detectSuspiciousActivity(context, decision);

    // Execute scenario-based device actions
    const actionsTaken = await deviceManager.executeScenario(decision, context);

    // Create access log
    const logEntry = await AccessLog.create({
      userId: user._id,
      username: user.username,
      userRole: user.role,
      context,
      decision,
      decisionCode: aiResponse.decision,
      confidence: aiResponse.confidence || 0,
      explanation: aiResponse.explanation || '',
      actionsTaken,
      suspicious,
      ipAddress: req.ip || req.connection.remoteAddress
    });

    // If suspicious, create alert
    if (suspicious) {
      const alert = await Alert.create({
        type: decision === 'DENY' ? 'intrusion' : 'suspicious_activity',
        severity: decision === 'DENY' ? 'critical' : 'high',
        message: `Suspicious access attempt by ${user.username} (${user.role}). Decision: ${decision}`,
        details: { context, decision, confidence: aiResponse.confidence },
        relatedLogId: logEntry._id,
        relatedUserId: user._id
      });
      wsManager.broadcastAlert(alert);
    }

    // Broadcast log via WebSocket
    wsManager.broadcastLog(logEntry);
    wsManager.broadcastAccessDecision({
      decision,
      confidence: aiResponse.confidence,
      explanation: aiResponse.explanation,
      context,
      user: { username: user.username, role: user.role },
      actions: actionsTaken,
      suspicious
    });

    res.json({
      success: true,
      data: {
        decision,
        decisionCode: aiResponse.decision,
        confidence: aiResponse.confidence,
        explanation: aiResponse.explanation,
        actions: actionsTaken,
        suspicious,
        devices: deviceManager.getDeviceStates(),
        logId: logEntry._id
      }
    });
  } catch (error) {
    console.error('[ACCESS] Request processing error:', error.message);
    res.status(500).json({ success: false, error: 'Access request processing failed.' });
  }
});

/**
 * GET /api/access/devices
 * Get current state of all devices
 */
router.get('/devices', authenticate, async (req, res) => {
  res.json({
    success: true,
    data: { devices: deviceManager.getDeviceStates() }
  });
});

/**
 * POST /api/access/manual-override
 * Owner/Admin can manually control any device
 */
router.post('/manual-override', authenticate, authorize('owner', 'admin'), async (req, res) => {
  try {
    const { device, state } = req.body;

    if (!device || !state) {
      return res.status(400).json({
        success: false,
        error: 'Device type and state are required.'
      });
    }

    const validDevices = ['door', 'light', 'alarm', 'camera'];
    if (!validDevices.includes(device)) {
      return res.status(400).json({
        success: false,
        error: `Invalid device. Valid: ${validDevices.join(', ')}`
      });
    }

    const updatedState = await deviceManager.manualOverride(device, state);

    // Log the manual override
    await AccessLog.create({
      userId: req.user._id,
      username: req.user.username,
      userRole: req.user.role,
      context: {
        user_role: req.user.role,
        time_of_day: new Date().getHours() >= 6 && new Date().getHours() < 18 ? 'day' : 'night',
        proximity: 'near',
        trusted_device: true
      },
      decision: 'ALLOW',
      decisionCode: 1,
      confidence: 1.0,
      explanation: `Manual override: ${device} → ${JSON.stringify(state)}`,
      actionsTaken: [{ device, action: 'manual_override' }],
      manualOverride: true,
      ipAddress: req.ip
    });

    res.json({
      success: true,
      data: {
        device,
        state: updatedState,
        allDevices: deviceManager.getDeviceStates()
      }
    });
  } catch (error) {
    console.error('[ACCESS] Manual override error:', error.message);
    res.status(500).json({ success: false, error: 'Manual override failed.' });
  }
});

/**
 * POST /api/access/simulate-failure
 * Simulate camera failure — triggers OTP fallback flow
 */
router.post('/simulate-failure', authenticate, authorize('owner', 'admin'), async (req, res) => {
  try {
    const result = await deviceManager.simulateCameraFailure();

    await Alert.create({
      type: 'device_failure',
      severity: 'high',
      message: 'Camera system failure — OTP fallback activated',
      details: result,
      relatedUserId: req.user._id
    });

    res.json({
      success: true,
      data: {
        ...result,
        message: 'Camera failure simulated. OTP verification now required for access.',
        devices: deviceManager.getDeviceStates()
      }
    });
  } catch (error) {
    console.error('[ACCESS] Simulate failure error:', error.message);
    res.status(500).json({ success: false, error: 'Simulation failed.' });
  }
});

/**
 * POST /api/access/reset-devices
 * Reset all devices to secure default state
 */
router.post('/reset-devices', authenticate, authorize('owner', 'admin'), async (req, res) => {
  try {
    const devices = await deviceManager.resetToDefault();
    res.json({
      success: true,
      data: { devices, message: 'All devices reset to default state.' }
    });
  } catch (error) {
    console.error('[ACCESS] Reset error:', error.message);
    res.status(500).json({ success: false, error: 'Reset failed.' });
  }
});

/**
 * POST /api/access/grant-guest
 * Provision a guest via phone number and map to device ID
 */
router.post('/grant-guest', authenticate, authorize('owner', 'admin'), async (req, res) => {
  try {
    const { phoneNumber, targetDeviceId } = req.body;
    if (!phoneNumber) return res.status(400).json({ success: false, error: 'Phone number required' });
    
    const User = require('../models/User');
    let guestUser = await User.findOne({ phoneNumber });
    let isNew = false;
    
    if (!guestUser) {
      guestUser = await User.create({
        username: `guest_${phoneNumber.slice(-4)}`,
        email: `guest_${phoneNumber.slice(-4)}@smartaccess.io`,
        password: `pass_${phoneNumber.slice(-4)}`,
        role: 'guest',
        phoneNumber,
        deviceId: targetDeviceId || `dev_guest_${Date.now().toString().slice(-4)}`,
        trustedDevice: true
      });
      isNew = true;
    } else if (targetDeviceId) {
      guestUser.deviceId = targetDeviceId;
      await guestUser.save();
    }
    
    wsManager.broadcastAlert({
      type: 'provisioning',
      severity: 'low',
      message: `Guest access provisioned for ${phoneNumber}`,
      details: { mappingId: guestUser._id, deviceId: guestUser.deviceId, isNew }
    });

    res.json({
      success: true,
      data: {
        mappingId: guestUser._id,
        username: guestUser.username,
        deviceId: guestUser.deviceId,
        message: 'Guest mapped successfully'
      }
    });
  } catch (error) {
    console.error('[ACCESS] Grant guest error:', error.message);
    res.status(500).json({ success: false, error: 'Failed to provision guest' });
  }
});

/**
 * Fallback decision engine — used when AI service is unavailable
 */
function fallbackDecision(context) {
  let decision = 0; // DENY by default
  let confidence = 0.5;
  let explanation = 'AI engine unavailable — using rule-based fallback. ';

  if (context.user_role === 'owner' && context.trusted_device) {
    decision = 1; // ALLOW
    confidence = 0.85;
    explanation += 'Owner with trusted device → ALLOW.';
  } else if (context.user_role === 'guest' && context.proximity === 'near' && context.time_of_day === 'day') {
    decision = 3; // LIMITED
    confidence = 0.70;
    explanation += 'Guest nearby during daytime → LIMITED access.';
  } else if (context.user_role === 'unknown') {
    decision = 0; // DENY
    confidence = 0.95;
    explanation += 'Unknown user → DENY.';
  } else {
    decision = 2; // ALERT
    confidence = 0.60;
    explanation += 'Unrecognized pattern → ALERT for review.';
  }

  return { decision, confidence, explanation };
}

/**
 * Suspicious activity detection — rule-based heuristics
 */
function detectSuspiciousActivity(context, decision) {
  // Night + far + unknown = suspicious
  if (context.time_of_day === 'night' && context.proximity === 'far' && context.user_role === 'unknown') {
    return true;
  }
  // Untrusted device at night
  if (context.time_of_day === 'night' && !context.trusted_device) {
    return true;
  }
  // Unknown user regardless
  if (context.user_role === 'unknown') {
    return true;
  }
  // Denied access
  if (decision === 'DENY') {
    return true;
  }
  return false;
}

module.exports = router;
