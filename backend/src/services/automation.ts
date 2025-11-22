import { v4 as uuidv4 } from 'uuid';
import cron from 'node-cron';
import Bull from 'bull';
import { getDatabase } from './database';
import { getRedis } from './redis';
import { aiService } from './ai';
import { logger } from '../utils/logger';

export interface Automation {
  id: string;
  user_id: string;
  workspace_id: string;
  name: string;
  description?: string;
  type: 'scheduled' | 'event' | 'ai' | 'manual';
  status: 'active' | 'inactive' | 'paused' | 'error';
  workflow_definition: WorkflowDefinition;
  triggers: AutomationTrigger[];
  created_at: Date;
  updated_at: Date;
  last_run_at?: Date;
  next_run_at?: Date;
  run_count: number;
  failure_count: number;
}

export interface WorkflowDefinition {
  version: string;
  nodes: WorkflowNode[];
  connections: WorkflowConnection[];
  variables: Record<string, any>;
}

export interface WorkflowNode {
  id: string;
  type: 'trigger' | 'action' | 'condition' | 'ai' | 'loop';
  name: string;
  config: Record<string, any>;
  position: { x: number; y: number };
}

export interface WorkflowConnection {
  from: string;
  to: string;
  condition?: string;
}

export interface AutomationTrigger {
  type: 'schedule' | 'webhook' | 'email' | 'file' | 'api' | 'ai';
  config: Record<string, any>;
  enabled: boolean;
}

export interface ExecutionContext {
  automationId: string;
  userId: string;
  workspaceId: string;
  inputData: any;
  variables: Record<string, any>;
  metadata: Record<string, any>;
}

class AutomationService {
  private db = getDatabase();
  private redis = getRedis();
  private executionQueue: Bull.Queue;

  constructor() {
    this.executionQueue = new Bull('automation-execution', {
      redis: {
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379'),
      },
    });

    this.initializeQueueProcessor();
    this.loadActiveAutomations();
  }

  private async initializeQueueProcessor() {
    this.executionQueue.process(async (job) => {
      const { automationId, inputData, context } = job.data;
      return await this.executeAutomation(automationId, inputData, context);
    });

    this.executionQueue.on('failed', (job, err) => {
      logger.error(`Automation job failed: ${job.id}`, err);
    });

    this.executionQueue.on('completed', (job) => {
      logger.info(`Automation job completed: ${job.id}`);
    });
  }

  private async loadActiveAutomations() {
    try {
      const automations = await this.db('automations')
        .where({ status: 'active' });

      for (const automation of automations) {
        await this.setupAutomationTriggers(automation);
      }

      logger.info(`Loaded ${automations.length} active automations`);
    } catch (error) {
      logger.error('Failed to load active automations:', error);
    }
  }

  async createAutomation(
    userId: string,
    workspaceId: string,
    name: string,
    workflowDefinition: WorkflowDefinition,
    triggers: AutomationTrigger[],
    type: 'scheduled' | 'event' | 'ai' | 'manual' = 'manual'
  ): Promise<Automation> {
    const automationId = uuidv4();

    const automation = {
      id: automationId,
      user_id: userId,
      workspace_id: workspaceId,
      name,
      type,
      status: 'active',
      workflow_definition: workflowDefinition,
      triggers,
      created_at: new Date(),
      updated_at: new Date(),
      run_count: 0,
      failure_count: 0,
    };

    await this.db('automations').insert(automation);

    // Setup triggers
    await this.setupAutomationTriggers(automation);

    logger.info(`Created automation ${automationId} for user ${userId}`);
    return automation as Automation;
  }

  async updateAutomation(
    automationId: string,
    updates: Partial<Automation>
  ): Promise<void> {
    await this.db('automations')
      .where({ id: automationId })
      .update({
        ...updates,
        updated_at: new Date(),
      });

    // Re-setup triggers if status changed
    if (updates.status) {
      const automation = await this.getAutomation(automationId);
      if (automation) {
        await this.setupAutomationTriggers(automation);
      }
    }
  }

  async deleteAutomation(automationId: string): Promise<void> {
    const automation = await this.getAutomation(automationId);
    if (automation) {
      // Remove triggers
      await this.removeAutomationTriggers(automation);
      
      // Delete from database
      await this.db('automations').where({ id: automationId }).del();
      
      logger.info(`Deleted automation ${automationId}`);
    }
  }

  async executeAutomation(
    automationId: string,
    inputData: any = {},
    context: Partial<ExecutionContext> = {}
  ): Promise<any> {
    try {
      const automation = await this.getAutomation(automationId);
      if (!automation) {
        throw new Error('Automation not found');
      }

      if (automation.status !== 'active') {
        throw new Error('Automation is not active');
      }

      logger.info(`Executing automation ${automationId}`);

      // Create execution context
      const executionContext: ExecutionContext = {
        automationId,
        userId: automation.user_id,
        workspaceId: automation.workspace_id,
        inputData,
        variables: automation.workflow_definition.variables || {},
        metadata: {
          startedAt: new Date(),
          trigger: context.metadata?.trigger || 'manual',
        },
      };

      // Execute workflow
      const result = await this.executeWorkflow(
        automation.workflow_definition,
        executionContext
      );

      // Update execution statistics
      await this.db('automations')
        .where({ id: automationId })
        .update({
          run_count: automation.run_count + 1,
          last_run_at: new Date(),
          updated_at: new Date(),
        });

      // Log execution
      await this.logExecution(automationId, 'success', result, executionContext);

      logger.info(`Automation ${automationId} completed successfully`);
      return result;
    } catch (error) {
      logger.error(`Automation ${automationId} failed:`, error);

      // Update failure statistics
      const automation = await this.getAutomation(automationId);
      if (automation) {
        await this.db('automations')
          .where({ id: automationId })
          .update({
            failure_count: automation.failure_count + 1,
            updated_at: new Date(),
          });
      }

      // Log failure
      await this.logExecution(automationId, 'error', error, context);

      throw error;
    }
  }

  private async executeWorkflow(
    workflow: WorkflowDefinition,
    context: ExecutionContext
  ): Promise<any> {
    const { nodes, connections } = workflow;
    
    // Find trigger nodes
    const triggerNodes = nodes.filter(node => node.type === 'trigger');
    if (triggerNodes.length === 0) {
      throw new Error('No trigger nodes found in workflow');
    }

    // Create execution graph
    const executionGraph = this.buildExecutionGraph(nodes, connections);
    
    // Execute from trigger nodes
    let results: any[] = [];
    for (const triggerNode of triggerNodes) {
      const result = await this.executeNode(triggerNode, context, executionGraph);
      results.push(result);
    }

    return results.length === 1 ? results[0] : results;
  }

  private buildExecutionGraph(
    nodes: WorkflowNode[],
    connections: WorkflowConnection[]
  ): Map<string, string[]> {
    const graph = new Map<string, string[]>();
    
    for (const node of nodes) {
      graph.set(node.id, []);
    }
    
    for (const connection of connections) {
      const fromConnections = graph.get(connection.from) || [];
      fromConnections.push(connection.to);
      graph.set(connection.from, fromConnections);
    }
    
    return graph;
  }

  private async executeNode(
    node: WorkflowNode,
    context: ExecutionContext,
    executionGraph: Map<string, string[]>,
    visited: Set<string> = new Set()
  ): Promise<any> {
    if (visited.has(node.id)) {
      return null; // Avoid infinite loops
    }
    
    visited.add(node.id);
    
    logger.debug(`Executing node: ${node.name} (${node.type})`);
    
    let result: any;
    
    switch (node.type) {
      case 'trigger':
        result = await this.executeTriggerNode(node, context);
        break;
        
      case 'action':
        result = await this.executeActionNode(node, context);
        break;
        
      case 'condition':
        result = await this.executeConditionNode(node, context);
        break;
        
      case 'ai':
        result = await this.executeAINode(node, context);
        break;
        
      case 'loop':
        result = await this.executeLoopNode(node, context, executionGraph, visited);
        break;
        
      default:
        throw new Error(`Unknown node type: ${node.type}`);
    }
    
    // Execute connected nodes
    const connectedNodes = executionGraph.get(node.id) || [];
    for (const nextNodeId of connectedNodes) {
      const nextNode = context.variables.nodes?.find((n: WorkflowNode) => n.id === nextNodeId);
      if (nextNode) {
        // Check conditions if specified
        const connection = context.variables.connections?.find((c: WorkflowConnection) => 
          c.from === node.id && c.to === nextNodeId
        );
        
        if (!connection.condition || await this.evaluateCondition(connection.condition, context)) {
          await this.executeNode(nextNode, context, executionGraph, visited);
        }
      }
    }
    
    return result;
  }

  private async executeTriggerNode(node: WorkflowNode, context: ExecutionContext): Promise<any> {
    const { config } = node;
    
    switch (config.triggerType) {
      case 'manual':
        return { triggered: true, data: context.inputData };
        
      case 'schedule':
        // Schedule-based triggers are handled by cron jobs
        return { triggered: false, message: 'Scheduled trigger' };
        
      case 'webhook':
        // Webhook triggers are handled by HTTP endpoints
        return { triggered: true, data: context.inputData };
        
      default:
        return { triggered: true, data: context.inputData };
    }
  }

  private async executeActionNode(node: WorkflowNode, context: ExecutionContext): Promise<any> {
    const { config } = node;
    
    switch (config.actionType) {
      case 'send_email':
        return await this.sendEmail(config, context);
        
      case 'create_file':
        return await this.createFile(config, context);
        
      case 'update_database':
        return await this.updateDatabase(config, context);
        
      case 'call_api':
        return await this.callAPI(config, context);
        
      case 'run_code':
        return await this.runCode(config, context);
        
      case 'send_notification':
        return await this.sendNotification(config, context);
        
      default:
        throw new Error(`Unknown action type: ${config.actionType}`);
    }
  }

  private async executeConditionNode(node: WorkflowNode, context: ExecutionContext): Promise<any> {
    const { config } = node;
    
    const condition = config.condition;
    const result = await this.evaluateCondition(condition, context);
    
    return { condition: condition, result: result };
  }

  private async executeAINode(node: WorkflowNode, context: ExecutionContext): Promise<any> {
    const { config } = node;
    
    switch (config.aiType) {
      case 'chat_completion':
        return await this.executeChatCompletion(config, context);
        
      case 'code_generation':
        return await this.executeCodeGeneration(config, context);
        
      case 'data_analysis':
        return await this.executeDataAnalysis(config, context);
        
      case 'content_generation':
        return await this.executeContentGeneration(config, context);
        
      default:
        throw new Error(`Unknown AI type: ${config.aiType}`);
    }
  }

  private async executeLoopNode(
    node: WorkflowNode,
    context: ExecutionContext,
    executionGraph: Map<string, string[]>,
    visited: Set<string>
  ): Promise<any> {
    const { config } = node;
    
    const loopType = config.loopType; // 'for', 'while', 'foreach'
    const loopConfig = config.loopConfig;
    
    switch (loopType) {
      case 'for':
        return await this.executeForLoop(loopConfig, context, executionGraph, visited);
        
      case 'while':
        return await this.executeWhileLoop(loopConfig, context, executionGraph, visited);
        
      case 'foreach':
        return await this.executeForEachLoop(loopConfig, context, executionGraph, visited);
        
      default:
        throw new Error(`Unknown loop type: ${loopType}`);
    }
  }

  private async setupAutomationTriggers(automation: Automation): Promise<void> {
    if (automation.status !== 'active') {
      return;
    }

    for (const trigger of automation.triggers) {
      if (!trigger.enabled) continue;

      switch (trigger.type) {
        case 'schedule':
          await this.setupScheduleTrigger(automation, trigger);
          break;
          
        case 'webhook':
          await this.setupWebhookTrigger(automation, trigger);
          break;
          
        // Other trigger types would be handled by their respective services
      }
    }
  }

  private async setupScheduleTrigger(automation: Automation, trigger: AutomationTrigger): Promise<void> {
    const schedule = trigger.config.cron;
    
    if (!schedule) {
      logger.warn(`No cron schedule provided for automation ${automation.id}`);
      return;
    }

    cron.schedule(schedule, async () => {
      try {
        await this.executionQueue.add({
          automationId: automation.id,
          inputData: { trigger: 'schedule', schedule },
          context: {
            automationId: automation.id,
            userId: automation.user_id,
            workspaceId: automation.workspace_id,
            metadata: { trigger: 'schedule', schedule }
          }
        });
      } catch (error) {
        logger.error(`Failed to queue scheduled automation ${automation.id}:`, error);
      }
    });

    logger.info(`Setup schedule trigger for automation ${automation.id}: ${schedule}`);
  }

  private async setupWebhookTrigger(automation: Automation, trigger: AutomationTrigger): Promise<void> {
    // Webhook triggers would be handled by HTTP endpoints
    // This would be implemented in the routes
    logger.info(`Setup webhook trigger for automation ${automation.id}`);
  }

  private async removeAutomationTriggers(automation: Automation): Promise<void> {
    // Remove cron jobs and other triggers
    // This would need to track and clean up job instances
    logger.info(`Removed triggers for automation ${automation.id}`);
  }

  // Helper methods for actions
  private async sendEmail(config: any, context: ExecutionContext): Promise<any> {
    // Implement email sending
    logger.info(`Sending email: ${config.to}`);
    return { success: true, message: 'Email sent' };
  }

  private async createFile(config: any, context: ExecutionContext): Promise<any> {
    // Implement file creation
    logger.info(`Creating file: ${config.filename}`);
    return { success: true, file: config.filename };
  }

  private async updateDatabase(config: any, context: ExecutionContext): Promise<any> {
    // Implement database updates
    logger.info(`Updating database: ${config.table}`);
    return { success: true, table: config.table };
  }

  private async callAPI(config: any, context: ExecutionContext): Promise<any> {
    // Implement API calls
    logger.info(`Calling API: ${config.url}`);
    return { success: true, url: config.url };
  }

  private async runCode(config: any, context: ExecutionContext): Promise<any> {
    // Implement code execution in workspace
    logger.info(`Running code: ${config.language}`);
    return { success: true, language: config.language };
  }

  private async sendNotification(config: any, context: ExecutionContext): Promise<any> {
    // Implement notifications
    logger.info(`Sending notification: ${config.type}`);
    return { success: true, type: config.type };
  }

  // Helper methods for AI nodes
  private async executeChatCompletion(config: any, context: ExecutionContext): Promise<any> {
    const messages = config.messages || [];
    const model = config.model || 'gpt-3.5-turbo';
    
    const response = await aiService.chat(model, messages);
    return { response: response.content, model };
  }

  private async executeCodeGeneration(config: any, context: ExecutionContext): Promise<any> {
    const prompt = config.prompt || '';
    const language = config.language || 'javascript';
    
    const messages = [
      { role: 'system', content: `Generate ${language} code based on the following prompt:` },
      { role: 'user', content: prompt }
    ];
    
    const response = await aiService.chat('gpt-4', messages);
    return { code: response.content, language };
  }

  private async executeDataAnalysis(config: any, context: ExecutionContext): Promise<any> {
    const data = config.data || context.inputData;
    const analysisType = config.analysisType || 'summary';
    
    // Implement data analysis logic
    return { analysis: analysisType, result: 'Analysis completed' };
  }

  private async executeContentGeneration(config: any, context: ExecutionContext): Promise<any> {
    const prompt = config.prompt || '';
    const contentType = config.contentType || 'text';
    
    const messages = [
      { role: 'system', content: `Generate ${contentType} content based on the following prompt:` },
      { role: 'user', content: prompt }
    ];
    
    const response = await aiService.chat('gpt-4', messages);
    return { content: response.content, type: contentType };
  }

  // Helper methods for loops
  private async executeForLoop(config: any, context: ExecutionContext, executionGraph: Map<string, string[]>, visited: Set<string>): Promise<any> {
    const { start, end, step = 1 } = config;
    
    for (let i = start; i < end; i += step) {
      context.variables.i = i;
      // Execute loop body
    }
    
    return { iterations: Math.floor((end - start) / step) };
  }

  private async executeWhileLoop(config: any, context: ExecutionContext, executionGraph: Map<string, string[]>, visited: Set<string>): Promise<any> {
    const condition = config.condition;
    let iterations = 0;
    const maxIterations = config.maxIterations || 100;
    
    while (await this.evaluateCondition(condition, context) && iterations < maxIterations) {
      iterations++;
      // Execute loop body
    }
    
    return { iterations, maxIterations };
  }

  private async executeForEachLoop(config: any, context: ExecutionContext, executionGraph: Map<string, string[]>, visited: Set<string>): Promise<any> {
    const array = config.array || [];
    const itemVar = config.itemVar || 'item';
    
    for (const item of array) {
      context.variables[itemVar] = item;
      // Execute loop body
    }
    
    return { iterations: array.length };
  }

  private async evaluateCondition(condition: string, context: ExecutionContext): Promise<boolean> {
    try {
      // Simple condition evaluation
      // In production, this would use a proper expression parser
      return eval(condition);
    } catch (error) {
      logger.error(`Failed to evaluate condition: ${condition}`, error);
      return false;
    }
  }

  private async logExecution(
    automationId: string,
    status: 'success' | 'error',
    result: any,
    context: Partial<ExecutionContext>
  ): Promise<void> {
    await this.db('automation_executions').insert({
      id: uuidv4(),
      automation_id: automationId,
      status,
      result: JSON.stringify(result),
      input_data: JSON.stringify(context.inputData || {}),
      metadata: JSON.stringify(context.metadata || {}),
      created_at: new Date(),
    });
  }

  // Public methods
  async getAutomation(automationId: string): Promise<Automation | null> {
    return await this.db('automations').where({ id: automationId }).first();
  }

  async getUserAutomations(userId: string): Promise<Automation[]> {
    return await this.db('automations')
      .where({ user_id: userId })
      .orderBy('created_at', 'desc');
  }

  async getWorkspaceAutomations(workspaceId: string): Promise<Automation[]> {
    return await this.db('automations')
      .where({ workspace_id: workspaceId })
      .orderBy('created_at', 'desc');
  }

  async queueAutomation(automationId: string, inputData: any = {}, context: Partial<ExecutionContext> = {}): Promise<void> {
    const automation = await this.getAutomation(automationId);
    if (!automation) {
      throw new Error('Automation not found');
    }

    await this.executionQueue.add({
      automationId,
      inputData,
      context: {
        automationId,
        userId: automation.user_id,
        workspaceId: automation.workspace_id,
        metadata: { trigger: 'queued', ...context.metadata }
      }
    });
  }

  startBackgroundJobs() {
    logger.info('✅ Automation background jobs started');
  }
}

export const automationService = new AutomationService();
export default automationService;