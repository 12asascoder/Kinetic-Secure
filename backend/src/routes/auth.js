/**
 * Authentication Routes
 * POST /api/auth/register — Register new user
 * POST /api/auth/login — Login + JWT
 * POST /api/auth/bind-device — Bind device ID to user
 * POST /api/auth/verify-otp — OTP fallback verification
 */
const express = require('express');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const User = require('../models/User');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

/**
 * POST /api/auth/register
 * Register a new user account
 */
router.post('/register', async (req, res) => {
  try {
    const { username, email, password, role } = req.body;

    // Validate required fields
    if (!username || !email || !password) {
      return res.status(400).json({
        success: false,
        error: 'Username, email, and password are required.'
      });
    }

    // Check for existing user
    const existingUser = await User.findOne({
      $or: [{ email }, { username }]
    });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        error: 'User with this email or username already exists.'
      });
    }

    // Create user
    const user = await User.create({
      username,
      email,
      password,
      role: role || 'guest'
    });

    // Generate JWT
    const token = jwt.sign(
      { userId: user._id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
    );

    res.status(201).json({
      success: true,
      data: {
        user: user.toJSON(),
        token
      }
    });
  } catch (error) {
    console.error('[AUTH] Registration error:', error.message);
    res.status(500).json({ success: false, error: 'Registration failed.' });
  }
});

/**
 * POST /api/auth/login
 * Authenticate user and return JWT
 */
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        error: 'Email and password are required.'
      });
    }

    // Find user
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({
        success: false,
        error: 'Invalid credentials.'
      });
    }

    // Verify password
    const isValid = await user.comparePassword(password);
    if (!isValid) {
      return res.status(401).json({
        success: false,
        error: 'Invalid credentials.'
      });
    }

    // Update last login
    user.lastLogin = new Date();
    await user.save();

    // Generate JWT
    const token = jwt.sign(
      { userId: user._id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
    );

    res.json({
      success: true,
      data: {
        user: user.toJSON(),
        token
      }
    });
  } catch (error) {
    console.error('[AUTH] Login error:', error.message);
    res.status(500).json({ success: false, error: 'Login failed.' });
  }
});

/**
 * POST /api/auth/bind-device
 * Bind a device ID to the authenticated user
 */
router.post('/bind-device', authenticate, async (req, res) => {
  try {
    const { deviceId } = req.body;
    const finalDeviceId = deviceId || uuidv4();

    req.user.deviceId = finalDeviceId;
    req.user.trustedDevice = true;
    await req.user.save();

    res.json({
      success: true,
      data: {
        deviceId: finalDeviceId,
        trustedDevice: true,
        message: 'Device bound successfully.'
      }
    });
  } catch (error) {
    console.error('[AUTH] Device binding error:', error.message);
    res.status(500).json({ success: false, error: 'Device binding failed.' });
  }
});

/**
 * POST /api/auth/generate-otp
 * Generate OTP for fallback verification (camera failure scenario)
 */
router.post('/generate-otp', authenticate, async (req, res) => {
  try {
    // Generate 6-digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiryMinutes = parseInt(process.env.OTP_EXPIRY_MINUTES) || 5;

    req.user.otpCode = otp;
    req.user.otpExpiry = new Date(Date.now() + expiryMinutes * 60 * 1000);
    await req.user.save();

    // In production, this would be sent via SMS/email
    // For demo, we return it directly
    res.json({
      success: true,
      data: {
        otp, // Remove in production — sent via SMS/email
        expiresIn: `${expiryMinutes} minutes`,
        message: 'OTP generated. In production, this would be sent via SMS.'
      }
    });
  } catch (error) {
    console.error('[AUTH] OTP generation error:', error.message);
    res.status(500).json({ success: false, error: 'OTP generation failed.' });
  }
});

/**
 * POST /api/auth/verify-otp
 * Verify OTP for fallback access
 */
router.post('/verify-otp', authenticate, async (req, res) => {
  try {
    const { otp } = req.body;

    if (!otp) {
      return res.status(400).json({
        success: false,
        error: 'OTP is required.'
      });
    }

    if (!req.user.otpCode || !req.user.otpExpiry) {
      return res.status(400).json({
        success: false,
        error: 'No OTP pending. Generate one first.'
      });
    }

    // Check expiry
    if (new Date() > req.user.otpExpiry) {
      req.user.otpCode = null;
      req.user.otpExpiry = null;
      await req.user.save();
      return res.status(400).json({
        success: false,
        error: 'OTP expired. Generate a new one.'
      });
    }

    // Verify OTP
    if (otp !== req.user.otpCode) {
      return res.status(400).json({
        success: false,
        error: 'Invalid OTP.'
      });
    }

    // Clear OTP
    req.user.otpCode = null;
    req.user.otpExpiry = null;
    await req.user.save();

    res.json({
      success: true,
      data: {
        verified: true,
        message: 'OTP verified successfully. Access granted via fallback.'
      }
    });
  } catch (error) {
    console.error('[AUTH] OTP verification error:', error.message);
    res.status(500).json({ success: false, error: 'OTP verification failed.' });
  }
});

/**
 * GET /api/auth/me
 * Get current user profile
 */
router.get('/me', authenticate, async (req, res) => {
  res.json({
    success: true,
    data: { user: req.user.toJSON() }
  });
});

module.exports = router;
