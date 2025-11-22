import { useState } from 'react';
import { Link } from 'react-router-dom';
import { 
  PlusIcon, 
  MessageSquareIcon,
  SparklesIcon,
  CpuChipIcon,
  BrainIcon,
} from '@heroicons/react/24/outline';
import { useQuery } from '@tanstack/react-query';
import { aiAPI } from '../../services/api/ai';
import LoadingSpinner from '../../components/UI/LoadingSpinner';
import { Button } from '../../components/UI/Button';
import { AIModel } from '../../types';

const AI = () => {
  const [selectedCategory, setSelectedCategory] = useState('all');

  // Fetch available AI models
  const { data: modelsData, isLoading: modelsLoading } = useQuery({
    queryKey: ['ai-models'],
    queryFn: () => aiAPI.getModels(),
  });

  const models = modelsData?.data.models || [];

  // AI features and capabilities
  const features = [
    {
      name: 'AI Chat',
      description: 'Chat with multiple AI models including GPT-4, Claude, Gemini, and more',
      href: '/ai/chat',
      icon: MessageSquareIcon,
      color: 'bg-blue-500',
    },
    {
      name: 'Code Generation',
      description: 'Generate high-quality code in multiple programming languages',
      href: '/ai/code-generation',
      icon: CpuChipIcon,
      color: 'bg-green-500',
    },
    {
      name: 'Data Analysis',
      description: 'Analyze data, create insights, and generate reports',
      href: '/ai/data-analysis',
      icon: BrainIcon,
      color: 'bg-purple-500',
    },
    {
      name: 'Content Creation',
      description: 'Create articles, blogs, marketing content, and more',
      href: '/ai/content-creation',
      icon: SparklesIcon,
      color: 'bg-orange-500',
    },
  ];

  // Filter models by category
  const filteredModels = selectedCategory === 'all' 
    ? models 
    : models.filter(model => model.provider === selectedCategory);

  const categories = [
    { id: 'all', name: 'All Models' },
    { id: 'openai', name: 'OpenAI' },
    { id: 'anthropic', name: 'Anthropic' },
    { id: 'google', name: 'Google' },
    { id: 'deepseek', name: 'DeepSeek' },
  ];

  if (modelsLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="text-center">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
          AI & Machine Learning
        </h1>
        <p className="mt-2 text-lg text-gray-600 dark:text-gray-400">
          Leverage the power of AI to accelerate your development workflow
        </p>
      </div>

      {/* Features Grid */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {features.map((feature) => (
          <Link
            key={feature.name}
            to={feature.href}
            className="relative group bg-white dark:bg-gray-800 p-6 focus-within:ring-2 focus-within:ring-inset focus-within:ring-blue-500 rounded-lg border border-gray-200 dark:border-gray-700 hover:border-blue-300 dark:hover:border-blue-600 transition-colors"
          >
            <div>
              <span
                className={`rounded-lg inline-flex p-3 ${feature.color} text-white`}
              >
                <feature.icon className="h-6 w-6" aria-hidden="true" />
              </span>
            </div>
            <div className="mt-4">
              <h3 className="text-lg font-medium text-gray-900 dark:text-white">
                <span className="absolute inset-0" aria-hidden="true" />
                {feature.name}
              </h3>
              <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                {feature.description}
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

      {/* AI Models Section */}
      <div className="bg-white dark:bg-gray-800 shadow-sm rounded-lg border border-gray-200 dark:border-gray-700">
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
              Available AI Models
            </h2>
            <Link to="/ai/chat">
              <Button leftIcon={<PlusIcon className="h-4 w-4" />}>
                Start New Chat
              </Button>
            </Link>
          </div>
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
            Choose from our selection of state-of-the-art AI models
          </p>
        </div>

        {/* Category Filter */}
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
          <div className="flex space-x-2 overflow-x-auto">
            {categories.map((category) => (
              <button
                key={category.id}
                onClick={() => setSelectedCategory(category.id)}
                className={`px-4 py-2 text-sm font-medium rounded-md whitespace-nowrap ${
                  selectedCategory === category.id
                    ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400'
                    : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
                }`}
              >
                {category.name}
              </button>
            ))}
          </div>
        </div>

        {/* Models Grid */}
        <div className="p-6">
          {filteredModels.length === 0 ? (
            <div className="text-center py-8">
              <CpuChipIcon className="mx-auto h-12 w-12 text-gray-400" />
              <h3 className="mt-2 text-sm font-medium text-gray-900 dark:text-white">
                No models available
              </h3>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                No AI models found for the selected category.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredModels.map((model: AIModel) => (
                <div
                  key={model.id}
                  className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4 border border-gray-200 dark:border-gray-600"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center">
                      <div className="flex h-8 w-8 items-center justify-center rounded bg-blue-100 dark:bg-blue-900/20">
                        <BrainIcon className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                      </div>
                      <div className="ml-3">
                        <h3 className="text-sm font-medium text-gray-900 dark:text-white">
                          {model.name}
                        </h3>
                        <p className="text-xs text-gray-500 dark:text-gray-400 capitalize">
                          {model.provider}
                        </p>
                      </div>
                    </div>
                    <div className="text-xs text-gray-500 dark:text-gray-400">
                      {model.maxTokens.toLocaleString()}k tokens
                    </div>
                  </div>
                  
                  <div className="mt-3">
                    <div className="flex flex-wrap gap-1">
                      {model.capabilities.slice(0, 3).map((capability) => (
                        <span
                          key={capability}
                          className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 dark:bg-blue-900/20 text-blue-800 dark:text-blue-400"
                        >
                          {capability}
                        </span>
                      ))}
                      {model.capabilities.length > 3 && (
                        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-gray-100 dark:bg-gray-600 text-gray-800 dark:text-gray-300">
                          +{model.capabilities.length - 3} more
                        </span>
                      )}
                    </div>
                  </div>
                  
                  <div className="mt-3 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                    <span>${model.costPerToken.toFixed(6)}/token</span>
                    <Link to="/ai/chat">
                      <Button size="sm" variant="outline">
                        Use Model
                      </Button>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="bg-gradient-to-r from-blue-500 to-purple-600 rounded-lg p-6 text-white">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-medium">
              Ready to get started with AI?
            </h3>
            <p className="mt-1 text-blue-100">
              Start chatting with AI models or create your first automation.
            </p>
          </div>
          <div className="flex space-x-3">
            <Link to="/ai/chat">
              <Button variant="secondary" className="bg-white text-blue-600 hover:bg-gray-100">
                Start Chatting
              </Button>
            </Link>
            <Link to="/automations">
              <Button variant="outline" className="border-white text-white hover:bg-white/10">
                Create Automation
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AI;