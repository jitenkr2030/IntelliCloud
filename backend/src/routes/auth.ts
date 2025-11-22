import express from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { body, validationResult } from 'express-validator';
import { getDatabase } from '../services/database';
import { getRedis, session } from '../services/redis';
import { authMiddleware, AuthenticatedRequest } from '../middleware/auth';
import { asyncHandler } from '../middleware/errorHandler';
import { logger } from '../utils/logger';
import { v4 as uuidv4 } from 'uuid';

const router = express.Router();

// Validation rules
const registerValidation = [
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 8 }).matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/),
  body('username').isLength({ min: 3, max: 30 }).matches(/^[a-zA-Z0-9_-]+$/),
  body('fullName').optional().isLength({ max: 100 })
];

const loginValidation = [
  body('email').isEmail().normalizeEmail(),
  body('password').notEmpty()
];

// Register new user
router.post('/register', registerValidation, asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const { email, password, username, fullName } = req.body;
  const db = getDatabase();

  // Check if user already exists
  const existingUser = await db('users')
    .where({ email })
    .orWhere({ username })
    .first();

  if (existingUser) {
    return res.status(409).json({ 
      error: 'User already exists',
      message: 'Email or username is already taken'
    });
  }

  // Hash password
  const saltRounds = 12;
  const passwordHash = await bcrypt.hash(password, saltRounds);

  // Create user
  const userId = uuidv4();
  const [user] = await db('users').insert({
    id: userId,
    email,
    username,
    password_hash: passwordHash,
    full_name: fullName,
    plan_type: 'free',
    credits_remaining: 1000,
    is_active: true,
    created_at: new Date(),
    updated_at: new Date()
  }).returning('*');

  // Create session
  const sessionId = uuidv4();
  await session.setSession(sessionId, {
    userId: user.id,
    email: user.email,
    username: user.username,
    createdAt: new Date()
  }, 86400); // 24 hours

  // Generate JWT token
  const token = jwt.sign(
    { 
      userId: user.id, 
      sessionId,
      email: user.email 
    },
    process.env.JWT_SECRET || 'fallback-secret',
    { expiresIn: '24h' }
  );

  logger.info(`New user registered: ${email}`);

  res.status(201).json({
    message: 'User registered successfully',
    user: {
      id: user.id,
      email: user.email,
      username: user.username,
      fullName: user.full_name,
      planType: user.plan_type,
      creditsRemaining: user.credits_remaining
    },
    token,
    sessionId
  });
}));

// Login user
router.post('/login', loginValidation, asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const { email, password } = req.body;
  const db = getDatabase();

  // Find user
  const user = await db('users')
    .where({ email, is_active: true })
    .first();

  if (!user) {
    return res.status(401).json({ 
      error: 'Invalid credentials',
      message: 'Email or password is incorrect'
    });
  }

  // Check password
  const isValidPassword = await bcrypt.compare(password, user.password_hash);
  if (!isValidPassword) {
    return res.status(401).json({ 
      error: 'Invalid credentials',
      message: 'Email or password is incorrect'
    });
  }

  // Create session
  const sessionId = uuidv4();
  await session.setSession(sessionId, {
    userId: user.id,
    email: user.email,
    username: user.username,
    createdAt: new Date()
  }, 86400); // 24 hours

  // Generate JWT token
  const token = jwt.sign(
    { 
      userId: user.id, 
      sessionId,
      email: user.email 
    },
    process.env.JWT_SECRET || 'fallback-secret',
    { expiresIn: '24h' }
  );

  logger.info(`User logged in: ${email}`);

  res.json({
    message: 'Login successful',
    user: {
      id: user.id,
      email: user.email,
      username: user.username,
      fullName: user.full_name,
      planType: user.plan_type,
      creditsRemaining: user.credits_remaining
    },
    token,
    sessionId
  });
}));

// Logout user
router.post('/logout', authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const token = req.header('Authorization')?.replace('Bearer ', '');
  
  if (token) {
    try {
      const decoded = jwt.decode(token) as any;
      if (decoded?.sessionId) {
        await session.deleteSession(decoded.sessionId);
      }
    } catch (error) {
      logger.warn('Failed to extract session from token during logout:', error);
    }
  }

  logger.info(`User logged out: ${req.user?.email}`);
  res.json({ message: 'Logged out successfully' });
}));

// Get current user profile
router.get('/me', authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const db = getDatabase();
  
  const user = await db('users')
    .where({ id: req.user!.id })
    .first();

  if (!user) {
    return res.status(404).json({ 
      error: 'User not found' 
    });
  }

  res.json({
    user: {
      id: user.id,
      email: user.email,
      username: user.username,
      fullName: user.full_name,
      planType: user.plan_type,
      creditsRemaining: user.credits_remaining,
      preferences: user.preferences,
      createdAt: user.created_at,
      updatedAt: user.updated_at
    }
  });
}));

// Update user profile
router.put('/me', [
  body('fullName').optional().isLength({ max: 100 }),
  body('preferences').optional().isObject()
], authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const { fullName, preferences } = req.body;
  const db = getDatabase();

  const updateData: any = {
    updated_at: new Date()
  };

  if (fullName !== undefined) updateData.full_name = fullName;
  if (preferences !== undefined) updateData.preferences = preferences;

  await db('users')
    .where({ id: req.user!.id })
    .update(updateData);

  res.json({ 
    message: 'Profile updated successfully',
    updatedFields: Object.keys(updateData).filter(key => key !== 'updated_at')
  });
}));

// Change password
router.put('/change-password', [
  body('currentPassword').notEmpty(),
  body('newPassword').isLength({ min: 8 }).matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
], authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const { currentPassword, newPassword } = req.body;
  const db = getDatabase();

  // Get current user with password
  const user = await db('users')
    .where({ id: req.user!.id })
    .first();

  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  // Verify current password
  const isValidPassword = await bcrypt.compare(currentPassword, user.password_hash);
  if (!isValidPassword) {
    return res.status(401).json({ 
      error: 'Invalid current password' 
    });
  }

  // Hash new password
  const saltRounds = 12;
  const newPasswordHash = await bcrypt.hash(newPassword, saltRounds);

  // Update password
  await db('users')
    .where({ id: req.user!.id })
    .update({ 
      password_hash: newPasswordHash,
      updated_at: new Date()
    });

  // Invalidate all existing sessions
  const redis = getRedis();
  await redis.del(`session:${req.user?.id}*`);

  logger.info(`Password changed for user: ${user.email}`);
  res.json({ message: 'Password changed successfully' });
}));

// OAuth routes
router.get('/oauth/:provider', (req, res) => {
  const { provider } = req.params;
  // OAuth implementation would go here
  res.status(501).json({ 
    error: 'OAuth not implemented',
    provider 
  });
});

// Refresh token
router.post('/refresh', authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const token = req.header('Authorization')?.replace('Bearer ', '');
  
  if (!token) {
    return res.status(401).json({ 
      error: 'No token provided' 
    });
  }

  try {
    const decoded = jwt.decode(token) as any;
    
    // Check if token is close to expiring (less than 1 hour remaining)
    const now = Math.floor(Date.now() / 1000);
    if (decoded.exp - now > 3600) {
      return res.status(400).json({ 
        error: 'Token not close to expiration',
        message: 'Token does not need to be refreshed yet'
      });
    }

    // Generate new token
    const newToken = jwt.sign(
      { 
        userId: decoded.userId,
        sessionId: decoded.sessionId,
        email: decoded.email 
      },
      process.env.JWT_SECRET || 'fallback-secret',
      { expiresIn: '24h' }
    );

    res.json({
      message: 'Token refreshed successfully',
      token: newToken
    });
  } catch (error) {
    res.status(401).json({ 
      error: 'Invalid token',
      message: 'Could not refresh token' 
    });
  }
}));

export default router;