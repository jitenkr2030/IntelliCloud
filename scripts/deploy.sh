#!/bin/bash

# IntelliCloud Deployment Script
# This script automates the deployment process

set -e

echo "🌥️  IntelliCloud Deployment Script"
echo "=================================="

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check if Docker is installed
if ! command -v docker &> /dev/null; then
    echo -e "${RED}❌ Docker is not installed. Please install Docker first.${NC}"
    exit 1
fi

# Check if Docker Compose is installed
if ! command -v docker-compose &> /dev/null; then
    echo -e "${RED}❌ Docker Compose is not installed. Please install Docker Compose first.${NC}"
    exit 1
fi

# Function to check if port is available
check_port() {
    local port=$1
    if lsof -Pi :$port -sTCP:LISTEN -t >/dev/null 2>&1; then
        echo -e "${YELLOW}⚠️  Port $port is already in use${NC}"
        return 1
    fi
    return 0
}

# Check required ports
echo "🔍 Checking port availability..."
required_ports=(3000 8000 5432 6379 9000)
for port in "${required_ports[@]}"; do
    if ! check_port $port; then
        echo -e "${RED}Please stop the service using port $port or modify the docker-compose.yml file${NC}"
        exit 1
    fi
done

echo -e "${GREEN}✅ All ports are available${NC}"

# Check environment file
if [ ! -f "backend/.env" ]; then
    echo -e "${YELLOW}📝 Creating backend .env file from template...${NC}"
    cp backend/.env.example backend/.env
    echo -e "${YELLOW}⚠️  Please edit backend/.env with your configuration${NC}"
fi

if [ ! -f "frontend/.env" ]; then
    echo -e "${YELLOW}📝 Creating frontend .env file...${NC}"
    echo "VITE_API_URL=http://localhost:8000/api" > frontend/.env
fi

# Build and start services
echo "🚀 Building and starting services..."

# Pull latest images
docker-compose pull

# Build custom images
docker-compose build --no-cache

# Start services
docker-compose up -d

# Wait for services to be ready
echo "⏳ Waiting for services to start..."
sleep 10

# Check service health
echo "🏥 Checking service health..."

# Check PostgreSQL
if docker-compose exec -T postgres pg_isready -U postgres > /dev/null 2>&1; then
    echo -e "${GREEN}✅ PostgreSQL is healthy${NC}"
else
    echo -e "${RED}❌ PostgreSQL is not healthy${NC}"
    exit 1
fi

# Check Redis
if docker-compose exec -T redis redis-cli ping | grep -q PONG; then
    echo -e "${GREEN}✅ Redis is healthy${NC}"
else
    echo -e "${RED}❌ Redis is not healthy${NC}"
    exit 1
fi

# Check Backend API
if curl -f http://localhost:8000/health > /dev/null 2>&1; then
    echo -e "${GREEN}✅ Backend API is healthy${NC}"
else
    echo -e "${RED}❌ Backend API is not healthy${NC}"
    exit 1
fi

# Check Frontend
if curl -f http://localhost:3000 > /dev/null 2>&1; then
    echo -e "${GREEN}✅ Frontend is healthy${NC}"
else
    echo -e "${RED}❌ Frontend is not healthy${NC}"
    exit 1
fi

echo ""
echo -e "${GREEN}🎉 IntelliCloud deployment completed successfully!${NC}"
echo ""
echo "📊 Service URLs:"
echo "   Frontend: http://localhost:3000"
echo "   Backend API: http://localhost:8000"
echo "   API Health: http://localhost:8000/health"
echo "   MinIO Console: http://localhost:9001 (admin/minioadmin)"
echo ""
echo "🔧 Management Commands:"
echo "   View logs: docker-compose logs -f"
echo "   Stop services: docker-compose down"
echo "   Restart services: docker-compose restart"
echo "   Database shell: docker-compose exec postgres psql -U postgres -d intellicloud"
echo ""
echo -e "${YELLOW}⚠️  Important: Edit backend/.env with your API keys and configuration${NC}"
echo ""
echo "Happy coding! 🚀"