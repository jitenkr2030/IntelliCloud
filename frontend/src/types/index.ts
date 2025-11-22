// Auth types
export interface User {
  id: string;
  email: string;
  username: string;
  fullName?: string;
  planType: 'free' | 'pro' | 'enterprise';
  creditsRemaining: number;
  preferences?: Record<string, any>;
  createdAt: string;
  updatedAt: string;
}

export interface AuthState {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
}

// Workspace types
export interface Workspace {
  id: string;
  userId: string;
  name: string;
  description?: string;
  status: 'stopped' | 'running' | 'starting' | 'stopping' | 'error';
  cpuCores: number;
  memoryGb: number;
  storageGb: number;
  region: string;
  containerId?: string;
  ipAddress?: string;
  port: number;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceStats {
  cpuUsage: number;
  memoryUsage: number;
  memoryLimit: number;
  networkIO: Record<string, any>;
  blockIO: Record<string, any>;
  timestamp: string;
}

// AI types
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

export interface ChatConversation {
  id: string;
  userId: string;
  workspaceId?: string;
  modelName: string;
  messages: ChatMessage[];
  tokenCount: number;
  createdAt: string;
  updatedAt: string;
}

// Automation types
export interface Automation {
  id: string;
  userId: string;
  workspaceId: string;
  name: string;
  description?: string;
  type: 'scheduled' | 'event' | 'ai' | 'manual';
  status: 'active' | 'inactive' | 'paused' | 'error';
  workflowDefinition: WorkflowDefinition;
  triggers: AutomationTrigger[];
  createdAt: string;
  updatedAt: string;
  lastRunAt?: string;
  nextRunAt?: string;
  runCount: number;
  failureCount: number;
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

// File types
export interface FileItem {
  id: string;
  workspaceId: string;
  userId: string;
  name: string;
  path: string;
  mimeType: string;
  size: number;
  storageKey: string;
  checksum: string;
  createdAt: string;
  updatedAt: string;
  isDeleted: boolean;
  isDirectory: boolean;
}

// Project types
export interface Project {
  id: string;
  userId: string;
  workspaceId: string;
  name: string;
  description?: string;
  repositoryUrl?: string;
  status: 'stopped' | 'running' | 'deploying' | 'stopping';
  configuration: Record<string, any>;
  domain?: string;
  sslStatus: 'pending' | 'active' | 'expired';
  createdAt: string;
  updatedAt: string;
}

// Agent types
export interface Agent {
  id: string;
  userId: string;
  workspaceId?: string;
  name: string;
  type: 'research' | 'coding' | 'data_analysis' | 'automation' | 'web_scraping' | 'custom';
  description?: string;
  configuration: Record<string, any>;
  tools: string[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

// Team types
export interface Team {
  id: string;
  name: string;
  slug: string;
  ownerId: string;
  settings: Record<string, any>;
  createdAt: string;
  updatedAt: string;
  role?: 'owner' | 'admin' | 'member' | 'viewer';
  members?: TeamMember[];
}

export interface TeamMember {
  id: string;
  userId: string;
  teamId: string;
  role: 'admin' | 'member' | 'viewer';
  joinedAt: string;
  user: {
    id: string;
    username: string;
    email: string;
  };
}

// Billing types
export interface BillingAccount {
  id: string;
  userId: string;
  stripeCustomerId: string;
  status: 'active' | 'canceled' | 'past_due';
  currentPlan: {
    id: string;
    name: string;
    stripeSubscriptionId?: string;
  };
  currentPeriodStart: string;
  currentPeriodEnd: string;
  monthlyUsage: number;
}

export interface UsageLog {
  id: string;
  userId: string;
  resourceType: string;
  operation: string;
  amount: number;
  cost: number;
  metadata?: Record<string, any>;
  createdAt: string;
}

export interface Plan {
  id: string;
  name: string;
  description: string;
  price: number;
  currency: string;
  interval: string;
  features: string[];
  limits: {
    workspaces: number;
    cpuCores: number;
    memoryGb: number;
    storageGb: number;
    aiCredits: number;
    automations: number;
    teamMembers: number;
  };
  stripePriceId?: string;
}