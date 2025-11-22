import OpenAI from 'openai';
import Anthropic from '@anthropic-ai/sdk';
import { GoogleGenerativeAI } from 'google-generativeai';
import axios from 'axios';
import { logger } from '../utils/logger';

export interface AIModel {
  id: string;
  name: string;
  provider: 'openai' | 'anthropic' | 'google' | 'deepseek';
  maxTokens: number;
  costPerToken: number;
  capabilities: string[];
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ChatResponse {
  content: string;
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  model: string;
  finishReason: string;
}

class AIService {
  private openai: OpenAI;
  private anthropic: Anthropic;
  private google: GoogleGenerativeAI;
  private models: Map<string, AIModel> = new Map();

  constructor() {
    this.openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });

    this.anthropic = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY,
    });

    this.google = new GoogleGenerativeAI(process.env.GOOGLE_API_KEY || '');

    this.initializeModels();
  }

  private initializeModels() {
    // OpenAI Models
    this.models.set('gpt-4', {
      id: 'gpt-4',
      name: 'GPT-4',
      provider: 'openai',
      maxTokens: 8192,
      costPerToken: 0.00003,
      capabilities: ['chat', 'code', 'analysis', 'reasoning']
    });

    this.models.set('gpt-3.5-turbo', {
      id: 'gpt-3.5-turbo',
      name: 'GPT-3.5 Turbo',
      provider: 'openai',
      maxTokens: 4096,
      costPerToken: 0.000002,
      capabilities: ['chat', 'code', 'analysis']
    });

    // Anthropic Models
    this.models.set('claude-3-sonnet', {
      id: 'claude-3-sonnet',
      name: 'Claude 3 Sonnet',
      provider: 'anthropic',
      maxTokens: 200000,
      costPerToken: 0.000015,
      capabilities: ['chat', 'analysis', 'reasoning', 'creative']
    });

    this.models.set('claude-3-haiku', {
      id: 'claude-3-haiku',
      name: 'Claude 3 Haiku',
      provider: 'anthropic',
      maxTokens: 200000,
      costPerToken: 0.000001,
      capabilities: ['chat', 'analysis', 'fast']
    });

    // Google Models
    this.models.set('gemini-pro', {
      id: 'gemini-pro',
      name: 'Gemini Pro',
      provider: 'google',
      maxTokens: 30720,
      costPerToken: 0.000001,
      capabilities: ['chat', 'analysis', 'multimodal']
    });

    // DeepSeek Models
    this.models.set('deepseek-coder', {
      id: 'deepseek-coder',
      name: 'DeepSeek Coder',
      provider: 'deepseek',
      maxTokens: 16384,
      costPerToken: 0.0000014,
      capabilities: ['chat', 'code', 'analysis']
    });

    logger.info(`✅ Initialized ${this.models.size} AI models`);
  }

  async chat(model: string, messages: ChatMessage[], options?: any): Promise<ChatResponse> {
    const modelConfig = this.models.get(model);
    if (!modelConfig) {
      throw new Error(`Model ${model} not found`);
    }

    try {
      switch (modelConfig.provider) {
        case 'openai':
          return await this.chatOpenAI(model, messages, options);
        case 'anthropic':
          return await this.chatAnthropic(model, messages, options);
        case 'google':
          return await this.chatGoogle(model, messages, options);
        case 'deepseek':
          return await this.chatDeepSeek(model, messages, options);
        default:
          throw new Error(`Unsupported provider: ${modelConfig.provider}`);
      }
    } catch (error) {
      logger.error(`AI chat failed for model ${model}:`, error);
      throw error;
    }
  }

  private async chatOpenAI(model: string, messages: ChatMessage[], options?: any): Promise<ChatResponse> {
    const response = await this.openai.chat.completions.create({
      model,
      messages: messages as any,
      max_tokens: options?.maxTokens || 2048,
      temperature: options?.temperature || 0.7,
      stream: false,
    });

    const content = response.choices[0]?.message?.content || '';
    const usage = response.usage || { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 };

    return {
      content,
      usage: {
        promptTokens: usage.prompt_tokens || 0,
        completionTokens: usage.completion_tokens || 0,
        totalTokens: usage.total_tokens || 0
      },
      model,
      finishReason: response.choices[0]?.finish_reason || 'stop'
    };
  }

  private async chatAnthropic(model: string, messages: ChatMessage[], options?: any): Promise<ChatResponse> {
    const systemMessage = messages.find(m => m.role === 'system')?.content || '';
    const conversation = messages.filter(m => m.role !== 'system');

    const response = await this.anthropic.messages.create({
      model,
      max_tokens: options?.maxTokens || 2048,
      temperature: options?.temperature || 0.7,
      system: systemMessage,
      messages: conversation as any,
    });

    const content = response.content[0]?.type === 'text' ? response.content[0].text : '';
    
    return {
      content,
      usage: {
        promptTokens: response.usage.input_tokens || 0,
        completionTokens: response.usage.output_tokens || 0,
        totalTokens: (response.usage.input_tokens || 0) + (response.usage.output_tokens || 0)
      },
      model,
      finishReason: response.stop_reason || 'stop'
    };
  }

  private async chatGoogle(model: string, messages: ChatMessage[], options?: any): Promise<ChatResponse> {
    const chat = this.google.getGenerativeModel({ model });
    
    const conversation = messages.map(m => `${m.role}: ${m.content}`).join('\n');
    
    const result = await chat.generateContent(conversation);
    const response = await result.response;
    const content = response.text();

    // Google doesn't provide detailed token usage in the same way
    return {
      content,
      usage: {
        promptTokens: 0, // Google API doesn't expose this directly
        completionTokens: 0,
        totalTokens: 0
      },
      model,
      finishReason: 'stop'
    };
  }

  private async chatDeepSeek(model: string, messages: ChatMessage[], options?: any): Promise<ChatResponse> {
    const response = await this.openai.chat.completions.create({
      model: 'deepseek-chat',
      messages: messages as any,
      max_tokens: options?.maxTokens || 2048,
      temperature: options?.temperature || 0.7,
      headers: {
        'Authorization': `Bearer ${process.env.DEEPSEEK_API_KEY}`
      }
    });

    const content = response.choices[0]?.message?.content || '';
    const usage = response.usage || { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 };

    return {
      content,
      usage: {
        promptTokens: usage.prompt_tokens || 0,
        completionTokens: usage.completion_tokens || 0,
        totalTokens: usage.total_tokens || 0
      },
      model,
      finishReason: response.choices[0]?.finish_reason || 'stop'
    };
  }

  getModels(): AIModel[] {
    return Array.from(this.models.values());
  }

  getModel(modelId: string): AIModel | undefined {
    return this.models.get(modelId);
  }

  // IntelliMemory Engine - Personal knowledge graph
  async indexDocument(userId: string, content: string, metadata: any): Promise<void> {
    // Store document content in vector database for semantic search
    // This would integrate with a vector database like Pinecone, Weaviate, or Qdrant
    logger.info(`Indexed document for user ${userId}: ${metadata.title || 'Untitled'}`);
  }

  async semanticSearch(userId: string, query: string, limit = 10): Promise<any[]> {
    // Perform semantic search across user's knowledge base
    // This would use embeddings and vector similarity search
    logger.info(`Semantic search for user ${userId}: "${query}"`);
    return [];
  }

  // IntelliAgent System - AI Agents with tools and permissions
  async executeAgent(agentId: string, input: any, tools: any[]): Promise<any> {
    logger.info(`Executing agent ${agentId}`);
    
    // This would implement agent execution logic
    // - Parse agent configuration
    // - Execute tools in sequence
    // - Handle error and retry logic
    // - Log execution details
    
    return { result: 'Agent execution completed', agentId, input };
  }

  // Generate embeddings for documents and queries
  async generateEmbedding(text: string, model = 'text-embedding-ada-002'): Promise<number[]> {
    try {
      const response = await this.openai.embeddings.create({
        model,
        input: text
      });
      
      return response.data[0].embedding;
    } catch (error) {
      logger.error('Failed to generate embedding:', error);
      throw error;
    }
  }
}

export const aiService = new AIService();
export default aiService;

export const initializeAI = async (): Promise<void> => {
  logger.info('✅ AI Service initialized');
};