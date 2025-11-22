import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { 
  PlusIcon, 
  PlayIcon, 
  StopIcon, 
  TrashIcon,
  ComputerDesktopIcon,
  CpuChipIcon,
  CloudIcon,
  EllipsisHorizontalIcon,
} from '@heroicons/react/24/outline';
import { workspaceAPI } from '../../services/api/workspace';
import { Workspace } from '../../types';
import LoadingSpinner from '../../components/UI/LoadingSpinner';
import { Button } from '../../components/UI/Button';
import { Link } from 'react-router-dom';
import { Menu, Transition } from '@headlessui/react';
import { Fragment } from 'react';
import toast from 'react-hot-toast';

const Workspaces = () => {
  const [showCreateModal, setShowCreateModal] = useState(false);
  const queryClient = useQueryClient();

  // Fetch workspaces
  const { data: workspacesData, isLoading, error } = useQuery({
    queryKey: ['workspaces'],
    queryFn: () => workspaceAPI.getWorkspaces(),
  });

  // Mutations for workspace actions
  const startWorkspace = useMutation({
    mutationFn: (id: string) => workspaceAPI.startWorkspace(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workspaces'] });
      toast.success('Workspace started successfully');
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to start workspace');
    },
  });

  const stopWorkspace = useMutation({
    mutationFn: (id: string) => workspaceAPI.stopWorkspace(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workspaces'] });
      toast.success('Workspace stopped successfully');
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to stop workspace');
    },
  });

  const deleteWorkspace = useMutation({
    mutationFn: (id: string) => workspaceAPI.deleteWorkspace(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workspaces'] });
      toast.success('Workspace deleted successfully');
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to delete workspace');
    },
  });

  const handleStart = (workspace: Workspace) => {
    startWorkspace.mutate(workspace.id);
  };

  const handleStop = (workspace: Workspace) => {
    stopWorkspace.mutate(workspace.id);
  };

  const handleDelete = (workspace: Workspace) => {
    if (window.confirm(`Are you sure you want to delete "${workspace.name}"? This action cannot be undone.`)) {
      deleteWorkspace.mutate(workspace.id);
    }
  };

  const getStatusColor = (status: Workspace['status']) => {
    switch (status) {
      case 'running':
        return 'bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-400';
      case 'starting':
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/20 dark:text-yellow-400';
      case 'stopping':
        return 'bg-orange-100 text-orange-800 dark:bg-orange-900/20 dark:text-orange-400';
      case 'stopped':
        return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300';
      case 'error':
        return 'bg-red-100 text-red-800 dark:bg-red-900/20 dark:text-red-400';
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300';
    }
  };

  const getStatusIcon = (status: Workspace['status']) => {
    switch (status) {
      case 'running':
        return '🟢';
      case 'starting':
        return '🟡';
      case 'stopping':
        return '🟠';
      case 'stopped':
        return '⚫';
      case 'error':
        return '🔴';
      default:
        return '⚫';
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <ComputerDesktopIcon className="mx-auto h-12 w-12 text-gray-400" />
        <h3 className="mt-2 text-sm font-medium text-gray-900 dark:text-white">
          Failed to load workspaces
        </h3>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          {error.message}
        </p>
        <div className="mt-6">
          <Button onClick={() => queryClient.invalidateQueries({ queryKey: ['workspaces'] })}>
            Try again
          </Button>
        </div>
      </div>
    );
  }

  const workspaces = workspacesData?.data.workspaces || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            Workspaces
          </h1>
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
            Manage your cloud development environments
          </p>
        </div>
        <Button onClick={() => setShowCreateModal(true)} leftIcon={<PlusIcon className="h-4 w-4" />}>
          Create Workspace
        </Button>
      </div>

      {/* Workspaces Grid */}
      {workspaces.length === 0 ? (
        <div className="text-center py-12">
          <ComputerDesktopIcon className="mx-auto h-12 w-12 text-gray-400" />
          <h3 className="mt-2 text-sm font-medium text-gray-900 dark:text-white">
            No workspaces
          </h3>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Get started by creating your first cloud development environment.
          </p>
          <div className="mt-6">
            <Button onClick={() => setShowCreateModal(true)} leftIcon={<PlusIcon className="h-4 w-4" />}>
              Create Workspace
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {workspaces.map((workspace) => (
            <div
              key={workspace.id}
              className="bg-white dark:bg-gray-800 overflow-hidden shadow-sm rounded-lg border border-gray-200 dark:border-gray-700 hover:border-blue-300 dark:hover:border-blue-600 transition-colors"
            >
              <div className="p-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center">
                    <ComputerDesktopIcon className="h-8 w-8 text-gray-400" />
                    <div className="ml-3">
                      <h3 className="text-lg font-medium text-gray-900 dark:text-white">
                        {workspace.name}
                      </h3>
                      <p className="text-sm text-gray-500 dark:text-gray-400">
                        {workspace.region}
                      </p>
                    </div>
                  </div>
                  
                  {/* Actions Menu */}
                  <Menu as="div" className="relative">
                    <Menu.Button className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
                      <EllipsisHorizontalIcon className="h-5 w-5" />
                    </Menu.Button>
                    <Transition
                      as={Fragment}
                      enter="transition ease-out duration-100"
                      enterFrom="transform opacity-0 scale-95"
                      enterTo="transform opacity-100 scale-100"
                      leave="transition ease-in duration-75"
                      leaveFrom="transform opacity-100 scale-100"
                      leaveTo="transform opacity-0 scale-95"
                    >
                      <Menu.Items className="absolute right-0 z-10 mt-2 w-48 origin-top-right rounded-md bg-white dark:bg-gray-800 py-1 shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none">
                        <Menu.Item>
                          {({ active }) => (
                            <Link
                              to={`/workspaces/${workspace.id}`}
                              className={`${
                                active ? 'bg-gray-100 dark:bg-gray-700' : ''
                              } block px-4 py-2 text-sm text-gray-700 dark:text-gray-300`}
                            >
                              View Details
                            </Link>
                          )}
                        </Menu.Item>
                        <Menu.Item>
                          {({ active }) => (
                            <button
                              onClick={() => handleDelete(workspace)}
                              className={`${
                                active ? 'bg-gray-100 dark:bg-gray-700' : ''
                              } block w-full text-left px-4 py-2 text-sm text-red-700 dark:text-red-400`}
                            >
                              Delete
                            </button>
                          )}
                        </Menu.Item>
                      </Menu.Items>
                    </Transition>
                  </Menu>
                </div>

                {/* Status */}
                <div className="mt-4">
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(
                      workspace.status
                    )}`}
                  >
                    <span className="mr-1">{getStatusIcon(workspace.status)}</span>
                    {workspace.status.charAt(0).toUpperCase() + workspace.status.slice(1)}
                  </span>
                </div>

                {/* Resources */}
                <div className="mt-4 grid grid-cols-3 gap-4">
                  <div className="text-center">
                    <CpuChipIcon className="mx-auto h-5 w-5 text-gray-400" />
                    <p className="mt-1 text-sm font-medium text-gray-900 dark:text-white">
                      {workspace.cpuCores}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">CPU</p>
                  </div>
                  <div className="text-center">
                    <CloudIcon className="mx-auto h-5 w-5 text-gray-400" />
                    <p className="mt-1 text-sm font-medium text-gray-900 dark:text-white">
                      {workspace.memoryGb}GB
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">RAM</p>
                  </div>
                  <div className="text-center">
                    <ComputerDesktopIcon className="mx-auto h-5 w-5 text-gray-400" />
                    <p className="mt-1 text-sm font-medium text-gray-900 dark:text-white">
                      {workspace.storageGb}GB
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">Storage</p>
                  </div>
                </div>

                {/* Actions */}
                <div className="mt-6 flex space-x-3">
                  {workspace.status === 'running' ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleStop(workspace)}
                      loading={stopWorkspace.isPending}
                      leftIcon={<StopIcon className="h-4 w-4" />}
                    >
                      Stop
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleStart(workspace)}
                      loading={startWorkspace.isPending}
                      leftIcon={<PlayIcon className="h-4 w-4" />}
                    >
                      Start
                    </Button>
                  )}
                  <Link to={`/workspaces/${workspace.id}`} className="flex-1">
                    <Button variant="secondary" size="sm" className="w-full">
                      Manage
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Workspace Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-96 shadow-lg rounded-md bg-white dark:bg-gray-800">
            <div className="mt-3">
              <h3 className="text-lg font-medium text-gray-900 dark:text-white text-center">
                Create New Workspace
              </h3>
              <div className="mt-2 px-7 py-3">
                <p className="text-sm text-gray-500 dark:text-gray-400 text-center">
                  Workspace creation feature is coming soon. For now, you can use the default workspace.
                </p>
              </div>
              <div className="items-center px-4 py-3">
                <Button
                  onClick={() => setShowCreateModal(false)}
                  className="w-full"
                >
                  Got it
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Workspaces;