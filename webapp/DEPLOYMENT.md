# CS2 Radar Deployment Guide

## Current Status
- **Build**: ✅ Completed (dist folder ready)
- **Server**: 104.197.232.195
- **Current Site**: Foresight landing page (Next.js)

## Deployment Options

### Option A: Replace Current Site (Not Recommended)
This would replace the existing Foresight landing page.

### Option B: Deploy to Subdomain or Path (Recommended)
Deploy to a subdomain like `radar.104.197.232.195` or path like `104.197.232.195/radar`

### Option C: Use Different Port
Deploy on a different port (e.g., port 3000, 8080)

## Manual Deployment Steps

1. **Connect to server via SSH:**
   ```bash
   ssh username@104.197.232.195
   ```

2. **Choose deployment location:**
   - For path-based: `/var/www/html/radar/`
   - For subdomain: `/var/www/radar/`
   - For separate service: `/opt/cs2-radar/`

3. **Upload files:**
   ```bash
   cd "C:/Users/Bohdan/Documents/my projects/1/project cs 2/radarhack demo study/webapp"
   scp -r dist/* username@104.197.232.195:/path/to/destination/
   ```

4. **Configure web server (if needed):**
   - For Nginx: Add location block or server block
   - For Apache: Add VirtualHost or Directory directive
   - For Node.js: Run production-server.js on different port

## Quick Deploy Commands

### Deploy to /radar path:
```bash
ssh username@104.197.232.195 "mkdir -p /var/www/html/radar"
scp -r dist/* username@104.197.232.195:/var/www/html/radar/
```

### Deploy as standalone service (port 3000):
```bash
# Copy files
scp -r dist/* username@104.197.232.195:/opt/cs2-radar/dist/
scp production-server.js username@104.197.232.195:/opt/cs2-radar/
scp package.json username@104.197.232.195:/opt/cs2-radar/

# SSH and start service
ssh username@104.197.232.195
cd /opt/cs2-radar
npm install --production
pm2 start production-server.js --name cs2-radar
```

## What You Need

1. **SSH Credentials**: Username and password/key for 104.197.232.195
2. **Deployment Path**: Where to put the files
3. **Web Server Config**: How to serve the files (Nginx/Apache/Node)

## Next Steps

Run this command to see server details:
```bash
ssh username@104.197.232.195 "uname -a && which nginx apache2 node && ls -la /var/www/ /opt/ 2>/dev/null"
```
