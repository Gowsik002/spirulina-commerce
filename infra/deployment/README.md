# Deployment runbook (Bluehost VPS)

Target: Bluehost VPS **NVMe 4** — 2 vCPU, 4 GB RAM, 100 GB NVMe. Docker
Compose runs Nginx (static Vue build + `/api` proxy), the Fastify API, and
PostgreSQL. Cloudflare provides DNS/CDN and edge TLS.

> Preferred plan, not yet purchased. Confirm the checkout price, UPI
> availability, and server location before payment.

## 1. Prepare the server

```bash
# Ubuntu 24.04 LTS
sudo apt update && sudo apt upgrade -y
sudo apt install -y docker.io docker-compose-plugin git ufw
sudo usermod -aG docker "$USER"
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
```

## 2. Deploy

```bash
git clone <repo-url> /opt/spirulina && cd /opt/spirulina
cp .env.example .env
# edit .env: real DB password, JWT_SECRET, COOKIE_SECRET, UPI_*, email
docker compose -f infra/docker/docker-compose.prod.yml up -d --build
```

## 3. Cloudflare

- Proxy the domain (orange cloud) to the VPS IP.
- SSL/TLS mode: Full (strict) with a Cloudflare origin certificate.
- Restrict direct origin access (firewall / only Cloudflare IP ranges).
- Enable WAF and rate limiting for login and payment endpoints.

## 4. Database backup

```bash
# daily pg_dump to a private location; test restoration monthly
docker compose -f infra/docker/docker-compose.prod.yml exec -T postgres \
  pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB" | gzip > backup-$(date +%F).sql.gz
```

## 5. Rollback

```bash
git checkout <previous-tag>
docker compose -f infra/docker/docker-compose.prod.yml up -d --build
```

Keep the database migration reversible or forward-only with a backup taken
before each deploy.
