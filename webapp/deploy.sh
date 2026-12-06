#!/bin/bash

# CS2 Radar Deployment Script
# Usage: ./deploy.sh [username@]host [destination_path]

SERVER="${1:-root@104.197.232.195}"
DEST_PATH="${2:-/var/www/html}"
DIST_DIR="./dist"

echo "=== CS2 Radar Deployment ==="
echo "Building production bundle..."
npm run build:production

if [ $? -ne 0 ]; then
  echo "❌ Build failed!"
  exit 1
fi

echo ""
echo "Deploying to $SERVER:$DEST_PATH"
echo "Press Ctrl+C to cancel, or wait 3 seconds..."
sleep 3

# Upload dist files
scp -r "$DIST_DIR"/* "$SERVER:$DEST_PATH/"

if [ $? -eq 0 ]; then
  echo "✅ Deployment successful!"
  echo "🌐 Visit: http://104.197.232.195/"
else
  echo "❌ Deployment failed!"
  exit 1
fi
