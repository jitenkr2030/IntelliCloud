import { api } from './client';
import { Workspace, WorkspaceStats } from '../../types';

export const workspaceAPI = {
  // Get all workspaces
  getWorkspaces: () => 
    api.get<{ workspaces: Workspace[] }>('/workspaces'),

  // Get specific workspace
  getWorkspace: (id: string) => 
    api.get<{ workspace: Workspace }>(`/workspaces/${id}`),

  // Create workspace
  createWorkspace: (data: {
    name?: string;
    description?: string;
    cpuCores?: number;
    memoryGb?: number;
    storageGb?: number;
    region?: string;
  }) => 
    api.post<{ workspace: Workspace }>('/workspaces', data),

  // Update workspace
  updateWorkspace: (id: string, data: any) => 
    api.put(`/workspaces/${id}`, data),

  // Delete workspace
  deleteWorkspace: (id: string) => 
    api.delete(`/workspaces/${id}`),

  // Start workspace
  startWorkspace: (id: string) => 
    api.post(`/workspaces/${id}/start`),

  // Stop workspace
  stopWorkspace: (id: string) => 
    api.post(`/workspaces/${id}/stop`),

  // Restart workspace
  restartWorkspace: (id: string) => 
    api.post(`/workspaces/${id}/restart`),

  // Get workspace statistics
  getWorkspaceStats: (id: string) => 
    api.get<{ stats: WorkspaceStats }>(`/workspaces/${id}/stats`),

  // Execute code
  executeCode: (id: string, data: { code: string; language: string }) => 
    api.post<{ result: any }>(`/workspaces/${id}/execute`, data),

  // Create snapshot
  createSnapshot: (id: string, data: { name: string }) => 
    api.post<{ snapshotId: string }>(`/workspaces/${id}/snapshots`, data),

  // Get snapshots
  getSnapshots: (id: string) => 
    api.get<{ snapshots: any[] }>(`/workspaces/${id}/snapshots`),

  // Restore snapshot
  restoreSnapshot: (id: string, snapshotId: string) => 
    api.post(`/workspaces/${id}/restore/${snapshotId}`),
};