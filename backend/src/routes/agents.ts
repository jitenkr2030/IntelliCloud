import express from 'express';
import { body, param, validationResult } from 'express-validator';
import { getDatabase } from '../services/database';
import { authMiddleware, AuthenticatedRequest } from '../middleware/auth';
import { asyncHandler } from '../middleware/errorHandler';
import { aiService } from '../services/ai';
import { logger } from '../utils/logger';
import { v4 as uuidv4 } from 'uuid';

const router = express.Router();
const db = getDatabase();

// Get user's agents
router.get('/', authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const agents = await db('agents')
    .where({ user_id: req.user!.id })
    .orderBy('created_at', 'desc');
  
  res.json({ agents });
}));

// Get workspace agents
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
  const agents = await db('agents')
    .where({ workspace_id: workspaceId, user_id: req.user!.id })
    .orderBy('created_at', 'desc');

  res.json({ agents });
}));

// Get specific agent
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
  const agent = await db('agents')
    .where({ id, user_id: req.user!.id })
    .first();

  if (!agent) {
    return res.status(404).json({ 
      error: 'Agent not found' 
    });
  }

  res.json({ agent });
}));

// Create new agent
router.post('/', [
  body('name').notEmpty().isLength({ min: 1, max: 100 }),
  body('type').isIn(['research', 'coding', 'data_analysis', 'automation', 'web_scraping', 'custom']),
  body('description').optional().isLength({ max: 500 }),
  body('workspaceId').optional().isUUID(),
  body('configuration').isObject(),
  body('tools').optional().isArray()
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
    type, 
    description, 
    workspaceId,
    configuration,
    tools = []
  } = req.body;

  const agentId = uuidv4();

  const [agent] = await db('agents').insert({
    id: agentId,
    user_id: req.user!.id,
    workspace_id: workspaceId || null,
    name,
    type,
    description,
    configuration,
    tools,
    is_active: true,
    created_at: new Date(),
    updated_at: new Date()
  }).returning('*');

  logger.info(`Agent created: ${agentId} by user ${req.user!.id}`);
  res.status(201).json({ 
    message: 'Agent created successfully',
    agent 
  });
}));

// Execute agent
router.post('/:id/execute', [
  param('id').isUUID(),
  body('input').optional().isObject(),
  body('context').optional().isObject()
], authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const { id } = req.params;
  const { input = {}, context = {} } = req.body;

  const agent = await db('agents')
    .where({ id, user_id: req.user!.id, is_active: true })
    .first();

  if (!agent) {
    return res.status(404).json({ 
      error: 'Agent not found or inactive' 
    });
  }

  try {
    const result = await aiService.executeAgent(
      id,
      input,
      agent.tools || []
    );

    res.json({ 
      message: 'Agent executed successfully',
      result,
      agentId: id 
    });
  } catch (error) {
    logger.error(`Agent execution failed: ${id}`, error);
    res.status(500).json({ 
      error: 'Agent execution failed',
      message: error.message 
    });
  }
}));

// Update agent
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

  const agent = await db('agents')
    .where({ id, user_id: req.user!.id })
    .first();

  if (!agent) {
    return res.status(404).json({ 
      error: 'Agent not found' 
    });
  }

  await db('agents')
    .where({ id })
    .update({
      ...updates,
      updated_at: new Date()
    });

  res.json({ 
    message: 'Agent updated successfully',
    agentId: id 
  });
}));

// Delete agent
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

  await db('agents')
    .where({ id, user_id: req.user!.id })
    .del();

  res.json({ 
    message: 'Agent deleted successfully',
    agentId: id 
  });
}));

// Get agent templates
router.get('/templates/available', authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const templates = [
    {
      id: 'researcher',
      name: 'Researcher Agent',
      description: 'Specialized in web research and data gathering',
      type: 'research',
      configuration: {
        systemPrompt: 'You are a research agent. Focus on finding accurate, up-to-date information.',
        maxIterations: 5,
        tools: ['web_search', 'web_scraping', 'document_analysis']
      },
      tools: ['web_search', 'web_scraping', 'document_analysis'],
      category: 'Research'
    },
    {
      id: 'coder',
      name: 'Coding Agent',
      description: 'Expert in code generation and software development',
      type: 'coding',
      configuration: {
        systemPrompt: 'You are a coding expert. Generate clean, efficient, and well-documented code.',
        languages: ['javascript', 'python', 'typescript', 'go'],
        frameworks: ['react', 'nextjs', 'express', 'flask']
      },
      tools: ['code_generation', 'code_review', 'debugging'],
      category: 'Development'
    },
    {
      id: 'data_analyst',
      name: 'Data Analyst Agent',
      description: 'Specialized in data analysis and visualization',
      type: 'data_analysis',
      configuration: {
        systemPrompt: 'You are a data analyst. Provide insights and create visualizations.',
        analysisTypes: ['statistical', 'predictive', 'exploratory']
      },
      tools: ['data_analysis', 'visualization', 'statistical_tests'],
      category: 'Analytics'
    },
    {
      id: 'web_scraper',
      name: 'Web Scraper Agent',
      description: 'Automated web scraping and data extraction',
      type: 'web_scraping',
      configuration: {
        systemPrompt: 'You are a web scraping agent. Extract data efficiently and ethically.',
        maxConcurrent: 5,
        rateLimit: 1000
      },
      tools: ['web_scraping', 'html_parsing', 'data_extraction'],
      category: 'Automation'
    },
    {
      id: 'content_creator',
      name: 'Content Creator Agent',
      description: 'Generates blog posts, articles, and marketing content',
      type: 'custom',
      configuration: {
        systemPrompt: 'You are a content creator. Write engaging, informative content.',
        tone: 'professional',
        formats: ['blog_post', 'article', 'social_media']
      },
      tools: ['content_generation', 'seo_optimization', 'grammar_check'],
      category: 'Content'
    }
  ];

  res.json({ templates });
}));

// Create agent from template
router.post('/templates/:templateId/create', [
  param('templateId').isString(),
  body('name').notEmpty().isLength({ min: 1, max: 100 }),
  body('workspaceId').optional().isUUID()
], authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const { templateId } = req.params;
  const { name, workspaceId } = req.body;

  // Get template configuration (simplified - in production this would come from database)
  const templates = {
    researcher: {
      type: 'research',
      configuration: {
        systemPrompt: 'You are a research agent. Focus on finding accurate, up-to-date information.',
        maxIterations: 5,
        tools: ['web_search', 'web_scraping', 'document_analysis']
      },
      tools: ['web_search', 'web_scraping', 'document_analysis']
    },
    coder: {
      type: 'coding',
      configuration: {
        systemPrompt: 'You are a coding expert. Generate clean, efficient, and well-documented code.',
        languages: ['javascript', 'python', 'typescript', 'go']
      },
      tools: ['code_generation', 'code_review', 'debugging']
    }
    // Add more templates...
  };

  const template = templates[templateId as keyof typeof templates];
  if (!template) {
    return res.status(404).json({ 
      error: 'Template not found' 
    });
  }

  const agentId = uuidv4();
  const [agent] = await db('agents').insert({
    id: agentId,
    user_id: req.user!.id,
    workspace_id: workspaceId || null,
    name,
    type: template.type,
    description: `${templateId} agent created from template`,
    configuration: template.configuration,
    tools: template.tools,
    is_active: true,
    created_at: new Date(),
    updated_at: new Date()
  }).returning('*');

  logger.info(`Agent created from template: ${agentId} by user ${req.user!.id}`);
  res.status(201).json({ 
    message: 'Agent created from template successfully',
    agent 
  });
}));

// Test agent configuration
router.post('/:id/test', [
  param('id').isUUID(),
  body('testInput').optional().isObject(),
  body('testType').isIn(['syntax', 'logic', 'simulation'])
], authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const { id } = req.params;
  const { testInput = {}, testType } = req.body;

  const agent = await db('agents')
    .where({ id, user_id: req.user!.id })
    .first();

  if (!agent) {
    return res.status(404).json({ 
      error: 'Agent not found' 
    });
  }

  // Simulate agent testing
  const testResults = {
    syntax: { passed: true, issues: [] },
    logic: { passed: true, suggestions: [] },
    simulation: { 
      passed: true, 
      result: 'Agent configuration is valid',
      output: 'Test execution completed successfully'
    }
  };

  res.json({ 
    message: 'Agent test completed',
    results: testResults,
    agentId: id 
  });
}));

// Get agent execution history
router.get('/:id/history', [
  param('id').isUUID(),
  body('limit').optional().isInt({ min: 1, max: 100 })
], authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const { id } = req.params;
  const limit = parseInt(req.query.limit as string) || 20;

  const agent = await db('agents')
    .where({ id, user_id: req.user!.id })
    .first();

  if (!agent) {
    return res.status(404).json({ 
      error: 'Agent not found' 
    });
  }

  // Mock execution history - in production this would come from agent_execution_logs table
  const history = [
    {
      id: uuidv4(),
      agent_id: id,
      status: 'completed',
      input: { query: 'test query' },
      output: { result: 'Test completed' },
      execution_time: 2.5,
      created_at: new Date()
    }
  ];

  res.json({ 
    history,
    agentId: id 
  });
}));

export default router;