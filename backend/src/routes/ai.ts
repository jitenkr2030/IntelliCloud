import express from 'express';
import { body, param, query, validationResult } from 'express-validator';
import { aiService } from '../services/ai';
import { authMiddleware, AuthenticatedRequest, requireCredits } from '../middleware/auth';
import { asyncHandler } from '../middleware/errorHandler';
import { getDatabase } from '../services/database';
import { logger } from '../utils/logger';
import { v4 as uuidv4 } from 'uuid';

const router = express.Router();

// Get available AI models
router.get('/models', authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const models = aiService.getModels();
  res.json({ models });
}));

// Start a chat conversation
router.post('/chat', [
  body('model').notEmpty(),
  body('messages').isArray({ min: 1 }),
  body('messages.*.role').isIn(['system', 'user', 'assistant']),
  body('messages.*.content').notEmpty(),
  body('maxTokens').optional().isInt({ min: 1, max: 8192 }),
  body('temperature').optional().isFloat({ min: 0, max: 2 })
], authMiddleware, requireCredits(10), asyncHandler(async (req: AuthenticatedRequest, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const { model, messages, maxTokens = 2048, temperature = 0.7 } = req.body;
  const db = getDatabase();

  // Create conversation record
  const conversationId = uuidv4();
  await db('ai_conversations').insert({
    id: conversationId,
    user_id: req.user!.id,
    workspace_id: req.body.workspaceId || null,
    model_name: model,
    messages: JSON.stringify(messages),
    token_count: 0,
    created_at: new Date(),
    updated_at: new Date()
  });

  // Calculate estimated cost and check credits
  const estimatedTokens = messages.reduce((total: number, msg: any) => total + msg.content.length / 4, 0);
  const modelConfig = aiService.getModel(model);
  const estimatedCost = modelConfig ? estimatedTokens * modelConfig.costPerToken : 0;

  if (req.user!.credits_remaining < Math.ceil(estimatedTokens / 1000) + 10) {
    return res.status(402).json({ 
      error: 'Insufficient credits',
      message: `You need at least ${Math.ceil(estimatedTokens / 1000) + 10} credits for this request`,
      estimatedTokens,
      estimatedCost,
      creditsRemaining: req.user!.credits_remaining
    });
  }

  try {
    // Get AI response
    const response = await aiService.chat(model, messages, {
      maxTokens,
      temperature
    });

    // Update conversation record
    await db('ai_conversations')
      .where({ id: conversationId })
      .update({
        messages: JSON.stringify([...messages, { 
          role: 'assistant', 
          content: response.content 
        }]),
        token_count: response.usage.totalTokens,
        updated_at: new Date()
      });

    // Deduct credits (1 credit per 1000 tokens)
    const creditsUsed = Math.ceil(response.usage.totalTokens / 1000);
    await db('users')
      .where({ id: req.user!.id })
      .update({
        credits_remaining: req.user!.credits_remaining - creditsUsed,
        updated_at: new Date()
      });

    // Log usage
    await db('usage_logs').insert({
      id: uuidv4(),
      user_id: req.user!.id,
      resource_type: 'ai_chat',
      operation: 'chat_completion',
      amount: response.usage.totalTokens,
      cost: creditsUsed,
      metadata: JSON.stringify({
        model,
        conversationId,
        tokensUsed: response.usage
      }),
      created_at: new Date()
    });

    res.json({
      message: 'Chat response generated successfully',
      response: {
        content: response.content,
        usage: response.usage,
        model: response.model,
        finishReason: response.finishReason
      },
      conversationId,
      creditsUsed,
      creditsRemaining: req.user!.credits_remaining - creditsUsed
    });

  } catch (error) {
    logger.error('AI chat error:', error);
    res.status(500).json({ 
      error: 'AI service temporarily unavailable',
      message: 'Please try again later'
    });
  }
}));

// Continue a chat conversation
router.post('/chat/:conversationId', [
  param('conversationId').isUUID(),
  body('messages').isArray({ min: 1 }),
  body('messages.*.role').isIn(['system', 'user', 'assistant']),
  body('messages.*.content').notEmpty()
], authMiddleware, requireCredits(10), asyncHandler(async (req: AuthenticatedRequest, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const { conversationId } = req.params;
  const { messages } = req.body;
  const db = getDatabase();

  // Get existing conversation
  const conversation = await db('ai_conversations')
    .where({ id: conversationId, user_id: req.user!.id })
    .first();

  if (!conversation) {
    return res.status(404).json({ 
      error: 'Conversation not found' 
    });
  }

  const model = conversation.model_name;
  const existingMessages = JSON.parse(conversation.messages);

  // Combine existing and new messages
  const allMessages = [...existingMessages, ...messages];

  try {
    // Get AI response
    const response = await aiService.chat(model, allMessages);

    // Update conversation record
    await db('ai_conversations')
      .where({ id: conversationId })
      .update({
        messages: JSON.stringify([...allMessages, { 
          role: 'assistant', 
          content: response.content 
        }]),
        token_count: response.usage.totalTokens,
        updated_at: new Date()
      });

    // Deduct credits
    const creditsUsed = Math.ceil(response.usage.totalTokens / 1000);
    const user = await db('users').where({ id: req.user!.id }).first();
    
    await db('users')
      .where({ id: req.user!.id })
      .update({
        credits_remaining: user.credits_remaining - creditsUsed,
        updated_at: new Date()
      });

    res.json({
      message: 'Chat response generated successfully',
      response: {
        content: response.content,
        usage: response.usage,
        model: response.model,
        finishReason: response.finishReason
      },
      conversationId,
      creditsUsed,
      creditsRemaining: user.credits_remaining - creditsUsed
    });

  } catch (error) {
    logger.error('AI chat continuation error:', error);
    res.status(500).json({ 
      error: 'AI service temporarily unavailable' 
    });
  }
}));

// Get conversation history
router.get('/conversations', [
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 })
], authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 20;
  const offset = (page - 1) * limit;
  const db = getDatabase();

  const [conversations, total] = await Promise.all([
    db('ai_conversations')
      .where({ user_id: req.user!.id })
      .orderBy('updated_at', 'desc')
      .limit(limit)
      .offset(offset)
      .select('id', 'model_name', 'token_count', 'created_at', 'updated_at'),
    
    db('ai_conversations')
      .where({ user_id: req.user!.id })
      .count({ count: '*' })
      .first()
  ]);

  res.json({
    conversations: conversations.map(conv => ({
      ...conv,
      messages: undefined // Don't send full messages in list view
    })),
    pagination: {
      page,
      limit,
      total: parseInt(total.count),
      pages: Math.ceil(parseInt(total.count) / limit)
    }
  });
}));

// Get specific conversation
router.get('/conversations/:id', [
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
  const db = getDatabase();

  const conversation = await db('ai_conversations')
    .where({ id, user_id: req.user!.id })
    .first();

  if (!conversation) {
    return res.status(404).json({ 
      error: 'Conversation not found' 
    });
  }

  res.json({
    conversation: {
      ...conversation,
      messages: JSON.parse(conversation.messages)
    }
  });
}));

// Delete conversation
router.delete('/conversations/:id', [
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
  const db = getDatabase();

  const deleted = await db('ai_conversations')
    .where({ id, user_id: req.user!.id })
    .del();

  if (!deleted) {
    return res.status(404).json({ 
      error: 'Conversation not found' 
    });
  }

  res.json({ 
    message: 'Conversation deleted successfully',
    conversationId: id 
  });
}));

// IntelliMemory: Index document
router.post('/memory/index', [
  body('content').notEmpty(),
  body('title').optional().isLength({ max: 500 }),
  body('tags').optional().isArray(),
  body('metadata').optional().isObject()
], authMiddleware, requireCredits(5), asyncHandler(async (req: AuthenticatedRequest, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const { content, title, tags, metadata } = req.body;

  try {
    await aiService.indexDocument(req.user!.id, content, {
      title,
      tags,
      metadata,
      indexedAt: new Date()
    });

    res.json({
      message: 'Document indexed successfully',
      indexedContent: content.substring(0, 100) + '...',
      title
    });
  } catch (error) {
    logger.error('Document indexing error:', error);
    res.status(500).json({ 
      error: 'Failed to index document' 
    });
  }
}));

// IntelliMemory: Semantic search
router.post('/memory/search', [
  body('query').notEmpty(),
  body('limit').optional().isInt({ min: 1, max: 50 })
], authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const { query, limit = 10 } = req.body;

  try {
    const results = await aiService.semanticSearch(req.user!.id, query, limit);

    res.json({
      query,
      results,
      count: results.length
    });
  } catch (error) {
    logger.error('Semantic search error:', error);
    res.status(500).json({ 
      error: 'Search failed' 
    });
  }
}));

// Generate embeddings
router.post('/embeddings', [
  body('text').notEmpty(),
  body('model').optional().isLength({ min: 1 })
], authMiddleware, requireCredits(1), asyncHandler(async (req: AuthenticatedRequest, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const { text, model = 'text-embedding-ada-002' } = req.body;

  try {
    const embedding = await aiService.generateEmbedding(text, model);

    res.json({
      message: 'Embedding generated successfully',
      embedding,
      model,
      dimensions: embedding.length
    });
  } catch (error) {
    logger.error('Embedding generation error:', error);
    res.status(500).json({ 
      error: 'Failed to generate embedding' 
    });
  }
}));

// AI Code Generation
router.post('/code/generate', [
  body('prompt').notEmpty(),
  body('language').isIn(['javascript', 'typescript', 'python', 'go', 'rust', 'java', 'php', 'ruby', 'bash']),
  body('context').optional().isObject()
], authMiddleware, requireCredits(20), asyncHandler(async (req: AuthenticatedRequest, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const { prompt, language, context } = req.body;

  const messages = [
    { 
      role: 'system', 
      content: `You are an expert ${language} developer. Generate clean, efficient, and well-documented ${language} code based on the user's requirements.` 
    },
    { 
      role: 'user', 
      content: `Please generate ${language} code for: ${prompt}` + 
        (context ? `\n\nAdditional context: ${JSON.stringify(context, null, 2)}` : '') 
    }
  ];

  try {
    const response = await aiService.chat('gpt-4', messages);

    res.json({
      message: 'Code generated successfully',
      code: response.content,
      language,
      prompt,
      tokensUsed: response.usage.totalTokens
    });
  } catch (error) {
    logger.error('Code generation error:', error);
    res.status(500).json({ 
      error: 'Failed to generate code' 
    });
  }
}));

// AI Data Analysis
router.post('/data/analyze', [
  body('data').notEmpty(),
  body('analysisType').isIn(['summary', 'insights', 'trends', 'anomalies', 'predictions']),
  body('context').optional().isObject()
], authMiddleware, requireCredits(15), asyncHandler(async (req: AuthenticatedRequest, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }

  const { data, analysisType, context } = req.body;

  const messages = [
    { 
      role: 'system', 
      content: `You are a data analyst. Analyze the provided data and give insights related to ${analysisType}.` 
    },
    { 
      role: 'user', 
      content: `Please analyze this data for ${analysisType}:\n\n${JSON.stringify(data, null, 2)}` +
        (context ? `\n\nContext: ${JSON.stringify(context, null, 2)}` : '') 
    }
  ];

  try {
    const response = await aiService.chat('gpt-4', messages);

    res.json({
      message: 'Data analysis completed successfully',
      analysis: response.content,
      analysisType,
      dataSize: JSON.stringify(data).length,
      tokensUsed: response.usage.totalTokens
    });
  } catch (error) {
    logger.error('Data analysis error:', error);
    res.status(500).json({ 
      error: 'Failed to analyze data' 
    });
  }
}));

export default router;