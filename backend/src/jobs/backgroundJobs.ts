import cron from 'node-cron';
import { getDatabase } from '../services/database';
import { getRedis } from '../services/redis';
import { logger } from '../utils/logger';

export const startBackgroundJobs = (): void => {
  const db = getDatabase();
  const redis = getRedis();

  // Clean up expired sessions (every hour)
  cron.schedule('0 * * * *', async () => {
    try {
      logger.info('Cleaning up expired sessions...');
      
      // Clean up Redis sessions older than 24 hours
      const sessionKeys = await redis.keys('session:*');
      const expiredKeys = sessionKeys.filter(key => {
        const sessionData = JSON.parse(redis.get(key) || '{}');
        const sessionTime = new Date(sessionData.createdAt).getTime();
        const now = Date.now();
        return now - sessionTime > 24 * 60 * 60 * 1000; // 24 hours
      });

      if (expiredKeys.length > 0) {
        await redis.del(...expiredKeys);
        logger.info(`Cleaned up ${expiredKeys.length} expired sessions`);
      }
    } catch (error) {
      logger.error('Failed to clean up expired sessions:', error);
    }
  });

  // Update workspace usage statistics (every 15 minutes)
  cron.schedule('*/15 * * * *', async () => {
    try {
      logger.info('Updating workspace usage statistics...');
      
      // This would update CPU, memory, and network usage for running workspaces
      // Implementation would depend on your container monitoring solution
      
    } catch (error) {
      logger.error('Failed to update workspace usage statistics:', error);
    }
  });

  // Process automation queue (every minute)
  cron.schedule('* * * * *', async () => {
    try {
      // This is handled by Bull queue processor
      logger.debug('Automation queue processor active');
    } catch (error) {
      logger.error('Automation queue processor error:', error);
    }
  });

  // Generate daily reports (at midnight)
  cron.schedule('0 0 * * *', async () => {
    try {
      logger.info('Generating daily usage reports...');
      
      // Generate daily usage reports for all users
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      yesterday.setHours(0, 0, 0, 0);
      
      const today = new Date(yesterday);
      today.setDate(today.getDate() + 1);
      
      const usageData = await db('usage_logs')
        .where('created_at', '>=', yesterday)
        .andWhere('created_at', '<', today)
        .select('user_id', 'resource_type', 'cost');
      
      // Process and store daily reports
      // Implementation would generate PDF/HTML reports and send emails
      
    } catch (error) {
      logger.error('Failed to generate daily reports:', error);
    }
  });

  // Clean up old log entries (weekly, Sunday at 2 AM)
  cron.schedule('0 2 * * 0', async () => {
    try {
      logger.info('Cleaning up old log entries...');
      
      // Delete usage logs older than 1 year
      const oneYearAgo = new Date();
      oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
      
      await db('usage_logs')
        .where('created_at', '<', oneYearAgo)
        .del();
      
      // Clean up old automation execution logs
      await db('automation_executions')
        .where('created_at', '<', oneYearAgo)
        .del();
      
      logger.info('Old log entries cleaned up successfully');
    } catch (error) {
      logger.error('Failed to clean up old log entries:', error);
    }
  });

  // Update user credits (monthly, on the 1st)
  cron.schedule('0 0 1 * *', async () => {
    try {
      logger.info('Updating user credits...');
      
      // Reset monthly credits based on plan
      const users = await db('users').where({ is_active: true });
      
      for (const user of users) {
        let creditsToAdd = 0;
        
        switch (user.plan_type) {
          case 'free':
            creditsToAdd = 1000;
            break;
          case 'pro':
            creditsToAdd = 10000;
            break;
          case 'enterprise':
            creditsToAdd = -1; // unlimited
            break;
        }
        
        if (creditsToAdd !== -1) {
          await db('users')
            .where({ id: user.id })
            .update({
              credits_remaining: creditsToAdd,
              updated_at: new Date()
            });
        }
      }
      
      logger.info(`Updated credits for ${users.length} users`);
    } catch (error) {
      logger.error('Failed to update user credits:', error);
    }
  });

  // Health check for critical services (every 5 minutes)
  cron.schedule('*/5 * * * *', async () => {
    try {
      // Check database connectivity
      await db.raw('SELECT 1');
      
      // Check Redis connectivity
      await redis.ping();
      
      logger.debug('Health check passed');
    } catch (error) {
      logger.error('Health check failed:', error);
      
      // In production, you might want to:
      // - Send alerts to monitoring systems
      // - Attempt automatic recovery
      // - Update service status
    }
  });

  logger.info('✅ Background jobs started successfully');
};

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('Received SIGTERM, shutting down background jobs...');
  
  // Close database connections
  // Stop cron jobs
  // Clean up resources
  
  process.exit(0);
});

process.on('SIGINT', async () => {
  logger.info('Received SIGINT, shutting down background jobs...');
  
  // Close database connections
  // Stop cron jobs
  // Clean up resources
  
  process.exit(0);
});