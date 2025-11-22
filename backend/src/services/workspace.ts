import Docker from 'dockerode';
import { v4 as uuidv4 } from 'uuid';
import { getDatabase } from './database';
import { getRedis } from './redis';
import { logger } from '../utils/logger';

export interface Workspace {
  id: string;
  user_id: string;
  name: string;
  description?: string;
  status: 'stopped' | 'running' | 'starting' | 'stopping' | 'error';
  cpu_cores: number;
  memory_gb: number;
  storage_gb: number;
  region: string;
  container_id?: string;
  ip_address?: string;
  port: number;
  created_at: Date;
  updated_at: Date;
}

export interface WorkspaceConfig {
  os: 'ubuntu' | 'debian' | 'alpine' | 'node' | 'python' | 'go';
  packages: string[];
  ports: number[];
  environment: Record<string, string>;
  auto_start: boolean;
}

class WorkspaceService {
  private docker: Docker;
  private db = getDatabase();
  private redis = getRedis();

  constructor() {
    this.docker = new Docker({
      socketPath: '/var/run/docker.sock'
    });
  }

  async createWorkspace(
    userId: string, 
    config: Partial<WorkspaceConfig> = {}
  ): Promise<Workspace> {
    const workspaceId = uuidv4();
    const defaultConfig: WorkspaceConfig = {
      os: 'ubuntu',
      packages: [],
      ports: [3000, 8000],
      environment: {},
      auto_start: true,
      ...config
    };

    try {
      // Create workspace record in database
      const [workspace] = await this.db('workspaces').insert({
        id: workspaceId,
        user_id: userId,
        name: `Workspace ${workspaceId.substring(0, 8)}`,
        description: 'Created automatically',
        status: 'stopped',
        cpu_cores: 2,
        memory_gb: 4,
        storage_gb: 10,
        region: 'us-west-2',
        port: 3000 + Math.floor(Math.random() * 1000),
        created_at: new Date(),
        updated_at: new Date(),
      }).returning('*');

      // Create Docker container
      const container = await this.createContainer(workspace, defaultConfig);
      
      // Update workspace with container info
      await this.db('workspaces')
        .where({ id: workspaceId })
        .update({
          container_id: container.Id,
          status: defaultConfig.auto_start ? 'starting' : 'stopped',
          updated_at: new Date(),
        });

      logger.info(`Created workspace ${workspaceId} for user ${userId}`);

      return {
        ...workspace,
        container_id: container.Id,
        status: defaultConfig.auto_start ? 'starting' : 'stopped'
      };
    } catch (error) {
      logger.error('Failed to create workspace:', error);
      throw error;
    }
  }

  private async createContainer(workspace: Workspace, config: WorkspaceConfig): Promise<any> {
    const image = this.getImageForOS(config.os);
    
    // Environment variables
    const env = Object.entries(config.environment).map(([key, value]) => `${key}=${value}`);
    env.push(`WORKSPACE_ID=${workspace.id}`);
    env.push(`WORKSPACE_PORT=${workspace.port}`);

    const containerConfig = {
      Image: image,
      Env: env,
      ExposedPorts: {
        [`${workspace.port}/tcp`]: {}
      },
      HostConfig: {
        PortBindings: {
          [`${workspace.port}/tcp`]: [{ HostPort: `${workspace.port}` }]
        },
        Memory: config.memory_gb * 1024 * 1024 * 1024,
        CpuPeriod: 100000,
        CpuQuota: config.cpu_cores * 100000,
        Binds: [`workspace-${workspace.id}:/workspace`]
      },
      WorkingDir: '/workspace',
      Cmd: ['/bin/bash']
    };

    const container = await this.docker.createContainer(containerConfig);
    
    if (config.auto_start) {
      await container.start();
    }

    return container;
  }

  private getImageForOS(os: string): string {
    const images = {
      ubuntu: 'ubuntu:22.04',
      debian: 'debian:11',
      alpine: 'alpine:latest',
      node: 'node:18-alpine',
      python: 'python:3.11-slim',
      go: 'golang:1.21-alpine'
    };
    return images[os] || images.ubuntu;
  }

  async startWorkspace(workspaceId: string): Promise<void> {
    try {
      const workspace = await this.getWorkspace(workspaceId);
      if (!workspace.container_id) {
        throw new Error('Workspace container not found');
      }

      await this.db('workspaces')
        .where({ id: workspaceId })
        .update({ status: 'starting', updated_at: new Date() });

      const container = this.docker.getContainer(workspace.container_id);
      await container.start();

      // Wait for container to be ready
      await this.waitForContainerReady(container);

      await this.db('workspaces')
        .where({ id: workspaceId })
        .update({ status: 'running', updated_at: new Date() });

      // Get container IP
      const containerInfo = await container.inspect();
      const ipAddress = containerInfo.NetworkSettings.IPAddress;

      await this.db('workspaces')
        .where({ id: workspaceId })
        .update({ ip_address: ipAddress, updated_at: new Date() });

      logger.info(`Started workspace ${workspaceId} at ${ipAddress}:${workspace.port}`);
    } catch (error) {
      logger.error(`Failed to start workspace ${workspaceId}:`, error);
      await this.db('workspaces')
        .where({ id: workspaceId })
        .update({ status: 'error', updated_at: new Date() });
      throw error;
    }
  }

  async stopWorkspace(workspaceId: string): Promise<void> {
    try {
      const workspace = await this.getWorkspace(workspaceId);
      if (!workspace.container_id) {
        throw new Error('Workspace container not found');
      }

      await this.db('workspaces')
        .where({ id: workspaceId })
        .update({ status: 'stopping', updated_at: new Date() });

      const container = this.docker.getContainer(workspace.container_id);
      await container.stop({ timeout: 10 });

      await this.db('workspaces')
        .where({ id: workspaceId })
        .update({ status: 'stopped', updated_at: new Date() });

      logger.info(`Stopped workspace ${workspaceId}`);
    } catch (error) {
      logger.error(`Failed to stop workspace ${workspaceId}:`, error);
      throw error;
    }
  }

  async restartWorkspace(workspaceId: string): Promise<void> {
    await this.stopWorkspace(workspaceId);
    await new Promise(resolve => setTimeout(resolve, 2000)); // Wait 2 seconds
    await this.startWorkspace(workspaceId);
  }

  async deleteWorkspace(workspaceId: string): Promise<void> {
    try {
      const workspace = await this.getWorkspace(workspaceId);
      
      if (workspace.container_id) {
        try {
          const container = this.docker.getContainer(workspace.container_id);
          await container.remove({ force: true });
        } catch (error) {
          logger.warn(`Failed to remove container ${workspace.container_id}:`, error);
        }
      }

      // Delete from database
      await this.db('workspaces').where({ id: workspaceId }).del();

      // Clean up storage
      await this.cleanupStorage(workspaceId);

      logger.info(`Deleted workspace ${workspaceId}`);
    } catch (error) {
      logger.error(`Failed to delete workspace ${workspaceId}:`, error);
      throw error;
    }
  }

  async getWorkspace(workspaceId: string): Promise<Workspace | null> {
    const workspace = await this.db('workspaces')
      .where({ id: workspaceId })
      .first();

    return workspace || null;
  }

  async getUserWorkspaces(userId: string): Promise<Workspace[]> {
    return await this.db('workspaces')
      .where({ user_id: userId })
      .orderBy('created_at', 'desc');
  }

  async getWorkspaceStats(workspaceId: string): Promise<any> {
    try {
      const workspace = await this.getWorkspace(workspaceId);
      if (!workspace?.container_id) {
        return null;
      }

      const container = this.docker.getContainer(workspace.container_id);
      const stats = await container.stats({ stream: false });

      return {
        cpu_usage: this.calculateCpuPercent(stats),
        memory_usage: stats.memory_stats.usage,
        memory_limit: stats.memory_stats.limit,
        network_io: stats.networks,
        block_io: stats.blkio_stats,
        timestamp: new Date()
      };
    } catch (error) {
      logger.error(`Failed to get workspace stats ${workspaceId}:`, error);
      return null;
    }
  }

  async executeCode(workspaceId: string, code: string, language: string): Promise<any> {
    try {
      const workspace = await this.getWorkspace(workspaceId);
      if (!workspace?.container_id) {
        throw new Error('Workspace not running');
      }

      const container = this.docker.getContainer(workspace.container_id);
      
      // Create a temporary script file
      const filename = `temp_${Date.now()}.${this.getFileExtension(language)}`;
      const command = this.getExecutionCommand(language, filename);

      // Copy code to container
      const codeBuffer = Buffer.from(code);
      await container.putArchive(codeBuffer, {
        path: '/workspace',
        noOverwriteDirNonDir: false
      });

      // Execute the code
      const exec = await container.exec({
        Cmd: command,
        AttachStdout: true,
        AttachStderr: true,
        WorkingDir: '/workspace'
      });

      const stream = await exec.start({ hijack: true, stdin: false });
      
      return new Promise((resolve, reject) => {
        let output = '';
        let error = '';

        stream.on('data', (chunk: Buffer) => {
          output += chunk.toString();
        });

        stream.on('error', (err: Error) => {
          error = err.message;
          reject(err);
        });

        stream.on('end', () => {
          resolve({ output, error, exitCode: 0 });
        });
      });
    } catch (error) {
      logger.error(`Failed to execute code in workspace ${workspaceId}:`, error);
      throw error;
    }
  }

  async createSnapshot(workspaceId: string, name: string): Promise<string> {
    try {
      const workspace = await this.getWorkspace(workspaceId);
      if (!workspace?.container_id) {
        throw new Error('Workspace container not found');
      }

      const container = this.docker.getContainer(workspace.container_id);
      
      // Create commit
      const image = await container.commit({
        repository: `intellicloud-snapshot-${workspaceId}`,
        tag: name,
        comment: `Snapshot of workspace ${workspaceId} created at ${new Date().toISOString()}`
      });

      // Save snapshot metadata
      const snapshotId = uuidv4();
      await this.db('workspace_snapshots').insert({
        id: snapshotId,
        workspace_id: workspaceId,
        name,
        image_id: image.Id,
        created_at: new Date()
      });

      logger.info(`Created snapshot ${snapshotId} for workspace ${workspaceId}`);
      return snapshotId;
    } catch (error) {
      logger.error(`Failed to create snapshot for workspace ${workspaceId}:`, error);
      throw error;
    }
  }

  async restoreSnapshot(workspaceId: string, snapshotId: string): Promise<void> {
    try {
      const snapshot = await this.db('workspace_snapshots')
        .where({ id: snapshotId, workspace_id: workspaceId })
        .first();

      if (!snapshot) {
        throw new Error('Snapshot not found');
      }

      // Stop current workspace
      await this.stopWorkspace(workspaceId);

      // Remove current container
      const workspace = await this.getWorkspace(workspaceId);
      if (workspace?.container_id) {
        const container = this.docker.getContainer(workspace.container_id);
        await container.remove({ force: true });
      }

      // Create new container from snapshot
      const container = await this.docker.createContainer({
        Image: snapshot.image_id,
        HostConfig: {
          PortBindings: {
            [`${workspace.port}/tcp`]: [{ HostPort: `${workspace.port}` }]
          },
          Memory: workspace.memory_gb * 1024 * 1024 * 1024,
          CpuPeriod: 100000,
          CpuQuota: workspace.cpu_cores * 100000,
          Binds: [`workspace-${workspaceId}:/workspace`]
        }
      });

      // Update workspace record
      await this.db('workspaces')
        .where({ id: workspaceId })
        .update({ 
          container_id: container.Id,
          status: 'stopped',
          updated_at: new Date()
        });

      logger.info(`Restored snapshot ${snapshotId} for workspace ${workspaceId}`);
    } catch (error) {
      logger.error(`Failed to restore snapshot ${snapshotId}:`, error);
      throw error;
    }
  }

  private async waitForContainerReady(container: any, timeout = 30000): Promise<void> {
    const start = Date.now();
    
    while (Date.now() - start < timeout) {
      try {
        const containerInfo = await container.inspect();
        if (containerInfo.State.Running) {
          return;
        }
      } catch (error) {
        // Container not ready yet
      }
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    
    throw new Error('Container failed to start within timeout');
  }

  private calculateCpuPercent(stats: any): number {
    const cpuDelta = stats.cpu_stats.cpu_usage.total_usage - stats.precpu_stats.cpu_usage.total_usage;
    const systemDelta = stats.cpu_stats.system_cpu_usage - stats.precpu_stats.system_cpu_usage;
    const numberCpus = stats.cpu_stats.online_cpus || 1;
    
    return (cpuDelta / systemDelta) * numberCpus * 100.0;
  }

  private getFileExtension(language: string): string {
    const extensions: Record<string, string> = {
      javascript: 'js',
      nodejs: 'js',
      typescript: 'ts',
      python: 'py',
      go: 'go',
      rust: 'rs',
      java: 'java',
      php: 'php',
      ruby: 'rb',
      bash: 'sh'
    };
    return extensions[language.toLowerCase()] || 'txt';
  }

  private getExecutionCommand(language: string, filename: string): string[] {
    const commands: Record<string, string[]> = {
      javascript: ['node', filename],
      nodejs: ['node', filename],
      typescript: ['npx', 'ts-node', filename],
      python: ['python3', filename],
      go: ['go', 'run', filename],
      rust: ['rustc', filename],
      java: ['javac', filename],
      php: ['php', filename],
      ruby: ['ruby', filename],
      bash: ['bash', filename]
    };
    
    return commands[language.toLowerCase()] || ['cat', filename];
  }

  private async cleanupStorage(workspaceId: string): Promise<void> {
    // Clean up workspace-specific storage
    logger.info(`Cleaned up storage for workspace ${workspaceId}`);
  }
}

export const workspaceService = new WorkspaceService();
export default workspaceService;