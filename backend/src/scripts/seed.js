/**
 * Database Seed Script
 * Creates default users and devices for demo/testing
 * Run: npm run seed
 */
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');
const Device = require('../models/Device');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/smartaccess';

const defaultUsers = [
  {
    username: 'owner_arnav',
    email: 'owner@smartaccess.io',
    password: 'owner123',
    role: 'owner',
    deviceId: 'device_owner_001',
    trustedDevice: true
  },
  {
    username: 'admin_system',
    email: 'admin@smartaccess.io',
    password: 'admin123',
    role: 'admin',
    deviceId: 'device_admin_001',
    trustedDevice: true
  },
  {
    username: 'guest_visitor',
    email: 'guest@smartaccess.io',
    password: 'guest123',
    role: 'guest',
    deviceId: 'device_guest_001',
    trustedDevice: false
  },
  {
    username: 'unknown_user',
    email: 'unknown@smartaccess.io',
    password: 'unknown123',
    role: 'unknown',
    deviceId: null,
    trustedDevice: false
  }
];

const defaultDevices = [
  { deviceId: 'door_main', name: 'Front Door', type: 'door', state: { locked: true }, location: 'main_entrance' },
  { deviceId: 'light_living', name: 'Living Room Light', type: 'light', state: { on: false, brightness: 0 }, location: 'living_room' },
  { deviceId: 'alarm_perimeter', name: 'Perimeter Alarm', type: 'alarm', state: { active: true, triggered: false }, location: 'perimeter' },
  { deviceId: 'camera_entrance', name: 'Entrance Camera', type: 'camera', state: { recording: true, operational: true }, location: 'main_entrance' }
];

async function seed() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('[SEED] Connected to MongoDB');

    // Clear existing data
    await User.deleteMany({});
    await Device.deleteMany({});
    console.log('[SEED] Cleared existing users and devices');

    // Create users
    for (const userData of defaultUsers) {
      const user = await User.create(userData);
      console.log(`[SEED] Created user: ${user.username} (${user.role})`);
    }

    // Create devices
    for (const deviceData of defaultDevices) {
      const device = await Device.create(deviceData);
      console.log(`[SEED] Created device: ${device.name} (${device.type})`);
    }

    console.log('\n[SEED] ✅ Database seeded successfully!');
    console.log('\nTest Accounts:');
    console.log('  Owner: owner@smartaccess.io / owner123');
    console.log('  Admin: admin@smartaccess.io / admin123');
    console.log('  Guest: guest@smartaccess.io / guest123');
    console.log('  Unknown: unknown@smartaccess.io / unknown123');

    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error('[SEED] Error:', error);
    process.exit(1);
  }
}

seed();
