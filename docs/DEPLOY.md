# Putting the site online

The app is one Node.js server (website + API on the same address) and one PostgreSQL database. Any host that runs a Docker image or a Node app works: Render, Railway, Fly.io, a VPS…

## What you need

| | Why | Example |
| --- | --- | --- |
| A domain | the site's address | `ashstyles.com` |
| PostgreSQL 16 | all data | the host's managed database |
| An SMTP account | confirmation, reminder and receipt emails | Resend, Brevo, Postmark |
| Image storage | photos you upload in the admin | Cloudflare R2 or AWS S3 (or a persistent disk) |
| Stripe (live) | card payments | see [STRIPE.md](STRIPE.md) |

## Environment variables

Copy them from [`server/.env.example`](../server/.env.example). The important ones in production:

```env
NODE_ENV=production
DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DB
APP_URL=https://www.ashstyles.com
JWT_SECRET=<a long random string: openssl rand -base64 48>
SMTP_HOST=... SMTP_PORT=587 SMTP_USER=... SMTP_PASS=...
EMAIL_FROM="Ash Styles <rendez-vous@ashstyles.com>"
STORAGE_DRIVER=s3
S3_BUCKET=... S3_ENDPOINT=... S3_ACCESS_KEY_ID=... S3_SECRET_ACCESS_KEY=... S3_PUBLIC_URL=...
STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...
```

Never use the demo data in production: do **not** run `db:seed:demo` there.

## Render (recommended)

The repo has a ready-made [`render.yaml`](../render.yaml): a web service and a PostgreSQL database (both paid monthly plans; check Render's pricing page), and a 1 GB disk for photos uploaded in the admin.

1. Sign in to [render.com](https://render.com) with GitHub and allow access to `Emmanuelkss/ash-styles`.
2. **New → Blueprint**, pick the repo. Render reads `render.yaml` and asks for the secret values:
   - `APP_URL`: your address, e.g. `https://www.ashstyles.com` (the address the site redirects to) (the `…onrender.com` address at first)
   - `ADMIN_EMAILS`: the admin emails, comma-separated
   - `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`: from your email provider (Resend: host `smtp.resend.com`, user `resend`, password = API key)
   - `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`: live keys (see [STRIPE.md](STRIPE.md))
3. Deploy. Each start applies database migrations. Each push to `main` redeploys.
4. Once, in the service's **Shell** tab: `npm run db:seed` (services, prices, hours, policies). Then sign up on the site with an admin email and verify it, or run `npm run admin:create -- you@example.com "password"` in the Shell.
5. **Settings → Custom Domains**: add `ashstyles.com` (Render adds `www.ashstyles.com` and redirects it). Then in Namecheap → Domain List → ashstyles.com → Manage → **Advanced DNS**, delete the default parking records and add the values Render shows, usually:
   - **A Record**, host `@`, value Render's IP address
   - **CNAME Record**, host `www`, value `ash-styles.onrender.com` (your service's address)

   Click **Verify** in Render once DNS has updated (minutes to a few hours). HTTPS is automatic. Set `APP_URL=https://www.ashstyles.com`.
6. Create the live Stripe webhook to `https://www.ashstyles.com/api/stripe/webhook`.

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
