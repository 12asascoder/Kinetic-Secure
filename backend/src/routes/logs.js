/**
 * Logs & Alerts Routes
 * GET /api/logs — Get access logs with pagination
 * GET /api/logs/alerts — Get security alerts
 * POST /api/logs/alerts/:id/acknowledge — Acknowledge an alert
 * GET /api/logs/stats — Get system statistics
 */
const express = require('express');
const AccessLog = require('../models/AccessLog');
const Alert = require('../models/Alert');
const { authenticate, authorize } = require('../middleware/auth');
const wsManager = require('../websocket/wsManager');

const router = express.Router();

/**
 * GET /api/logs
 * Get paginated access logs
 */
router.get('/', authenticate, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    // Filter options
    const filter = {};
    if (req.query.decision) filter.decision = req.query.decision.toUpperCase();
    if (req.query.userId) filter.userId = req.query.userId;
    if (req.query.suspicious === 'true') filter.suspicious = true;

    // Non-admin/owner can only see their own logs
    if (!['admin', 'owner'].includes(req.user.role)) {
      filter.userId = req.user._id;
    }

    const [logs, total] = await Promise.all([
      AccessLog.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      AccessLog.countDocuments(filter)
    ]);

    res.json({
      success: true,
      data: {
        logs,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    console.error('[LOGS] Fetch error:', error.message);
    res.status(500).json({ success: false, error: 'Failed to fetch logs.' });
  }
});

/**
 * GET /api/logs/alerts
 * Get security alerts
 */
router.get('/alerts', authenticate, authorize('owner', 'admin'), async (req, res) => {
  try {
    const filter = {};
    if (req.query.severity) filter.severity = req.query.severity;
    if (req.query.acknowledged === 'false') filter.acknowledged = false;

    const alerts = await Alert.find(filter)
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    res.json({
      success: true,
      data: { alerts }
    });
  } catch (error) {
    console.error('[LOGS] Alerts fetch error:', error.message);
    res.status(500).json({ success: false, error: 'Failed to fetch alerts.' });
  }
});

/**
 * POST /api/logs/alerts/:id/acknowledge
 * Acknowledge a security alert
 */
router.post('/alerts/:id/acknowledge', authenticate, authorize('owner', 'admin'), async (req, res) => {
  try {
    const alert = await Alert.findByIdAndUpdate(
      req.params.id,
      {
        acknowledged: true,
        acknowledgedBy: req.user._id,
        acknowledgedAt: new Date()
      },
      { new: true }
    );

    if (!alert) {
      return res.status(404).json({ success: false, error: 'Alert not found.' });
    }

    res.json({
      success: true,
      data: { alert }
    });
  } catch (error) {
    console.error('[LOGS] Acknowledge error:', error.message);
    res.status(500).json({ success: false, error: 'Failed to acknowledge alert.' });
  }
});

/**
 * GET /api/logs/stats
 * Get system statistics and metrics
 */
router.get('/stats', authenticate, authorize('owner', 'admin'), async (req, res) => {
  try {
    const [totalLogs, decisions, recentAlerts, wsStats] = await Promise.all([
      AccessLog.countDocuments(),
      AccessLog.aggregate([
        { $group: { _id: '$decision', count: { $sum: 1 } } }
      ]),
      Alert.countDocuments({ acknowledged: false }),
      Promise.resolve(wsManager.getStats())
    ]);

    const decisionCounts = {};
    decisions.forEach(d => { decisionCounts[d._id] = d.count; });

    res.json({
      success: true,
      data: {
        totalAccessAttempts: totalLogs,
        decisionBreakdown: decisionCounts,
        pendingAlerts: recentAlerts,
        activeConnections: wsStats,
        serverUptime: process.uptime()
      }
    });
  } catch (error) {
    console.error('[LOGS] Stats error:', error.message);
    res.status(500).json({ success: false, error: 'Failed to fetch stats.' });
  }
});

module.exports = router;
