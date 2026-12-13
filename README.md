# Ash Styles — Hair by Ash

Booking and business platform for **Ash Styles**, braiding and protective styles in Saint-Jean-sur-Richelieu (QC).

- **Public site** (FR / EN): home, services and prices, style pages, gallery, about, contact, policies, privacy and terms.
- **Online booking**: choose a style and its size, see real availability, pick a time, apply a promo code or a loyalty reward, accept the policies. Each booking gets a reference number and a private link to view, reschedule or cancel it.
- **Customer accounts**: upcoming and past appointments, payments, receipts (PDF), loyalty card (5 visits = 50 % off), profile.
- **Admin dashboard** (French): overview and revenue charts, appointments (list and calendar), clients with private notes, in-person / Interac payments with numbered receipts, services and prices, gallery, opening hours and blocked days, promotions, reviews, newsletter, settings and email log.

- **Online payments** (Stripe): the $10 deposit is paid by card at booking, the balance can be paid online, receipts and refunds sync automatically. Without Stripe keys, bookings wait for the deposit by Interac or in person. Setup: [docs/STRIPE.md](docs/STRIPE.md).

## Run it on your computer

You need **Node.js 20+** ([nodejs.org](https://nodejs.org)) and **Docker Desktop** ([docker.com](https://www.docker.com/products/docker-desktop/)) for the database.

```bash
git clone https://github.com/Emmanuelkss/ash-styles.git
cd ash-styles

docker compose up -d                      # starts PostgreSQL
cp server/.env.example server/.env        # Windows cmd: copy server\.env.example server\.env
npm run setup                             # installs, creates tables, loads the real services, prices and policies
npm run dev                               # starts the site
```

Open **http://localhost:5173**. The admin dashboard is at **/admin**.

**Admin accounts.** Put the admin emails in `server/.env`, comma-separated:

```env
ADMIN_EMAILS=first@example.com,second@example.com
```

Then either sign up on the site with one of those emails and verify it (the account becomes admin), or create it directly from a terminal (type the password yourself, never share it):

```bash
npm run admin:create -- first@example.com "A-strong-password-1"
```

New-booking notifications go to these emails unless *Admin → Paramètres* sets another address.

- Emails are not sent until SMTP is configured: they are saved as HTML files in `server/tmp/emails/` so you can open them (the verification link is in there).
- `npm run db:reset` wipes your local database and reloads the real services (no demo data). It deletes every booking and account in that database.
- If you see "@prisma/client did not initialize yet", run `npm run db:generate`.
- No Docker? Install PostgreSQL 16, create a user `ash` / password `ash` and a database `ash_styles`, or change `DATABASE_URL` in `server/.env`.

**Demo mode** (sample clients, bookings and the `admin@ashstyles.demo` login, for showing the app): `npm run setup:demo` and set `VITE_DEMO_MODE=true` in `client/.env.development`. Never in production: the server refuses to load demo data when `NODE_ENV=production`.

## What is placeholder for now

- **Photos**: free Unsplash photos stand in for Ash's own work ([credits](docs/PHOTO-CREDITS.md)). Replace them in *Admin → Galerie* and *Admin → Services & prix*.
- **Opening hours**: Tuesday to Friday 9 h–19 h, Saturday 8 h–18 h. Change them in *Admin → Disponibilités*.
- **Durations** of each style are estimates. Edit them per service.
- **Taxes** (GST / QST) are off. Turn them on in *Admin → Paramètres → Paiements & politiques* if needed.
- **Social links and public email** are empty. Fill them in *Admin → Paramètres*.

## Tech

React 19 + TypeScript + Tailwind CSS (Vite) · Node.js + Express 5 · PostgreSQL + Prisma · PDF receipts (PDFKit) · SMTP email · image uploads (sharp, local disk or S3/R2). Details in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

```text
client/   website and admin (React)
server/   API, booking engine, emails, receipts (Express + Prisma)
docs/     architecture notes and brand references
```

Useful commands: `npm run typecheck`, `npm test` (needs the database running: tests use a separate `ash_styles_test` database), `npm run build` then `npm start` (serves the built site from the API on port 4000).

Putting the site online: [docs/DEPLOY.md](docs/DEPLOY.md). Card payments: [docs/STRIPE.md](docs/STRIPE.md).
