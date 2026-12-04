# Security policy

## Reporting a vulnerability

Report security issues privately to the project owner. Do not open a public
issue. Include steps to reproduce and the affected area.

## Secrets

- Never commit secrets, tokens, or credentials.
- Use `.env` locally (git-ignored) and a secret store in production.
- `.env.example` holds placeholders only.
- Rotate any secret that was ever committed.

## Baseline controls

- HTTPS everywhere; Cloudflare in front, origin restricted.
- Admin authentication with strong password hashing; server-side authorization.
- Rate limiting on login, order lookup, and payment submission.
- Input validation; parameterized SQL only.
- Payment proofs stored privately with authorized, short-lived access.
- No UPI PIN, OTP, card PIN, or banking password is ever requested.
- Audit trail for payment verification and status changes.
- Backups with a tested restore.

See section 13 of the
[implementation plan](spirulina-commerce-implementation-plan.md) for the full
security and compliance checklist.
