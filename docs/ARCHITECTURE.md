# Ash Styles — Architecture

## Stack

| Layer | Choice | Why |
|---|---|---|
| Frontend | React 19 + TypeScript + Vite + Tailwind CSS 4 | Fast, typed, component-based; Tailwind gives one consistent design system. |
| Routing / data | React Router, TanStack Query | Client routing and cached, retried API calls with loading/error states. |
| Backend | Node.js 20+ + Express 5 + TypeScript | Structured REST API; Express 5 forwards async errors natively. |
| Database | PostgreSQL + Prisma ORM | Relational integrity (bookings, payments, receipts), migrations, typed queries. |
| Payments | Stripe Checkout (hosted) + signed webhooks | Card data never touches our servers (PCI SAQ A). Debit cards supported by Stripe. |
| Email | Nodemailer over SMTP (Resend, Postmark, SendGrid, Brevo, Gmail…) | Provider-agnostic; swap with env vars only. |
| PDF receipts | PDFKit | Generated server-side from an immutable snapshot. |
| Files | Local disk or any S3-compatible bucket (AWS S3, Cloudflare R2) | Images are validated and re-encoded (WebP) with sharp before storage. |
| Auth | bcrypt password hashing + JWT in an httpOnly, SameSite cookie | Roles: `CUSTOMER`, `ADMIN`. Admin routes enforced server-side. |

One deployable service: in production Express serves the API under `/api` and the built React app for every other path.

## Folder structure

```
ash-styles/
├── client/                 React app
│   ├── public/             static files, brand assets
│   └── src/
│       ├── components/     design system (ui/) + layout + feature components
│       ├── i18n/           French / English dictionaries
│       ├── lib/            API client, formatting, auth context
│       └── pages/          public, account/, admin/ pages
├── server/
│   ├── prisma/             schema.prisma, migrations, seed
│   └── src/
│       ├── config/         env validation
│       ├── lib/            prisma, logger, errors, money, time helpers
│       ├── middleware/     auth, validation, rate limits, errors
│       ├── services/       business logic (availability, pricing, booking,
│       │                   payments, receipts, email, loyalty, storage)
│       ├── routes/         public, auth, booking, account, admin, webhooks
│       ├── emails/         branded HTML email templates (FR/EN)
│       └── jobs/           reminders + releasing unpaid slot holds
└── docs/
```

## Key flows

**Booking.** The customer picks a service and options; the server (never the browser) computes price, duration, deposit and taxes. Available slots come from weekly hours − blocked times − existing appointments (+ buffer), respecting minimum notice and maximum advance. Creating a booking runs in a transaction under a Postgres advisory lock and re-checks overlap, so two people can never take the same slot. The appointment starts as `PENDING_PAYMENT` with a hold that expires if payment is not finished.

**Payment.** The server creates a Stripe Checkout Session for the deposit or the full amount. The booking only becomes `CONFIRMED` when Stripe's signed webhook (`checkout.session.completed` with `payment_status = paid`, or `async_payment_succeeded`) arrives, or when the server itself retrieves the session from Stripe and sees it paid. The success page only polls our API; returning to it never marks anything as paid. Webhook events are stored by id so each is processed once.

**Receipts & emails.** On verified payment a numbered receipt snapshot is stored and a PDF is generated and emailed. Emails: booking confirmation, payment receipt, reminders, cancellation, reschedule, refund confirmation.

**Policies (from the owner).** $10 deposit, non-refundable. Cancel at least 24 h ahead. Late 10+ min = $5, 30+ min = $15. All of these are editable in Admin → Settings.

**Loyalty card.** Each completed appointment adds a stamp; 5 stamps give a 50 % reward on the next booking (configurable).

## Data model

See `server/prisma/schema.prisma`. Money is stored in integer cents; times are UTC and shown in the business time zone (America/Toronto, same as Québec).
