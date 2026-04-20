/**
 * AccessLog Model — Immutable audit trail of all access attempts
 * Records AI decisions, context, and outcomes
 */
const mongoose = require('mongoose');

const accessLogSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  username: {
    type: String,
    required: true
  },
  userRole: {
    type: String,
    enum: ['owner', 'guest', 'admin', 'unknown'],
    required: true
  },
  // Context sent to AI engine
  context: {
    user_role: { type: String, required: true },
    time_of_day: { type: String, enum: ['day', 'night'], required: true },
    proximity: { type: String, enum: ['near', 'far'], required: true },
    trusted_device: { type: Boolean, required: true }
  },
  // AI engine response
  decision: {
    type: String,
    enum: ['ALLOW', 'DENY', 'ALERT', 'LIMITED'],
    required: true
  },
  decisionCode: {
    type: Number,
    enum: [0, 1, 2, 3],
    required: true
  },
  confidence: {
    type: Number,
    min: 0,
    max: 1,
    required: true
  },
  explanation: {
    type: String,
    default: ''
  },
  // Actions taken by the system
  actionsTaken: [{
    device: String,
    action: String,
    timestamp: { type: Date, default: Date.now }
  }],
  // Flags
  suspicious: {
    type: Boolean,
    default: false
  },
  manualOverride: {
    type: Boolean,
    default: false
  },
  otpVerified: {
    type: Boolean,
    default: false
  },
  ipAddress: {
    type: String,
    default: 'unknown'
  }
}, {
  timestamps: true
});

// Index for efficient querying
accessLogSchema.index({ createdAt: -1 });
accessLogSchema.index({ userId: 1, createdAt: -1 });
accessLogSchema.index({ decision: 1 });

module.exports = mongoose.model('AccessLog', accessLogSchema);
