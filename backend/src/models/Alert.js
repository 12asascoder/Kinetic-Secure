/**
 * Alert Model — Security alerts triggered by the system
 * Tracks intrusion attempts, suspicious activity, device failures
 */
const mongoose = require('mongoose');

const alertSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: ['intrusion', 'suspicious_activity', 'device_failure', 'unauthorized_access', 'otp_fallback', 'manual_override'],
    required: true
  },
  severity: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical'],
    required: true
  },
  message: {
    type: String,
    required: true
  },
  details: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  relatedLogId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'AccessLog',
    default: null
  },
  relatedUserId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  acknowledged: {
    type: Boolean,
    default: false
  },
  acknowledgedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  acknowledgedAt: {
    type: Date,
    default: null
  }
}, {
  timestamps: true
});

alertSchema.index({ createdAt: -1 });
alertSchema.index({ severity: 1, acknowledged: 1 });

module.exports = mongoose.model('Alert', alertSchema);
