import Redis from 'ioredis';
import { logger } from '../utils/logger';

let redis: Redis;

export const initializeRedis = async (): Promise<void> => {
  try {
    redis = new Redis({
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379'),
      password: process.env.REDIS_PASSWORD,
      retryDelayOnFailover: 100,
      maxRetriesPerRequest: 3,
    });

    redis.on('connect', () => {
      logger.info('✅ Redis connection established');
    });

    redis.on('error', (error) => {
      logger.error('❌ Redis connection error:', error);
    });

    redis.on('close', () => {
      logger.warn('⚠️ Redis connection closed');
    });

    // Test connection
    await redis.ping();
    logger.info('✅ Redis ping successful');
    
  } catch (error) {
    logger.error('❌ Redis initialization failed:', error);
    throw error;
  }
};

export const getRedis = (): Redis => {
  if (!redis) {
    throw new Error('Redis not initialized. Call initializeRedis first.');
  }
  return redis;
};

export const closeRedis = async (): Promise<void> => {
  if (redis) {
    await redis.quit();
    logger.info('Redis connection closed');
  }
};

// Cache helpers
export const cache = {
  async get(key: string): Promise<string | null> {
    return await redis.get(key);
  },

  async set(key: string, value: string, expireInSeconds?: number): Promise<void> {
    if (expireInSeconds) {
      await redis.setex(key, expireInSeconds, value);
    } else {
      await redis.set(key, value);
    }
  },

  async del(key: string): Promise<void> {
    await redis.del(key);
  },

  async exists(key: string): Promise<boolean> {
    const result = await redis.exists(key);
    return result === 1;
  },

  async incr(key: string): Promise<number> {
    return await redis.incr(key);
  },

  async expire(key: string, seconds: number): Promise<void> {
    await redis.expire(key, seconds);
  }
};

// Session management
export const session = {
  async setSession(sessionId: string, data: any, expireInSeconds = 86400): Promise<void> {
    await cache.set(`session:${sessionId}`, JSON.stringify(data), expireInSeconds);
  },

  async getSession(sessionId: string): Promise<any | null> {
    const data = await cache.get(`session:${sessionId}`);
    return data ? JSON.parse(data) : null;
  },

  async deleteSession(sessionId: string): Promise<void> {
    await cache.del(`session:${sessionId}`);
  }
};

export default redis;