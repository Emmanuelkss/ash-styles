# Putting the site online

The app is one Node.js server (website + API on the same address) and one PostgreSQL database. Any host that runs a Docker image or a Node app works: Render, Railway, Fly.io, a VPS…

## What you need

| | Why | Example |
| --- | --- | --- |
| A domain | the site's address | `ashstyles.ca` |
| PostgreSQL 16 | all data | the host's managed database |
| An SMTP account | confirmation, reminder and receipt emails | Resend, Brevo, Postmark |
| Image storage | photos you upload in the admin | Cloudflare R2 or AWS S3 (or a persistent disk) |
| Stripe (live) | card payments | see [STRIPE.md](STRIPE.md) |

## Environment variables

Copy them from [`server/.env.example`](../server/.env.example). The important ones in production:

```env
NODE_ENV=production
DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DB
APP_URL=https://ashstyles.ca
JWT_SECRET=<a long random string: openssl rand -base64 48>
SMTP_HOST=... SMTP_PORT=587 SMTP_USER=... SMTP_PASS=...
EMAIL_FROM="Ash Styles <rendez-vous@ashstyles.ca>"
STORAGE_DRIVER=s3
S3_BUCKET=... S3_ENDPOINT=... S3_ACCESS_KEY_ID=... S3_SECRET_ACCESS_KEY=... S3_PUBLIC_URL=...
STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...
```

Never use the demo data in production: do **not** run `db:seed:demo` there.

## Example: Render

1. Create a **PostgreSQL** database on [render.com](https://render.com) and copy its *Internal Database URL*.
2. Create a **Web Service** from the GitHub repo `Emmanuelkss/ash-styles`. Render detects the `Dockerfile`.
3. Add the environment variables above (with `DATABASE_URL` from step 1).
4. Deploy. On each start the container applies new database migrations, then starts the server. Health check path: `/api/health`.
5. Once, in the service's **Shell**, load your services, prices, hours and policies, and create Ash's admin account:
   ```bash
   ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='a-strong-password' npm run db:seed
   ```
6. Add your domain under **Settings → Custom domains** and update `APP_URL`.
7. Create the live Stripe webhook (see [STRIPE.md](STRIPE.md)).

## Without Docker

```bash
npm ci
npm run build              # builds the website and the server
npm run db:migrate         # applies migrations
npm run db:seed            # first time only (with ADMIN_EMAIL / ADMIN_PASSWORD set)
npm start                  # serves everything on PORT (default 4000)
```

## Checks after going live

- Book a real appointment with your own card, then refund it in *Admin → Paiements*.
- Check that the confirmation and receipt emails arrive (look in spam the first time, and set up SPF/DKIM with your email provider).
- Back up the database: most managed databases do daily backups; turn them on.
