# SIGURA Nginx

Optional SSL/reverse proxy configuration for SIGURA deployments. The Nginx
service in [docker-compose.yml](../docker-compose.yml) remains commented out;
the default stack does not start Nginx. Root [operations](../docs/operations.md)
remains the primary runbook.

## Setup

The operator chooses the public domain and TLS termination method. For Nginx,
provide the full-chain certificate as `nginx/ssl/cert.pem` and private key as
`nginx/ssl/key.pem`; do not track or share the key. The localhost mkcert
certificate in `certs` is for development, not a production certificate.

Set `server_name` in `nginx/nginx.conf` to the chosen domain. Review port
80/443 conflicts before enabling the existing Nginx block in Compose; mount
`nginx.conf` and the `ssl` directory read-only. The upstream is `app:3000`.
Cloudflare Tunnel and certificate-authority issuance/renewal settings are not
maintained; the operator must provide them.

The supplied configuration sets `client_max_body_size 10M`. GIS import handlers
can accept up to 20 MiB, so this proxy can reject an otherwise accepted import
with HTTP 413. Review the proxy limit for deployments that accept larger GIS files.

<a name="perintah"></a>

## Commands

After enabling the optional service:
```bash
docker compose up -d nginx
docker compose exec nginx nginx -t
docker compose logs --tail=50 nginx
docker compose restart nginx
```

Test the configuration and certificate before restarting. To inspect the
operator-selected domain's certificate, use
`openssl s_client -connect domain:443`. Do not use an example domain for a
deployment or enable a renewal cron job unrelated to the actual issuer.

<a name="rujukan"></a>

## References

[Root README](../README.md), [operations](../docs/operations.md),
[Compose](../docker-compose.yml), [Nginx configuration](nginx.conf),
[HTTPS development](../docs/setup/https-setup.md).
