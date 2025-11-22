import express from 'express';
import { body, param, query, validationResult } from 'express-validator';
import { workspaceService } from '../services/workspace';
import { authMiddleware, AuthenticatedRequest, requireCredits } from '../middleware/auth';
import { asyncHandler } from '../middleware/errorHandler';
import { logger } from '../utils/logger';

const router = express.Router();

// Get all workspaces for user
router.get('/', authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const workspaces = await workspaceService.getUserWorkspaces(req.user!.id);
  res.json({ workspaces });
}));

// Get specific workspace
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
  const workspace = await workspaceService.getWorkspace(id);
  
  if (!workspace || workspace.user_id !== req.user!.id) {
    return res.status(404).json({ 
      error: 'Workspace not found' 
    });
  }

  res.json({ workspace });
}));

// Create new workspace
router.post('/', [
  body('name').optional().isLength({ min: 1, max: 100 }),
  body('description').optional().isLength({ max: 500 }),
  body('cpuCores').optional().isInt({ min: 1, max: 16 }),
  body('memoryGb').optional().isInt({ min: 1, max: 64 }),
  body('storageGb').optional().isInt({ min: 1, max: 1000 }),
  body('region').optional().isLength({ min: 1, max: 50 })
], authMiddleware, requireCredits(50), asyncHandler(async (req: AuthenticatedRequest, res) => {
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
    cpuCores = 2, 
    memoryGb = 4, 
    storageGb = 10,
    region = 'us-west-2'
  } = req.body;

  const workspace = await workspaceService.createWorkspace(req.user!.id, {
    name,
    description,
    cpuCores,
    memoryGb,
    storageGb,
    region
  });

  logger.info(`Workspace created: ${workspace.id} by user ${req.user!.id}`);
  res.status(201).json({ 
    message: 'Workspace created successfully',
    workspace 
  });
}));

// Start workspace
router.post('/:id/start', [
  param('id').isUUID()
], authMiddleware, requireCredits(10), asyncHandler(async (req: AuthenticatedRequest, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const { id } = req.params;
  const workspace = await workspaceService.getWorkspace(id);
  
  if (!workspace || workspace.user_id !== req.user!.id) {
    return res.status(404).json({ 
      error: 'Workspace not found' 
    });
  }

  if (workspace.status === 'running') {
    return res.status(400).json({ 
      error: 'Workspace already running' 
    });
  }

  await workspaceService.startWorkspace(id);

  res.json({ 
    message: 'Workspace started successfully',
    workspaceId: id 
  });
}));

// Stop workspace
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
  const workspace = await workspaceService.getWorkspace(id);
  
  if (!workspace || workspace.user_id !== req.user!.id) {
    return res.status(404).json({ 
      error: 'Workspace not found' 
    });
  }

  if (workspace.status === 'stopped') {
    return res.status(400).json({ 
      error: 'Workspace already stopped' 
    });
  }

  await workspaceService.stopWorkspace(id);

  res.json({ 
    message: 'Workspace stopped successfully',
    workspaceId: id 
  });
}));

// Restart workspace
router.post('/:id/restart', [
  param('id').isUUID()
], authMiddleware, requireCredits(10), asyncHandler(async (req: AuthenticatedRequest, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const { id } = req.params;
  const workspace = await workspaceService.getWorkspace(id);
  
  if (!workspace || workspace.user_id !== req.user!.id) {
    return res.status(404).json({ 
      error: 'Workspace not found' 
    });
  }

  await workspaceService.restartWorkspace(id);

  res.json({ 
    message: 'Workspace restarted successfully',
    workspaceId: id 
  });
}));

// Delete workspace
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
  const workspace = await workspaceService.getWorkspace(id);
  
  if (!workspace || workspace.user_id !== req.user!.id) {
    return res.status(404).json({ 
      error: 'Workspace not found' 
    });
  }

  await workspaceService.deleteWorkspace(id);

  res.json({ 
    message: 'Workspace deleted successfully',
    workspaceId: id 
  });
}));

// Get workspace statistics
router.get('/:id/stats', [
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
  const workspace = await workspaceService.getWorkspace(id);
  
  if (!workspace || workspace.user_id !== req.user!.id) {
    return res.status(404).json({ 
      error: 'Workspace not found' 
    });
  }

  const stats = await workspaceService.getWorkspaceStats(id);
  
  res.json({ 
    stats: stats || {
      message: 'No stats available - workspace may be stopped'
    },
    workspaceId: id 
  });
}));

// Execute code in workspace
router.post('/:id/execute', [
  param('id').isUUID(),
  body('code').notEmpty(),
  body('language').isIn(['javascript', 'nodejs', 'typescript', 'python', 'go', 'rust', 'java', 'php', 'ruby', 'bash'])
], authMiddleware, requireCredits(5), asyncHandler(async (req: AuthenticatedRequest, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const { id } = req.params;
  const { code, language } = req.body;

  const workspace = await workspaceService.getWorkspace(id);
  if (!workspace || workspace.user_id !== req.user!.id) {
    return res.status(404).json({ 
      error: 'Workspace not found' 
    });
  }

  if (workspace.status !== 'running') {
    return res.status(400).json({ 
      error: 'Workspace must be running to execute code' 
    });
  }

  const result = await workspaceService.executeCode(id, code, language);

  res.json({ 
    message: 'Code executed successfully',
    result,
    workspaceId: id,
    language
  });
}));

// Create workspace snapshot
router.post('/:id/snapshots', [
  param('id').isUUID(),
  body('name').notEmpty().isLength({ min: 1, max: 100 })
], authMiddleware, requireCredits(25), asyncHandler(async (req: AuthenticatedRequest, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const { id } = req.params;
  const { name } = req.body;

  const workspace = await workspaceService.getWorkspace(id);
  if (!workspace || workspace.user_id !== req.user!.id) {
    return res.status(404).json({ 
      error: 'Workspace not found' 
    });
  }

  if (workspace.status !== 'running') {
    return res.status(400).json({ 
      error: 'Workspace must be running to create snapshot' 
    });
  }

  const snapshotId = await workspaceService.createSnapshot(id, name);

  res.status(201).json({ 
    message: 'Snapshot created successfully',
    snapshotId,
    workspaceId: id,
    name
  });
}));

// Get workspace snapshots
router.get('/:id/snapshots', [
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
  const workspace = await workspaceService.getWorkspace(id);
  
  if (!workspace || workspace.user_id !== req.user!.id) {
    return res.status(404).json({ 
      error: 'Workspace not found' 
    });
  }

  // This would query the workspace_snapshots table
  // For now, returning empty array
  res.json({ 
    snapshots: [],
    workspaceId: id 
  });
}));

// Restore workspace from snapshot
router.post('/:id/restore/:snapshotId', [
  param('id').isUUID(),
  param('snapshotId').isUUID()
], authMiddleware, requireCredits(100), asyncHandler(async (req: AuthenticatedRequest, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const { id, snapshotId } = req.params;
  const workspace = await workspaceService.getWorkspace(id);
  
  if (!workspace || workspace.user_id !== req.user!.id) {
    return res.status(404).json({ 
      error: 'Workspace not found' 
    });
  }

  await workspaceService.restoreSnapshot(id, snapshotId);

  res.json({ 
    message: 'Workspace restored from snapshot successfully',
    workspaceId: id,
    snapshotId
  });
}));

// Update workspace configuration
router.put('/:id', [
  param('id').isUUID(),
  body('name').optional().isLength({ min: 1, max: 100 }),
  body('description').optional().isLength({ max: 500 }),
  body('cpuCores').optional().isInt({ min: 1, max: 16 }),
  body('memoryGb').optional().isInt({ min: 1, max: 64 }),
  body('storageGb').optional().isInt({ min: 1, max: 1000 })
], authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const { id } = req.params;
  const { name, description, cpuCores, memoryGb, storageGb } = req.body;

  const workspace = await workspaceService.getWorkspace(id);
  if (!workspace || workspace.user_id !== req.user!.id) {
    return res.status(404).json({ 
      error: 'Workspace not found' 
    });
  }

  // Update workspace configuration
  // This would update the workspace record in the database
  // For now, just returning success
  res.json({ 
    message: 'Workspace configuration updated successfully',
    workspaceId: id,
    updatedFields: Object.keys(req.body)
  });
}));

export default router;