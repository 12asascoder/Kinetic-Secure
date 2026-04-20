/**
 * Device Model — Registered devices in the smart home system
 * Tracks door, lights, alarm, camera states
 */
const mongoose = require('mongoose');

const deviceSchema = new mongoose.Schema({
  deviceId: {
    type: String,
    required: true,
    unique: true
  },
  name: {
    type: String,
    required: true
  },
  type: {
    type: String,
    enum: ['door', 'light', 'alarm', 'camera', 'sensor'],
    required: true
  },
  state: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
    // door: { locked: true/false }
    // light: { on: true/false, brightness: 0-100 }
    // alarm: { active: true/false, triggered: true/false }
    // camera: { recording: true/false, operational: true/false }
  },
  location: {
    type: String,
    default: 'main_entrance'
  },
  boundToUser: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  lastUpdated: {
    type: Date,
    default: Date.now
  },
  isOnline: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Device', deviceSchema);
