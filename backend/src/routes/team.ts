import express from 'express';
import { body, param, validationResult } from 'express-validator';
import { getDatabase } from '../services/database';
import { authMiddleware, AuthenticatedRequest, requirePlan } from '../middleware/auth';
import { asyncHandler } from '../middleware/errorHandler';
import { logger } from '../utils/logger';
import { v4 as uuidv4 } from 'uuid';

const router = express.Router();
const db = getDatabase();

// Get user's teams
router.get('/', authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const teams = await db('teams')
    .join('team_memberships', 'teams.id', 'team_memberships.team_id')
    .where('team_memberships.user_id', req.user!.id)
    .select('teams.*', 'team_memberships.role', 'team_memberships.joined_at')
    .orderBy('teams.created_at', 'desc');
  
  res.json({ teams });
}));

// Create new team
router.post('/', [
  body('name').notEmpty().isLength({ min: 1, max: 100 }),
  body('slug').optional().isLength({ min: 1, max: 50 }).matches(/^[a-z0-9-]+$/),
  body('settings').optional().isObject()
], requirePlan(['pro', 'enterprise']), authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const { name, slug, settings = {} } = req.body;
  const teamId = uuidv4();
  const teamSlug = slug || name.toLowerCase().replace(/\s+/g, '-').substring(0, 50);

  // Check if slug is unique
  const existingTeam = await db('teams').where({ slug: teamSlug }).first();
  if (existingTeam) {
    return res.status(409).json({ 
      error: 'Team slug already exists',
      message: 'Please choose a different slug'
    });
  }

  const [team] = await db('teams').insert({
    id: teamId,
    name,
    slug: teamSlug,
    owner_id: req.user!.id,
    settings,
    created_at: new Date(),
    updated_at: new Date()
  }).returning('*');

  // Add owner to team memberships
  await db('team_memberships').insert({
    id: uuidv4(),
    team_id: teamId,
    user_id: req.user!.id,
    role: 'owner',
    joined_at: new Date()
  });

  logger.info(`Team created: ${teamId} by user ${req.user!.id}`);
  res.status(201).json({ 
    message: 'Team created successfully',
    team 
  });
}));

// Get team details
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
  
  // Check if user is member of the team
  const membership = await db('team_memberships')
    .where({ team_id: id, user_id: req.user!.id })
    .first();

  if (!membership) {
    return res.status(403).json({ 
      error: 'Access denied',
      message: 'You are not a member of this team' 
    });
  }

  const team = await db('teams').where({ id }).first();
  const members = await db('team_memberships')
    .join('users', 'team_memberships.user_id', 'users.id')
    .where('team_memberships.team_id', id)
    .select('users.id', 'users.username', 'users.email', 'team_memberships.role', 'team_memberships.joined_at');

  res.json({ 
    team,
    members,
    userRole: membership.role
  });
}));

// Invite user to team
router.post('/:id/invite', [
  body('email').isEmail(),
  body('role').isIn(['admin', 'member', 'viewer'])
], authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const { id } = req.params;
  const { email, role } = req.body;
  
  // Check if user has permission to invite (owner or admin)
  const membership = await db('team_memberships')
    .where({ team_id: id, user_id: req.user!.id })
    .first();

  if (!membership || !['owner', 'admin'].includes(membership.role)) {
    return res.status(403).json({ 
      error: 'Insufficient permissions',
      message: 'Only team owners and admins can invite members' 
    });
  }

  // Find user by email
  const user = await db('users').where({ email }).first();
  if (!user) {
    return res.status(404).json({ 
      error: 'User not found',
      message: 'No user with this email address' 
    });
  }

  // Check if already a member
  const existingMembership = await db('team_memberships')
    .where({ team_id: id, user_id: user.id })
    .first();

  if (existingMembership) {
    return res.status(409).json({ 
      error: 'User already a member',
      message: 'This user is already a member of the team' 
    });
  }

  // Add member
  const membershipId = uuidv4();
  await db('team_memberships').insert({
    id: membershipId,
    team_id: id,
    user_id: user.id,
    role,
    joined_at: new Date()
  });

  logger.info(`User ${email} invited to team ${id} with role ${role}`);
  res.json({ 
    message: 'User invited successfully',
    user: {
      id: user.id,
      email: user.email,
      username: user.username,
      role
    }
  });
}));

// Update team member role
router.put('/:id/members/:userId', [
  param('id').isUUID(),
  param('userId').isUUID(),
  body('role').isIn(['admin', 'member', 'viewer'])
], authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const { id, userId } = req.params;
  const { role } = req.body;

  // Check if user has permission to update roles
  const membership = await db('team_memberships')
    .where({ team_id: id, user_id: req.user!.id })
    .first();

  if (!membership || !['owner', 'admin'].includes(membership.role)) {
    return res.status(403).json({ 
      error: 'Insufficient permissions',
      message: 'Only team owners and admins can update member roles' 
    });
  }

  // Cannot change owner's role
  const team = await db('teams').where({ id }).first();
  if (team.owner_id === userId) {
    return res.status(400).json({ 
      error: 'Cannot change owner role',
      message: 'Team owner role cannot be changed' 
    });
  }

  await db('team_memberships')
    .where({ team_id: id, user_id: userId })
    .update({ role });

  res.json({ 
    message: 'Member role updated successfully',
    userId,
    role
  });
}));

// Remove team member
router.delete('/:id/members/:userId', [
  param('id').isUUID(),
  param('userId').isUUID()
], authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const { id, userId } = req.params;

  // Check if user has permission to remove members
  const membership = await db('team_memberships')
    .where({ team_id: id, user_id: req.user!.id })
    .first();

  if (!membership || !['owner', 'admin'].includes(membership.role)) {
    return res.status(403).json({ 
      error: 'Insufficient permissions',
      message: 'Only team owners and admins can remove members' 
    });
  }

  // Cannot remove owner
  const team = await db('teams').where({ id }).first();
  if (team.owner_id === userId) {
    return res.status(400).json({ 
      error: 'Cannot remove owner',
      message: 'Team owner cannot be removed' 
    });
  }

  await db('team_memberships')
    .where({ team_id: id, user_id: userId })
    .del();

  res.json({ 
    message: 'Member removed successfully',
    userId
  });
}));

// Update team settings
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

  // Check if user is owner or admin
  const membership = await db('team_memberships')
    .where({ team_id: id, user_id: req.user!.id })
    .first();

  if (!membership || !['owner', 'admin'].includes(membership.role)) {
    return res.status(403).json({ 
      error: 'Insufficient permissions',
      message: 'Only team owners and admins can update team settings' 
    });
  }

  await db('teams')
    .where({ id })
    .update({
      ...updates,
      updated_at: new Date()
    });

  res.json({ 
    message: 'Team updated successfully',
    teamId: id 
  });
}));

// Delete team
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

  // Check if user is owner
  const membership = await db('team_memberships')
    .where({ team_id: id, user_id: req.user!.id })
    .first();

  if (!membership || membership.role !== 'owner') {
    return res.status(403).json({ 
      error: 'Insufficient permissions',
      message: 'Only team owners can delete the team' 
    });
  }

  // Delete team and all memberships
  await db.transaction(async trx => {
    await trx('team_memberships').where({ team_id: id }).del();
    await trx('teams').where({ id }).del();
  });

  res.json({ 
    message: 'Team deleted successfully',
    teamId: id 
  });
}));

export default router;