import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { createServer } from 'http';
import { Server } from 'socket.io';
import passport from 'passport';
import dotenv from 'dotenv';

// Import routes
import authRoutes from './routes/auth';
import workspaceRoutes from './routes/workspace';
import aiRoutes from './routes/ai';
import automationRoutes from './routes/automation';
import projectRoutes from './routes/project';
import teamRoutes from './routes/team';
import billingRoutes from './routes/billing';
import fileRoutes from './routes/files';
import agentRoutes from './routes/agents';

// Import middleware
import { authMiddleware } from './middleware/auth';
import { errorHandler } from './middleware/errorHandler';
import { logger } from './utils/logger';

// Import services
import { initializeDatabase } from './services/database';
import { initializeRedis } from './services/redis';
import { initializeAI } from './services/ai';
import { startBackgroundJobs } from './jobs/backgroundJobs';

dotenv.config();

const app = express();
const server = createServer(app);
const io = new Server(server, {
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true
  }
});

// Security middleware
app.use(helmet({
  crossOriginEmbedderPolicy: false,
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
}));

// CORS configuration
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.'
});
app.use('/api/', limiter);

// Body parsing middleware
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Passport initialization
app.use(passport.initialize());

// Health check
app.get('/health', (req, res) => {
  res.status(200).json({ 
    status: 'OK', 
    timestamp: new Date().toISOString(),
    service: 'IntelliCloud Backend'
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/workspaces', authMiddleware, workspaceRoutes);
app.use('/api/ai', authMiddleware, aiRoutes);
app.use('/api/automations', authMiddleware, automationRoutes);
app.use('/api/projects', authMiddleware, projectRoutes);
app.use('/api/teams', authMiddleware, teamRoutes);
app.use('/api/billing', authMiddleware, billingRoutes);
app.use('/api/files', authMiddleware, fileRoutes);
app.use('/api/agents', authMiddleware, agentRoutes);

// Socket.IO for real-time features
io.use((socket, next) => {
  const token = socket.handshake.auth.token;
  if (!token) {
    return next(new Error('Authentication error'));
  }
  // Verify JWT token here
  next();
});

io.on('connection', (socket) => {
  logger.info(`Client connected: ${socket.id}`);
  
  socket.on('workspace:join', (workspaceId: string) => {
    socket.join(`workspace:${workspaceId}`);
  });
  
  socket.on('code:execute', async (data) => {
    // Handle real-time code execution
  });
  
  socket.on('disconnect', () => {
    logger.info(`Client disconnected: ${socket.id}`);
  });
});

// Error handling middleware
app.use(errorHandler);

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ 
    error: 'Not Found',
    message: 'The requested resource was not found.'
  });
});

const PORT = process.env.PORT || 8000;

async function startServer() {
  try {
    // Initialize services
    await initializeDatabase();
    await initializeRedis();
    await initializeAI();
    
    // Start background jobs
    startBackgroundJobs();
    
    server.listen(PORT, () => {
      logger.info(`🚀 IntelliCloud Backend running on port ${PORT}`);
      logger.info(`📊 Health check: http://localhost:${PORT}/health`);
      logger.info(`🔧 Environment: ${process.env.NODE_ENV || 'development'}`);
    });
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();

export default app;