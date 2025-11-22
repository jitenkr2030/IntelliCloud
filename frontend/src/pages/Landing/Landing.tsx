import { Link } from 'react-router-dom';
import { Button } from '../../components/UI/Button';
import { 
  ComputerDesktopIcon,
  SparklesIcon,
  BoltIcon,
  RocketLaunchIcon,
  ShieldCheckIcon,
  GlobeAltIcon,
  CpuChipIcon,
  UserGroupIcon,
} from '@heroicons/react/24/outline';

const Landing = () => {
  const features = [
    {
      name: 'Cloud Workspaces',
      description: 'Powerful cloud development environments with persistent storage and instant access',
      icon: ComputerDesktopIcon,
    },
    {
      name: 'AI Integration',
      description: 'Chat with multiple AI models including GPT-4, Claude, and Gemini',
      icon: SparklesIcon,
    },
    {
      name: 'Smart Automations',
      description: 'Create intelligent workflows with natural language and drag-and-drop builder',
      icon: BoltIcon,
    },
    {
      name: 'Easy Deployment',
      description: 'Deploy your applications with automatic HTTPS and custom domains',
      icon: RocketLaunchIcon,
    },
    {
      name: 'Enterprise Security',
      description: 'SOC 2 compliant with end-to-end encryption and advanced access controls',
      icon: ShieldCheckIcon,
    },
    {
      name: 'Global Infrastructure',
      description: 'Deploy across multiple regions worldwide for optimal performance',
      icon: GlobeAltIcon,
    },
    {
      name: 'AI Agents',
      description: 'Custom AI agents for research, coding, data analysis, and automation',
      icon: CpuChipIcon,
    },
    {
      name: 'Team Collaboration',
      description: 'Work together with shared workspaces, permissions, and billing',
      icon: UserGroupIcon,
    },
  ];

  const pricingPlans = [
    {
      name: 'Free',
      price: 0,
      description: 'Perfect for getting started',
      features: [
        '1 workspace',
        '2 CPU cores',
        '4GB RAM',
        '10GB storage',
        '1,000 AI credits/month',
        'Community support',
      ],
    },
    {
      name: 'Pro',
      price: 29,
      description: 'For professionals and small teams',
      features: [
        '5 workspaces',
        '8 CPU cores',
        '16GB RAM',
        '100GB storage',
        '10,000 AI credits/month',
        'Advanced automations',
        'Team collaboration',
        'Priority support',
        'Custom domains',
        'SSL certificates',
      ],
      popular: true,
    },
    {
      name: 'Enterprise',
      price: 99,
      description: 'For large teams and organizations',
      features: [
        'Unlimited workspaces',
        '32 CPU cores',
        '64GB RAM',
        '1TB storage',
        'Unlimited AI credits',
        'Advanced analytics',
        'SSO integration',
        'Dedicated support',
        'Custom integrations',
        'SLA guarantee',
        'Audit logs',
      ],
    },
  ];

  return (
    <div className="bg-white dark:bg-gray-900">
      {/* Header */}
      <header className="bg-white dark:bg-gray-900 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-6">
            <div className="flex items-center">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-purple-600">
                <CpuChipIcon className="h-5 w-5 text-white" />
              </div>
              <span className="ml-3 text-xl font-bold text-gray-900 dark:text-white">
                IntelliCloud
              </span>
            </div>
            <div className="flex items-center space-x-4">
              <Link to="/login">
                <Button variant="outline">Sign in</Button>
              </Link>
              <Link to="/register">
                <Button>Get started</Button>
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <div className="relative overflow-hidden bg-gradient-to-br from-blue-600 to-purple-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24">
          <div className="text-center">
            <h1 className="text-4xl font-bold tracking-tight text-white sm:text-6xl">
              The Intelligent
              <span className="block text-blue-200">Cloud Computer</span>
            </h1>
            <p className="mt-6 text-xl leading-8 text-blue-100 max-w-3xl mx-auto">
              Build, deploy, and scale applications with AI-powered cloud workspaces. 
              From development to deployment, everything you need in one intelligent platform.
            </p>
            <div className="mt-10 flex items-center justify-center gap-x-6">
              <Link to="/register">
                <Button size="lg" className="bg-white text-blue-600 hover:bg-gray-100">
                  Start free trial
                </Button>
              </Link>
              <Button size="lg" variant="outline" className="text-white border-white hover:bg-white/10">
                Watch demo
              </Button>
            </div>
          </div>
        </div>
        
        {/* Background decoration */}
        <div className="absolute inset-x-0 top-[calc(100%-13rem)] -z-10 transform-gpu overflow-hidden blur-3xl sm:top-[calc(100%-30rem)]">
          <div className="relative left-[calc(50%+3rem)] aspect-[1155/678] w-[36.125rem] -translate-x-1/2 bg-gradient-to-tr from-blue-200 to-purple-200 opacity-20 sm:left-[calc(50%+36rem)] sm:w-[72.1875rem]" />
        </div>
      </div>

      {/* Features Section */}
      <div className="py-24 bg-gray-50 dark:bg-gray-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="text-3xl font-bold tracking-tight text-gray-900 dark:text-white sm:text-4xl">
              Everything you need to build and deploy
            </h2>
            <p className="mt-4 text-lg text-gray-600 dark:text-gray-400">
              Powerful features designed for modern development workflows
            </p>
          </div>
          
          <div className="mt-20 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((feature) => (
              <div key={feature.name} className="bg-white dark:bg-gray-700 rounded-lg p-6 shadow-sm">
                <div className="flex items-center justify-center w-12 h-12 rounded-lg bg-blue-100 dark:bg-blue-900/20 mb-4">
                  <feature.icon className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                </div>
                <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
                  {feature.name}
                </h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Pricing Section */}
      <div className="py-24 bg-white dark:bg-gray-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="text-3xl font-bold tracking-tight text-gray-900 dark:text-white sm:text-4xl">
              Simple, transparent pricing
            </h2>
            <p className="mt-4 text-lg text-gray-600 dark:text-gray-400">
              Choose the plan that works best for you
            </p>
          </div>
          
          <div className="mt-16 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {pricingPlans.map((plan) => (
              <div
                key={plan.name}
                className={`rounded-lg border ${
                  plan.popular 
                    ? 'border-blue-500 shadow-lg' 
                    : 'border-gray-200 dark:border-gray-700'
                } bg-white dark:bg-gray-800 p-8`}
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-medium text-gray-900 dark:text-white">
                    {plan.name}
                  </h3>
                  {plan.popular && (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 dark:bg-blue-900/20 text-blue-800 dark:text-blue-400">
                      Most popular
                    </span>
                  )}
                </div>
                <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
                  {plan.description}
                </p>
                <div className="mt-4">
                  <span className="text-4xl font-bold text-gray-900 dark:text-white">
                    ${plan.price}
                  </span>
                  <span className="text-base text-gray-600 dark:text-gray-400">
                    /month
                  </span>
                </div>
                <ul className="mt-6 space-y-4">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex">
                      <svg
                        className="h-5 w-5 text-green-500"
                        fill="currentColor"
                        viewBox="0 0 20 20"
                      >
                        <path
                          fillRule="evenodd"
                          d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                          clipRule="evenodd"
                        />
                      </svg>
                      <span className="ml-3 text-sm text-gray-600 dark:text-gray-400">
                        {feature}
                      </span>
                    </li>
                  ))}
                </ul>
                <Link to="/register" className="mt-8 block">
                  <Button
                    variant={plan.popular ? 'primary' : 'outline'}
                    className="w-full"
                  >
                    {plan.name === 'Free' ? 'Get started' : 'Subscribe'}
                  </Button>
                </Link>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="bg-gray-900 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-purple-600">
                <CpuChipIcon className="h-5 w-5 text-white" />
              </div>
              <span className="ml-3 text-xl font-bold">
                IntelliCloud
              </span>
            </div>
            <div className="text-sm text-gray-400">
              © 2025 IntelliCloud. All rights reserved.
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Landing;