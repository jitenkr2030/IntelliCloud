import knex, { Knex } from 'knex';
import { logger } from '../utils/logger';

const config: Knex.Config = {
  client: 'postgresql',
  connection: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'password',
    database: process.env.DB_NAME || 'intellicloud',
  },
  pool: {
    min: 2,
    max: 10,
  },
  migrations: {
    directory: './migrations',
    tableName: 'knex_migrations',
  },
  seeds: {
    directory: './seeds',
  },
  acquireConnectionTimeout: 60000,
  timeout: 30000,
};

let db: Knex;

export const initializeDatabase = async (): Promise<void> => {
  try {
    db = knex(config);
    
    // Test connection
    await db.raw('SELECT 1');
    logger.info('✅ Database connection established');
    
    // Run migrations
    await db.migrate.latest();
    logger.info('✅ Database migrations completed');
    
  } catch (error) {
    logger.error('❌ Database connection failed:', error);
    throw error;
  }
};

export const getDatabase = (): Knex => {
  if (!db) {
    throw new Error('Database not initialized. Call initializeDatabase first.');
  }
  return db;
};

export const closeDatabase = async (): Promise<void> => {
  if (db) {
    await db.destroy();
    logger.info('Database connection closed');
  }
};

export default db;