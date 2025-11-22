import express from 'express';
import { body, param, query, validationResult } from 'express-validator';
import { getDatabase } from '../services/database';
import { authMiddleware, AuthenticatedRequest } from '../middleware/auth';
import { asyncHandler } from '../middleware/errorHandler';
import { logger } from '../utils/logger';
import { v4 as uuidv4 } from 'uuid';

const router = express.Router();
const db = getDatabase();

// Upload file
router.post('/upload', [
  body('workspaceId').isUUID(),
  body('path').optional().isLength({ max: 500 }),
  body('content').optional().isString(),
  body('base64Content').optional().isString()
], authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const { workspaceId, path = '', content, base64Content } = req.body;

  // Verify workspace ownership
  const workspace = await db('workspaces')
    .where({ id: workspaceId, user_id: req.user!.id })
    .first();

  if (!workspace) {
    return res.status(404).json({ 
      error: 'Workspace not found' 
    });
  }

  if (!content && !base64Content) {
    return res.status(400).json({ 
      error: 'No file content provided' 
    });
  }

  const fileId = uuidv4();
  const fileName = req.body.fileName || `uploaded_${Date.now()}`;
  const fullPath = path ? `${path}/${fileName}` : fileName;

  // In production, this would upload to S3/MinIO
  // For now, we'll store file metadata in database
  const [file] = await db('files').insert({
    id: fileId,
    workspace_id: workspaceId,
    user_id: req.user!.id,
    name: fileName,
    path: fullPath,
    mime_type: req.body.mimeType || 'text/plain',
    size: content?.length || base64Content?.length || 0,
    storage_key: `files/${fileId}`,
    checksum: 'placeholder_checksum',
    created_at: new Date(),
    updated_at: new Date(),
    is_deleted: false
  }).returning('*');

  logger.info(`File uploaded: ${fileId} by user ${req.user!.id}`);
  res.status(201).json({ 
    message: 'File uploaded successfully',
    file 
  });
}));

// Get files in workspace
router.get('/workspace/:workspaceId', [
  param('workspaceId').isUUID(),
  query('path').optional().isLength({ max: 500 })
], authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const { workspaceId } = req.params;
  const { path } = req.query;

  // Verify workspace ownership
  const workspace = await db('workspaces')
    .where({ id: workspaceId, user_id: req.user!.id })
    .first();

  if (!workspace) {
    return res.status(404).json({ 
      error: 'Workspace not found' 
    });
  }

  let query = db('files')
    .where({ workspace_id: workspaceId, is_deleted: false });

  if (path) {
    query = query.andWhere('path', 'like', `${path}%`);
  } else {
    query = query.andWhere('path', 'not like', '%/%');
  }

  const files = await query
    .orderBy('name')
    .select('id', 'name', 'path', 'mime_type', 'size', 'created_at', 'updated_at');

  res.json({ files });
}));

// Get file content
router.get('/:id/content', [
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

  const file = await db('files')
    .where({ id, user_id: req.user!.id, is_deleted: false })
    .first();

  if (!file) {
    return res.status(404).json({ 
      error: 'File not found' 
    });
  }

  // In production, this would fetch from S3/MinIO
  // For now, return placeholder content
  res.json({ 
    file: {
      id: file.id,
      name: file.name,
      path: file.path,
      mime_type: file.mime_type,
      size: file.size,
      content: 'File content would be loaded from storage here...'
    }
  });
}));

// Update file
router.put('/:id', [
  param('id').isUUID(),
  body('content').optional().isString()
], authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const { id } = req.params;
  const { content } = req.body;

  const file = await db('files')
    .where({ id, user_id: req.user!.id, is_deleted: false })
    .first();

  if (!file) {
    return res.status(404).json({ 
      error: 'File not found' 
    });
  }

  const updateData: any = {
    updated_at: new Date()
  };

  if (content) {
    updateData.size = Buffer.byteLength(content, 'utf8');
  }

  await db('files')
    .where({ id })
    .update(updateData);

  res.json({ 
    message: 'File updated successfully',
    fileId: id 
  });
}));

// Delete file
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

  const file = await db('files')
    .where({ id, user_id: req.user!.id, is_deleted: false })
    .first();

  if (!file) {
    return res.status(404).json({ 
      error: 'File not found' 
    });
  }

  await db('files')
    .where({ id })
    .update({
      is_deleted: true,
      updated_at: new Date()
    });

  res.json({ 
    message: 'File deleted successfully',
    fileId: id 
  });
}));

// Create folder
router.post('/folder', [
  body('workspaceId').isUUID(),
  body('path').isLength({ min: 1, max: 500 }),
  body('name').isLength({ min: 1, max: 100 })
], authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const { workspaceId, path, name } = req.body;

  // Verify workspace ownership
  const workspace = await db('workspaces')
    .where({ id: workspaceId, user_id: req.user!.id })
    .first();

  if (!workspace) {
    return res.status(404).json({ 
      error: 'Workspace not found' 
    });
  }

  const folderId = uuidv4();
  const fullPath = path === '/' ? name : `${path}/${name}`;

  const [folder] = await db('files').insert({
    id: folderId,
    workspace_id: workspaceId,
    user_id: req.user!.id,
    name: name,
    path: fullPath,
    mime_type: 'inode/directory',
    size: 0,
    storage_key: `folders/${folderId}`,
    checksum: '',
    created_at: new Date(),
    updated_at: new Date(),
    is_deleted: false
  }).returning('*');

  res.status(201).json({ 
    message: 'Folder created successfully',
    folder 
  });
}));

// Get file statistics
router.get('/stats/:workspaceId', [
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

  // Verify workspace ownership
  const workspace = await db('workspaces')
    .where({ id: workspaceId, user_id: req.user!.id })
    .first();

  if (!workspace) {
    return res.status(404).json({ 
      error: 'Workspace not found' 
    });
  }

  const [stats] = await db('files')
    .where({ workspace_id: workspaceId, is_deleted: false })
    .select(
      db.raw('COUNT(*) as total_files'),
      db.raw('SUM(size) as total_size'),
      db.raw('SUM(CASE WHEN mime_type = \'inode/directory\' THEN 1 ELSE 0 END) as folder_count'),
      db.raw('SUM(CASE WHEN mime_type != \'inode/directory\' THEN 1 ELSE 0 END) as file_count')
    );

  res.json({ 
    stats,
    workspaceId 
  });
}));

// Search files
router.get('/search', [
  query('workspaceId').isUUID(),
  query('query').isLength({ min: 1, max: 200 })
], authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const { workspaceId, query: searchQuery } = req.query;

  // Verify workspace ownership
  const workspace = await db('workspaces')
    .where({ id: workspaceId, user_id: req.user!.id })
    .first();

  if (!workspace) {
    return res.status(404).json({ 
      error: 'Workspace not found' 
    });
  }

  const files = await db('files')
    .where({ 
      workspace_id: workspaceId, 
      is_deleted: false 
    })
    .andWhere(function() {
      this.where('name', 'ilike', `%${searchQuery}%`)
         .orWhere('path', 'ilike', `%${searchQuery}%`);
    })
    .orderBy('name')
    .limit(50);

  res.json({ 
    files,
    query: searchQuery,
    count: files.length
  });
}));

// Bulk operations
router.post('/bulk', [
  body('operation').isIn(['delete', 'move']),
  body('fileIds').isArray({ min: 1 }),
  body('fileIds.*').isUUID(),
  body('targetPath').optional().isLength({ max: 500 })
], authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const { operation, fileIds, targetPath } = req.body;

  // Verify all files belong to the user
  const files = await db('files')
    .whereIn('id', fileIds)
    .andWhere({ user_id: req.user!.id, is_deleted: false });

  if (files.length !== fileIds.length) {
    return res.status(404).json({ 
      error: 'Some files not found' 
    });
  }

  switch (operation) {
    case 'delete':
      await db('files')
        .whereIn('id', fileIds)
        .update({
          is_deleted: true,
          updated_at: new Date()
        });
      break;

    case 'move':
      if (!targetPath) {
        return res.status(400).json({ 
          error: 'Target path required for move operation' 
        });
      }
      
      await db('files')
        .whereIn('id', fileIds)
        .update({
          path: targetPath,
          updated_at: new Date()
        });
      break;
  }

  res.json({ 
    message: `Files ${operation} completed successfully`,
    affectedFiles: fileIds.length,
    operation 
  });
}));

export default router;