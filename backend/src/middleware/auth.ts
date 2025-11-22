import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { getDatabase } from '../services/database';
import { getRedis } from '../services/redis';
import { logger } from '../utils/logger';

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    username: string;
    plan_type: string;
    credits_remaining: number;
  };
}

export const authMiddleware = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    if (!token) {
      res.status(401).json({ 
        error: 'Access denied',
        message: 'No token provided' 
      });
      return;
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback-secret') as any;
    
    // Get user from database
    const db = getDatabase();
    const user = await db('users')
      .where({ id: decoded.userId, is_active: true })
      .first();

    if (!user) {
      res.status(401).json({ 
        error: 'Invalid token',
        message: 'User not found or inactive' 
      });
      return;
    }

    // Check if session is valid in Redis
    const redis = getRedis();
    const sessionKey = `session:${decoded.sessionId}`;
    const sessionData = await redis.get(sessionKey);
    
    if (!sessionData) {
      res.status(401).json({ 
        error: 'Session expired',
        message: 'Please log in again' 
      });
      return;
    }

    // Attach user to request
    req.user = {
      id: user.id,
      email: user.email,
      username: user.username,
      plan_type: user.plan_type,
      credits_remaining: user.credits_remaining,
    };

    next();
  } catch (error) {
    logger.error('Auth middleware error:', error);
    res.status(401).json({ 
      error: 'Invalid token',
      message: 'Token verification failed' 
    });
  }
};

export const optionalAuth = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const token = req.header('Authorization')?.replace('Bearer ', '');
  
  if (token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback-secret') as any;
      const db = getDatabase();
      const user = await db('users')
        .where({ id: decoded.userId, is_active: true })
        .first();

      if (user) {
        req.user = {
          id: user.id,
          email: user.email,
          username: user.username,
          plan_type: user.plan_type,
          credits_remaining: user.credits_remaining,
        };
      }
    } catch (error) {
      // Ignore auth errors for optional auth
      logger.debug('Optional auth failed:', error);
    }
  }

  next();
};

export const requireCredits = (minCredits: number = 1) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ 
        error: 'Authentication required' 
      });
      return;
    }

    if (req.user.credits_remaining < minCredits) {
      res.status(402).json({ 
        error: 'Insufficient credits',
        message: `You need at least ${minCredits} credits to perform this action`,
        credits_remaining: req.user.credits_remaining
      });
      return;
    }

    next();
  };
};

export const requirePlan = (requiredPlans: string[]) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ 
        error: 'Authentication required' 
      });
      return;
    }

    if (!requiredPlans.includes(req.user.plan_type)) {
      res.status(403).json({ 
        error: 'Plan upgrade required',
        message: `This feature requires one of the following plans: ${requiredPlans.join(', ')}`,
        current_plan: req.user.plan_type
      });
      return;
    }

    next();
  };
};