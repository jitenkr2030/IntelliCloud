import { useQuery } from '@tanstack/react-query';
import { 
  ComputerDesktopIcon,
  CpuChipIcon,
  CloudIcon,
  SparklesIcon,
  RocketLaunchIcon,
  UserGroupIcon,
  ChartBarIcon,
  BoltIcon,
} from '@heroicons/react/24/outline';
import { useAuth } from '../../contexts/AuthContext';
import { workspaceAPI } from '../../services/api/workspace';
import LoadingSpinner from '../../components/UI/LoadingSpinner';
import { Link } from 'react-router-dom';

const Dashboard = () => {
  const { user } = useAuth();
  
  // Fetch user's workspaces
  const { data: workspacesData, isLoading: workspacesLoading } = useQuery({
    queryKey: ['workspaces'],
    queryFn: () => workspaceAPI.getWorkspaces(),
  });

  const workspaces = workspacesData?.data.workspaces || [];
  const runningWorkspaces = workspaces.filter(w => w.status === 'running').length;
  const totalWorkspaces = workspaces.length;

  // Calculate usage stats
  const totalCPU = workspaces.reduce((sum, w) => sum + w.cpuCores, 0);
  const totalMemory = workspaces.reduce((sum, w) => sum + w.memoryGb, 0);
  const totalStorage = workspaces.reduce((sum, w) => sum + w.storageGb, 0);

  const stats = [
    {
      name: 'Active Workspaces',
      value: `${runningWorkspaces}/${totalWorkspaces}`,
      change: '+12%',
      changeType: 'increase' as const,
      icon: ComputerDesktopIcon,
    },
    {
      name: 'Total CPU Cores',
      value: totalCPU,
      change: '+2',
      changeType: 'increase' as const,
      icon: CpuChipIcon,
    },
    {
      name: 'Memory Usage',
      value: `${totalMemory}GB`,
      change: '+5%',
      changeType: 'increase' as const,
      icon: CloudIcon,
    },
    {
      name: 'AI Credits Remaining',
      value: user?.creditsRemaining || 0,
      change: '-150',
      changeType: 'decrease' as const,
      icon: SparklesIcon,
    },
  ];

  const quickActions = [
    {
      name: 'Create Workspace',
      description: 'Launch a new cloud development environment',
      href: '/workspaces',
      icon: ComputerDesktopIcon,
      color: 'bg-blue-500',
    },
    {
      name: 'Start AI Chat',
      description: 'Chat with intelligent AI assistants',
      href: '/ai/chat',
      icon: SparklesIcon,
      color: 'bg-purple-500',
    },
    {
      name: 'Run Automation',
      description: 'Execute automated workflows',
      href: '/automations',
      icon: BoltIcon,
      color: 'bg-green-500',
    },
    {
      name: 'Deploy Project',
      description: 'Deploy your applications to the cloud',
      href: '/projects',
      icon: RocketLaunchIcon,
      color: 'bg-orange-500',
    },
  ];

  if (workspacesLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Welcome Section */}
      <div className="bg-white dark:bg-gray-800 shadow-sm rounded-lg p-6 border border-gray-200 dark:border-gray-700">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
              Welcome back, {user?.username}!
            </h1>
            <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
              Here's what's happening with your cloud environments today.
            </p>
          </div>
          <div className="flex items-center space-x-3">
            <div className="px-3 py-1 bg-blue-100 dark:bg-blue-900/20 text-blue-800 dark:text-blue-400 rounded-full text-sm font-medium capitalize">
              {user?.planType || 'Free'} Plan
            </div>
            <div className="px-3 py-1 bg-green-100 dark:bg-green-900/20 text-green-800 dark:text-green-400 rounded-full text-sm font-medium">
              {user?.creditsRemaining || 0} Credits
            </div>
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <div
            key={stat.name}
            className="bg-white dark:bg-gray-800 overflow-hidden shadow-sm rounded-lg border border-gray-200 dark:border-gray-700"
          >
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <stat.icon className="h-6 w-6 text-gray-400" aria-hidden="true" />
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">
                      {stat.name}
                    </dt>
                    <dd className="flex items-baseline">
                      <div className="text-2xl font-semibold text-gray-900 dark:text-white">
                        {stat.value}
                      </div>
                      <div
                        className={`ml-2 flex items-baseline text-sm font-semibold ${
                          stat.changeType === 'increase'
                            ? 'text-green-600 dark:text-green-400'
                            : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {stat.change}
                      </div>
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Quick Actions */}
      <div className="bg-white dark:bg-gray-800 shadow-sm rounded-lg border border-gray-200 dark:border-gray-700">
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
          <h3 className="text-lg font-medium text-gray-900 dark:text-white">
            Quick Actions
          </h3>
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
            Get started with common tasks
          </p>
        </div>
        <div className="p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {quickActions.map((action) => (
              <Link
                key={action.name}
                to={action.href}
                className="relative group bg-white dark:bg-gray-700 p-6 focus-within:ring-2 focus-within:ring-inset focus-within:ring-blue-500 rounded-lg border border-gray-200 dark:border-gray-600 hover:border-blue-300 dark:hover:border-blue-600 transition-colors"
              >
                <div>
                  <span
                    className={`rounded-lg inline-flex p-3 ${action.color} text-white`}
                  >
                    <action.icon className="h-6 w-6" aria-hidden="true" />
                  </span>
                </div>
                <div className="mt-4">
                  <h3 className="text-lg font-medium text-gray-900 dark:text-white">
                    <span className="absolute inset-0" aria-hidden="true" />
                    {action.name}
                  </h3>
                  <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                    {action.description}
                  </p>
                </div>
                <span
                  className="pointer-events-none absolute top-6 right-6 text-gray-300 group-hover:text-gray-400"
                  aria-hidden="true"
                >
                  <svg className="h-6 w-6" fill="currentColor" viewBox="0 0 24 24">
                    <path d="m11.293 17.293 1.414 1.414L19.414 12l-6.707-6.707-1.414 1.414L15.586 11H6v2h9.586l-4.293 4.293z" />
                  </svg>
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        {/* Recent Workspaces */}
        <div className="bg-white dark:bg-gray-800 shadow-sm rounded-lg border border-gray-200 dark:border-gray-700">
          <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-medium text-gray-900 dark:text-white">
                Recent Workspaces
              </h3>
              <Link
                to="/workspaces"
                className="text-sm text-blue-600 dark:text-blue-400 hover:text-blue-500"
              >
                View all
              </Link>
            </div>
          </div>
          <div className="p-6">
            {workspaces.length === 0 ? (
              <div className="text-center py-8">
                <ComputerDesktopIcon className="mx-auto h-12 w-12 text-gray-400" />
                <h3 className="mt-2 text-sm font-medium text-gray-900 dark:text-white">
                  No workspaces
                </h3>
                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                  Get started by creating your first workspace.
                </p>
                <div className="mt-6">
                  <Link
                    to="/workspaces"
                    className="inline-flex items-center px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700"
                  >
                    Create Workspace
                  </Link>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {workspaces.slice(0, 3).map((workspace) => (
                  <div
                    key={workspace.id}
                    className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-700 rounded-lg"
                  >
                    <div className="flex items-center">
                      <div
                        className={`h-2 w-2 rounded-full mr-3 ${
                          workspace.status === 'running'
                            ? 'bg-green-400'
                            : 'bg-gray-400'
                        }`}
                      />
                      <div>
                        <p className="text-sm font-medium text-gray-900 dark:text-white">
                          {workspace.name}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          {workspace.cpuCores} CPU • {workspace.memoryGb}GB RAM
                        </p>
                      </div>
                    </div>
                    <Link
                      to={`/workspaces/${workspace.id}`}
                      className="text-sm text-blue-600 dark:text-blue-400 hover:text-blue-500"
                    >
                      Manage
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* System Status */}
        <div className="bg-white dark:bg-gray-800 shadow-sm rounded-lg border border-gray-200 dark:border-gray-700">
          <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
            <h3 className="text-lg font-medium text-gray-900 dark:text-white">
              System Status
            </h3>
          </div>
          <div className="p-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-600 dark:text-gray-400">
                  Cloud Infrastructure
                </span>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 dark:bg-green-900/20 text-green-800 dark:text-green-400">
                  Operational
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-600 dark:text-gray-400">
                  AI Services
                </span>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 dark:bg-green-900/20 text-green-800 dark:text-green-400">
                  Operational
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-600 dark:text-gray-400">
                  Database
                </span>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 dark:bg-green-900/20 text-green-800 dark:text-green-400">
                  Operational
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-600 dark:text-gray-400">
                  File Storage
                </span>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 dark:bg-green-900/20 text-green-800 dark:text-green-400">
                  Operational
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;