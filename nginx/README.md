# Nginx SSL Setup

## Setup SSL Certificate

### Option 1: Let's Encrypt (Free, Automated)

Recommended for production.

```bash
# Install certbot
sudo apt-get update
sudo apt-get install certbot

# Generate certificate
sudo certbot certonly --standalone -d your-domain.com -d www.your-domain.com

# Copy certificates to nginx/ssl/
sudo cp /etc/letsencrypt/live/your-domain.com/fullchain.pem nginx/ssl/cert.pem
sudo cp /etc/letsencrypt/live/your-domain.com/privkey.pem nginx/ssl/key.pem

# Set permissions
sudo chmod 644 nginx/ssl/cert.pem
sudo chmod 600 nginx/ssl/key.pem
```

**Auto-renewal:**
```bash
# Add to crontab
0 0 * * * certbot renew --quiet && docker-compose restart nginx
```

### Option 2: Self-Signed (Development Only)

```bash
# Generate self-signed certificate
openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
  -keyout nginx/ssl/key.pem \
  -out nginx/ssl/cert.pem \
  -subj "/C=ID/ST=KalimantanUtara/L=Tanjung Selor/O=BPS/CN=localhost"
```

**WARNING:** Self-signed certificates will show security warnings in browsers. Only use for testing!

### Option 3: Cloudflare (Free SSL)

If using Cloudflare:

1. Add your domain to Cloudflare
2. Set SSL/TLS mode to "Full"
3. Use Cloudflare Origin Certificate:
   - Generate in Cloudflare dashboard
   - Copy certificate and key to `nginx/ssl/`

## Enable Nginx in Docker Compose

Edit `docker-compose.yml`, uncomment:

```yaml
nginx:
  image: nginx:alpine
  container_name: sigura-nginx
  restart: unless-stopped
  ports:
    - "80:80"
    - "443:443"
  volumes:
    - ./nginx/nginx.conf:/etc/nginx/nginx.conf:ro
    - ./nginx/ssl:/etc/nginx/ssl:ro
  depends_on:
    - app
  networks:
    - sigura-network
```

## Update Configuration

Edit `nginx.conf`:

1. Change `server_name` to your domain:
   ```nginx
   server_name your-domain.com www.your-domain.com;
   ```

2. Restart Nginx:
   ```bash
   docker-compose restart nginx
   ```

## Verify SSL

```bash
# Test SSL configuration
openssl s_client -connect your-domain.com:443

# Check SSL grade
# Visit: https://www.ssllabs.com/ssltest/
```

## Troubleshooting

### Certificate not found
```bash
# Check if files exist
ls -la nginx/ssl/
# Should show cert.pem and key.pem

# Check permissions
chmod 644 nginx/ssl/cert.pem
chmod 600 nginx/ssl/key.pem
```

### Nginx won't start
```bash
# Test nginx configuration
docker-compose exec nginx nginx -t

# View nginx logs
docker-compose logs nginx
```

### Port already in use
```bash
# Check what's using port 80/443
sudo lsof -i :80
sudo lsof -i :443

# Stop conflicting service
sudo systemctl stop apache2  # or nginx
```
