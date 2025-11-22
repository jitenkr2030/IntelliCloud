# 🌥️ IntelliCloud - The Intelligent Cloud Computer

IntelliCloud is a comprehensive AI-powered cloud development platform that combines the power of cloud computing, artificial intelligence, and automation to provide developers with an intelligent workspace environment.

## 🚀 Features

### Core Platform
- **Cloud Workspaces**: Persistent development environments with CPU/RAM allocation
- **Multi-OS Runtime Support**: Linux containers, Node.js, Python, Go runtimes
- **Fast File System**: Cloud drive with versioning and simple share links
- **Snapshots & Restore**: 1-click backup and restore capabilities

### AI Supercomputer Mode
- **IntelliAI Assistant**: Personal AI trained on your files and work history
- **IntelliMemory Engine**: Personal knowledge graph with semantic search
- **IntelliAgent System**: Custom AI agents for research, coding, and automation
- **Multiple AI Models**: Support for OpenAI, Anthropic, Google, and DeepSeek

### Developer Features
- **Code Execution**: Run Node.js, Python, Go, Rust, Java, and more
- **App Deployment**: Deploy web apps, APIs, bots, and databases
- **Git Integration**: Clone repos, push changes, and auto-sync with GitHub
- **API Development**: Built-in API testing and public publishing

### Automation (IntelliFlow)
- **Natural Language Automations**: Create workflows using plain English
- **Drag & Drop Builder**: Visual workflow designer with triggers and actions
- **Event Triggers**: Time, file, email, API webhook, and database triggers
- **AI Decision Blocks**: Smart decision making in workflows

### Enterprise Features
- **Team Workspaces**: Shared files, compute, and automations
- **Organization Admin Panel**: User roles, resource allocation, billing control
- **Security & Privacy**: Private containers, encryption, 2FA
- **SSO/OAuth**: Google, Microsoft, GitHub integration

### Web Hosting & Services
- **Host Anything**: Static sites, full-stack apps, databases, APIs
- **Automatic HTTPS**: Free SSL with auto-renewal
- **Domain Management**: Custom domains and DNS editor
- **Logs & Metrics**: CPU/RAM charts, request logs, error tracking

## 🏗️ Architecture

### Backend (Node.js + TypeScript)
- **Express.js** REST API server
- **PostgreSQL** database with Knex.js ORM
- **Redis** for caching and session management
- **Socket.IO** for real-time features
- **Docker** containerization for workspaces
- **Bull** queue system for background jobs

### Frontend (React + TypeScript)
- **React 18** with hooks and context
- **React Router** for client-side routing
- **React Query** for data fetching and caching
- **Tailwind CSS** for styling
- **Headless UI** for accessible components
- **Framer Motion** for animations

### AI Integration
- **OpenAI GPT-4/3.5** for chat and code generation
- **Anthropic Claude** for reasoning and analysis
- **Google Gemini** for multimodal AI
- **DeepSeek** for specialized coding tasks
- **Vector Embeddings** for semantic search

## 🛠️ Installation

### Prerequisites
- Node.js 18+ 
- PostgreSQL 14+
- Redis 6+
- Docker Engine 20+
- npm or yarn

### Backend Setup

1. **Clone the repository**
```bash
git clone https://github.com/your-org/intellicloud.git
cd intellicloud/backend
```

2. **Install dependencies**
```bash
npm install
```

3. **Environment configuration**
```bash
cp .env.example .env
# Edit .env with your configuration
```

4. **Database setup**
```bash
# Create PostgreSQL database
createdb intellicloud

# Run migrations
npm run migrate
```

5. **Start the server**
```bash
npm run dev
```

### Frontend Setup

1. **Navigate to frontend directory**
```bash
cd ../frontend
```

2. **Install dependencies**
```bash
npm install
```

3. **Start development server**
```bash
npm run dev
```

### Docker Setup

1. **Build and start all services**
```bash
docker-compose up -d
```

2. **View logs**
```bash
docker-compose logs -f
```

## 🔧 Configuration

### Environment Variables

#### Backend (.env)
```env
# Server
NODE_ENV=development
PORT=8000
FRONTEND_URL=http://localhost:3000

# Database
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=password
DB_NAME=intellicloud

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379

# JWT
JWT_SECRET=your-super-secure-jwt-secret

# AI APIs
OPENAI_API_KEY=your-openai-key
ANTHROPIC_API_KEY=your-anthropic-key
GOOGLE_API_KEY=your-google-key
DEEPSEEK_API_KEY=your-deepseek-key

# Stripe
STRIPE_PUBLISHABLE_KEY=pk_test_...
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
```

#### Frontend (.env)
```env
VITE_API_URL=http://localhost:8000/api
```

## 🚀 Deployment

### Production Build

1. **Build backend**
```bash
cd backend
npm run build
```

2. **Build frontend**
```bash
cd frontend
npm run build
```

### Docker Production
```bash
docker-compose -f docker-compose.prod.yml up -d
```

### Cloud Deployment Options
- **AWS**: ECS/EKS with RDS and ElastiCache
- **Google Cloud**: GKE with Cloud SQL and Memorystore  
- **Azure**: AKS with Azure Database and Cache
- **DigitalOcean**: App Platform with managed databases

## 📊 API Documentation

### Authentication Endpoints
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `POST /api/auth/logout` - User logout
- `GET /api/auth/me` - Get current user
- `PUT /api/auth/change-password` - Change password

### Workspace Endpoints  
- `GET /api/workspaces` - List workspaces
- `POST /api/workspaces` - Create workspace
- `GET /api/workspaces/:id` - Get workspace details
- `POST /api/workspaces/:id/start` - Start workspace
- `POST /api/workspaces/:id/stop` - Stop workspace
- `POST /api/workspaces/:id/execute` - Execute code

### AI Endpoints
- `GET /api/ai/models` - Available AI models
- `POST /api/ai/chat` - Start chat conversation
- `POST /api/ai/chat/:id` - Continue conversation
- `GET /api/ai/conversations` - List conversations
- `POST /api/ai/code/generate` - Generate code
- `POST /api/ai/data/analyze` - Analyze data

### Automation Endpoints
- `GET /api/automations` - List automations
- `POST /api/automations` - Create automation
- `POST /api/automations/:id/execute` - Execute automation
- `PUT /api/automations/:id` - Update automation

## 🧪 Testing

### Backend Tests
```bash
cd backend
npm test
npm run test:coverage
```

### Frontend Tests
```bash
cd frontend
npm test
npm run test:coverage
```

### E2E Tests
```bash
npm run test:e2e
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- OpenAI for GPT models
- Anthropic for Claude
- Google for Gemini
- DeepSeek for specialized AI
- The open source community

## 📞 Support

- 📧 Email: support@intellicloud.app
- 💬 Discord: https://discord.gg/intellicloud
- 📖 Documentation: https://docs.intellicloud.app
- 🐛 Issues: GitHub Issues

---

**Built with ❤️ by the IntelliCloud Team**