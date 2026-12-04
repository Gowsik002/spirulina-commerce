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

## 2. Configure secrets

`.env` on the server is the only place secrets live. Write it from your
password manager or secret store, `chmod 600 .env`, and never commit it.

```bash
git clone <repo-url> /opt/spirulina && cd /opt/spirulina
cp .env.example .env && chmod 600 .env
```

Set at minimum:

| Variable | Value |
|---|---|
| `NODE_ENV` | `production` |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | long random password (`openssl rand -base64 32`) |
| `STORE_ORIGIN` | `https://<your-domain>` |
| `UPI_VPA` / `UPI_PAYEE_NAME` | the business's own UPI ID and name. **The API refuses to start without a real `UPI_VPA`.** |
| `SHIPPING_FLAT_PAISE` / `FREE_SHIPPING_THRESHOLD_PAISE` | confirmed shipping rule |

`DATABASE_URL` and `TRUST_PROXY` are set by `docker-compose.prod.yml`.

## 3. Deploy

```bash
docker compose -f infra/docker/docker-compose.prod.yml build
docker compose -f infra/docker/docker-compose.prod.yml up -d
```

The `migrate` service applies pending migrations and exits; the API starts
only if it succeeded. Check:

```bash
docker compose -f infra/docker/docker-compose.prod.yml ps
docker compose -f infra/docker/docker-compose.prod.yml logs migrate api --tail 50
curl -fsS http://127.0.0.1/api/v1   # via nginx
```

### First staff account

There is no default admin in production. Create the owner account once; the
password is generated and printed once. Store it in a password manager.

```bash
docker compose -f infra/docker/docker-compose.prod.yml run --rm   -e ADMIN_EMAIL=owner@<your-domain> api node services/commerce-api/dist/db/admin-cli.js
# more staff: add -e ADMIN_ROLE=PACKING_STAFF (or ORDER_MANAGER, DISPATCH_STAFF)
# reset a password: append --reset
```

### Catalogue

Prices and stock are entered by staff in **Admin → Catalogue / Inventory**.
`pnpm db:seed` is development-only and refuses to run in production.

## 4. Cloudflare

- Proxy the domain (orange cloud) to the VPS IP.
- SSL/TLS mode: Full (strict) with a Cloudflare origin certificate.
- **Lock the origin to Cloudflare.** Allow ports 80/443 only from
  [Cloudflare's IP ranges](https://www.cloudflare.com/ips/) in `ufw`. The API
  trusts two proxy hops (`TRUST_PROXY=2`) to find the customer IP for rate
  limits; direct origin traffic would let a client spoof that IP.
- Enable WAF and rate limiting for `/api/v1/admin/auth/login`,
  `/api/v1/orders` and `/api/v1/orders/*/payment-submissions`.

## 5. Backups and restore

`infra/scripts/backup.sh` dumps Postgres (custom format, verified with
`pg_restore --list`) and archives the payment-proof uploads volume.

```bash
sudo mkdir -p /var/backups/spirulina && sudo chown "$USER" /var/backups/spirulina
crontab -e
# 30 2 * * * cd /opt/spirulina && infra/scripts/backup.sh >> /var/log/spirulina-backup.log 2>&1
```

Ship the files off the VPS daily (for example `rclone` to private, encrypted
object storage). Proof uploads and customer addresses are personal data:
keep backups private and encrypted.

**Restore drill** (monthly, and after each migration). Loads a dump into a
scratch database and checks row counts; never touches the live database:

```bash
infra/scripts/restore-test.sh /var/backups/spirulina/db-<stamp>.dump
```

**Disaster recovery** (replaces the live database; asks for confirmation):

```bash
infra/scripts/restore.sh /var/backups/spirulina/db-<stamp>.dump   /var/backups/spirulina/uploads-<stamp>.tar.gz
```

## 6. Release and rollback

1. Run `infra/scripts/backup.sh` before every deploy.
2. `git pull && docker compose -f infra/docker/docker-compose.prod.yml up -d --build`.

Migrations are forward-only. To roll back application code:

```bash
git checkout <previous-tag>
docker compose -f infra/docker/docker-compose.prod.yml up -d --build
```

If the release included a migration the old code cannot run against, restore
the pre-deploy backup with `restore.sh` instead.

## 7. Go-live checklist (S6-OPS-01)

- [ ] `UPI_VPA` is the business account; scan the QR on the payment page with a
      real UPI app and confirm payee name and amount before taking orders.
- [ ] Confirm the official India Post and Professional Couriers tracking URLs.
- [ ] Owner account created; dev credentials never used in production.
- [ ] Backup cron running and one `restore-test.sh` drill passed.
- [ ] Place one real low-value order end to end: pay, submit UTR, verify in
      admin, pack, dispatch, send the WhatsApp dispatch message, check the
      customer order page.
- [ ] Replace the stand-in photographs with the producer's own images.
