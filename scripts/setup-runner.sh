#!/bin/bash
#
# GitHub Actions Self-Hosted Runner Setup Script for WSL2
# Run this script on your WSL2 instance
#
# Usage: ./setup-runner.sh <GITHUB_REPO_URL> <RUNNER_TOKEN>
# Example: ./setup-runner.sh https://github.com/username/pustaka ABCDEF123456
#

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}"
echo "========================================"
echo "  GitHub Actions Runner Setup for WSL2"
echo "========================================"
echo -e "${NC}"

# Check arguments
if [ -z "$1" ] || [ -z "$2" ]; then
    echo -e "${YELLOW}Usage: $0 <GITHUB_REPO_URL> <RUNNER_TOKEN>${NC}"
    echo ""
    echo "To get the runner token:"
    echo "1. Go to your GitHub repository"
    echo "2. Settings → Actions → Runners → New self-hosted runner"
    echo "3. Copy the token from the configure step"
    echo ""
    exit 1
fi

REPO_URL=$1
RUNNER_TOKEN=$2
RUNNER_VERSION="2.311.0"
RUNNER_DIR="$HOME/actions-runner"

# Check if Docker is installed
if ! command -v docker &> /dev/null; then
    echo -e "${RED}Error: Docker is not installed${NC}"
    echo "Please install Docker first: https://docs.docker.com/engine/install/"
    exit 1
fi

# Check if Docker Compose is installed
if ! command -v docker compose &> /dev/null; then
    echo -e "${RED}Error: Docker Compose is not installed${NC}"
    echo "Please install Docker Compose first"
    exit 1
fi

# Create runner directory
echo -e "${BLUE}[1/6] Creating runner directory...${NC}"
mkdir -p "$RUNNER_DIR"
cd "$RUNNER_DIR"

# Download runner
echo -e "${BLUE}[2/6] Downloading GitHub Actions Runner v${RUNNER_VERSION}...${NC}"
if [ ! -f "actions-runner-linux-x64-${RUNNER_VERSION}.tar.gz" ]; then
    curl -o "actions-runner-linux-x64-${RUNNER_VERSION}.tar.gz" -L \
        "https://github.com/actions/runner/releases/download/v${RUNNER_VERSION}/actions-runner-linux-x64-${RUNNER_VERSION}.tar.gz"
fi

# Extract runner
echo -e "${BLUE}[3/6] Extracting runner...${NC}"
tar xzf "./actions-runner-linux-x64-${RUNNER_VERSION}.tar.gz"

# Install dependencies
echo -e "${BLUE}[4/6] Installing dependencies...${NC}"
sudo ./bin/installdependencies.sh

# Configure runner
echo -e "${BLUE}[5/6] Configuring runner...${NC}"
./config.sh --url "$REPO_URL" --token "$RUNNER_TOKEN" --name "wsl2-runner" --labels "self-hosted,wsl2,docker" --unattended

# Install as service
echo -e "${BLUE}[6/6] Installing runner as service...${NC}"
sudo ./svc.sh install
sudo ./svc.sh start

# Verify
echo ""
echo -e "${GREEN}========================================"
echo "  ✅ Runner installed successfully!"
echo "========================================${NC}"
echo ""
echo "Runner status:"
sudo ./svc.sh status
echo ""
echo -e "${YELLOW}Next steps:${NC}"
echo "1. Go to GitHub repo → Settings → Actions → Runners"
echo "2. You should see 'wsl2-runner' with status 'Idle'"
echo "3. Push changes to main branch to trigger deployment"
echo ""
echo -e "${BLUE}Useful commands:${NC}"
echo "  sudo ~/actions-runner/svc.sh status  - Check runner status"
echo "  sudo ~/actions-runner/svc.sh stop    - Stop runner"
echo "  sudo ~/actions-runner/svc.sh start   - Start runner"
echo "  tail -f ~/actions-runner/_diag/*.log - View runner logs"
echo ""
