import { api } from './client';
import { AIModel, ChatConversation } from '../../types';

export const aiAPI = {
  // Get available AI models
  getModels: () => 
    api.get<{ models: AIModel[] }>('/ai/models'),

  // Start new chat conversation
  startChat: (data: {
    model: string;
    messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
    maxTokens?: number;
    temperature?: number;
    workspaceId?: string;
  }) => 
    api.post<{ 
      response: {
        content: string;
        usage: {
          promptTokens: number;
          completionTokens: number;
          totalTokens: number;
        };
        model: string;
        finishReason: string;
      };
      conversationId: string;
      creditsUsed: number;
      creditsRemaining: number;
    }>('/ai/chat', data),

  // Continue chat conversation
  continueChat: (conversationId: string, data: {
    messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
  }) => 
    api.post<{ 
      response: {
        content: string;
        usage: {
          promptTokens: number;
          completionTokens: number;
          totalTokens: number;
        };
        model: string;
        finishReason: string;
      };
      conversationId: string;
      creditsUsed: number;
      creditsRemaining: number;
    }>(`/ai/chat/${conversationId}`, data),

  // Get conversation history
  getConversations: (params?: { page?: number; limit?: number }) => 
    api.get<{ 
      conversations: ChatConversation[];
      pagination: {
        page: number;
        limit: number;
        total: number;
        pages: number;
      };
    }>('/ai/conversations', { params }),

  // Get specific conversation
  getConversation: (id: string) => 
    api.get<{ conversation: ChatConversation }>(`/ai/conversations/${id}`),

  // Delete conversation
  deleteConversation: (id: string) => 
    api.delete(`/ai/conversations/${id}`),

  // IntelliMemory: Index document
  indexDocument: (data: {
    content: string;
    title?: string;
    tags?: string[];
    metadata?: Record<string, any>;
  }) => 
    api.post<{ message: string }>('/ai/memory/index', data),

  // IntelliMemory: Semantic search
  semanticSearch: (data: {
    query: string;
    limit?: number;
  }) => 
    api.post<{ 
      query: string;
      results: any[];
      count: number;
    }>('/ai/memory/search', data),

  // Generate embeddings
  generateEmbedding: (data: {
    text: string;
    model?: string;
  }) => 
    api.post<{ 
      embedding: number[];
      model: string;
      dimensions: number;
    }>('/ai/embeddings', data),

  // AI Code Generation
  generateCode: (data: {
    prompt: string;
    language: string;
    context?: Record<string, any>;
  }) => 
    api.post<{ 
      code: string;
      language: string;
      prompt: string;
      tokensUsed: number;
    }>('/ai/code/generate', data),

  // AI Data Analysis
  analyzeData: (data: {
    data: any;
    analysisType: 'summary' | 'insights' | 'trends' | 'anomalies' | 'predictions';
    context?: Record<string, any>;
  }) => 
    api.post<{ 
      analysis: string;
      analysisType: string;
      dataSize: number;
      tokensUsed: number;
    }>('/ai/data/analyze', data),
};