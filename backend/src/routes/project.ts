import express from 'express';
import { body, param, validationResult } from 'express-validator';
import { getDatabase } from '../services/database';
import { authMiddleware, AuthenticatedRequest } from '../middleware/auth';
import { asyncHandler } from '../middleware/errorHandler';
import { logger } from '../utils/logger';
import { v4 as uuidv4 } from 'uuid';

const router = express.Router();
const db = getDatabase();

// Get user's projects
router.get('/', authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const projects = await db('projects')
    .where({ user_id: req.user!.id })
    .orderBy('created_at', 'desc');
  
  res.json({ projects });
}));

// Get specific project
router.get('/:id', [
  param('id').isUUID()
], authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const { id } = req.params;
  const project = await db('projects')
    .where({ id, user_id: req.user!.id })
    .first();

  if (!project) {
    return res.status(404).json({ 
      error: 'Project not found' 
    });
  }

  res.json({ project });
}));

// Create new project
router.post('/', [
  body('name').notEmpty().isLength({ min: 1, max: 100 }),
  body('description').optional().isLength({ max: 500 }),
  body('workspaceId').isUUID(),
  body('repositoryUrl').optional().isURL(),
  body('domain').optional().isLength({ max: 100 }),
  body('configuration').optional().isObject()
], authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const { 
    name, 
    description, 
    workspaceId, 
    repositoryUrl, 
    domain,
    configuration = {}
  } = req.body;

  const projectId = uuidv4();
  
  // Generate default domain if not provided
  const projectDomain = domain || `${projectId.substring(0, 8)}.intellicloud.app`;

  const [project] = await db('projects').insert({
    id: projectId,
    user_id: req.user!.id,
    workspace_id: workspaceId,
    name,
    description,
    repository_url: repositoryUrl,
    domain: projectDomain,
    status: 'stopped',
    configuration,
    ssl_status: 'pending',
    created_at: new Date(),
    updated_at: new Date()
  }).returning('*');

  logger.info(`Project created: ${projectId} by user ${req.user!.id}`);
  res.status(201).json({ 
    message: 'Project created successfully',
    project 
  });
}));

// Deploy project
router.post('/:id/deploy', [
  param('id').isUUID()
], authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const { id } = req.params;
  const project = await db('projects')
    .where({ id, user_id: req.user!.id })
    .first();

  if (!project) {
    return res.status(404).json({ 
      error: 'Project not found' 
    });
  }

  // Update project status to deploying
  await db('projects')
    .where({ id })
    .update({
      status: 'deploying',
      updated_at: new Date()
    });

  // Simulate deployment process
  // In production, this would trigger actual deployment
  setTimeout(async () => {
    await db('projects')
      .where({ id })
      .update({
        status: 'running',
        ssl_status: 'active',
        updated_at: new Date()
      });
  }, 5000);

  res.json({ 
    message: 'Project deployment started',
    projectId: id,
    status: 'deploying'
  });
}));

// Stop project
router.post('/:id/stop', [
  param('id').isUUID()
], authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const { id } = req.params;
  const project = await db('projects')
    .where({ id, user_id: req.user!.id })
    .first();

  if (!project) {
    return res.status(404).json({ 
      error: 'Project not found' 
    });
  }

  await db('projects')
    .where({ id })
    .update({
      status: 'stopped',
      updated_at: new Date()
    });

  res.json({ 
    message: 'Project stopped successfully',
    projectId: id 
  });
}));

// Update project
router.put('/:id', [
  param('id').isUUID()
], authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const { id } = req.params;
  const updates = req.body;

  await db('projects')
    .where({ id, user_id: req.user!.id })
    .update({
      ...updates,
      updated_at: new Date()
    });

  res.json({ 
    message: 'Project updated successfully',
    projectId: id 
  });
}));

// Delete project
router.delete('/:id', [
  param('id').isUUID()
], authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const { id } = req.params;

  await db('projects')
    .where({ id, user_id: req.user!.id })
    .del();

  res.json({ 
    message: 'Project deleted successfully',
    projectId: id 
  });
}));

// Get project logs
router.get('/:id/logs', [
  param('id').isUUID()
], authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const { id } = req.params;
  const project = await db('projects')
    .where({ id, user_id: req.user!.id })
    .first();

  if (!project) {
    return res.status(404).json({ 
      error: 'Project not found' 
    });
  }

  // Return mock logs - in production this would fetch actual logs
  res.json({ 
    logs: [
      { timestamp: new Date(), level: 'info', message: 'Project started successfully' },
      { timestamp: new Date(), level: 'info', message: 'Server listening on port 3000' }
    ],
    projectId: id 
  });
}));

// Get project metrics
router.get('/:id/metrics', [
  param('id').isUUID()
], authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const { id } = req.params;
  const project = await db('projects')
    .where({ id, user_id: req.user!.id })
    .first();

  if (!project) {
    return res.status(404).json({ 
      error: 'Project not found' 
    });
  }

  // Return mock metrics - in production this would fetch actual metrics
  res.json({ 
    metrics: {
      cpu: 25.5,
      memory: 128.5,
      requests: 150,
      responseTime: 120,
      uptime: 3600
    },
    projectId: id 
  });
}));

export default router;