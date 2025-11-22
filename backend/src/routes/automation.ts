import express from 'express';
import { body, param, validationResult } from 'express-validator';
import { automationService } from '../services/automation';
import { authMiddleware, AuthenticatedRequest } from '../middleware/auth';
import { asyncHandler } from '../middleware/errorHandler';
import { logger } from '../utils/logger';

const router = express.Router();

// Get user's automations
router.get('/', authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const automations = await automationService.getUserAutomations(req.user!.id);
  res.json({ automations });
}));

// Get workspace automations
router.get('/workspace/:workspaceId', [
  param('workspaceId').isUUID()
], authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const { workspaceId } = req.params;
  const automations = await automationService.getWorkspaceAutomations(workspaceId);
  res.json({ automations });
}));

// Create automation
router.post('/', [
  body('name').notEmpty().isLength({ min: 1, max: 100 }),
  body('description').optional().isLength({ max: 500 }),
  body('workspaceId').isUUID(),
  body('type').isIn(['scheduled', 'event', 'ai', 'manual']),
  body('workflowDefinition').isObject(),
  body('triggers').isArray()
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
    type, 
    workflowDefinition, 
    triggers 
  } = req.body;

  const automation = await automationService.createAutomation(
    req.user!.id,
    workspaceId,
    name,
    workflowDefinition,
    triggers,
    type
  );

  if (description) {
    await automationService.updateAutomation(automation.id, { description });
  }

  logger.info(`Automation created: ${automation.id} by user ${req.user!.id}`);
  res.status(201).json({ 
    message: 'Automation created successfully',
    automation 
  });
}));

// Execute automation manually
router.post('/:id/execute', [
  param('id').isUUID(),
  body('inputData').optional().isObject()
], authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const { id } = req.params;
  const { inputData = {} } = req.body;

  const result = await automationService.executeAutomation(id, inputData, {
    automationId: id,
    userId: req.user!.id,
    workspaceId: req.user!.workspace_id || '',
    inputData,
    metadata: { trigger: 'manual' }
  });

  res.json({ 
    message: 'Automation executed successfully',
    result 
  });
}));

// Update automation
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

  await automationService.updateAutomation(id, updates);

  res.json({ 
    message: 'Automation updated successfully',
    automationId: id 
  });
}));

// Delete automation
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

  await automationService.deleteAutomation(id);

  res.json({ 
    message: 'Automation deleted successfully',
    automationId: id 
  });
}));

export default router;