# Online payments with Stripe

When Stripe is set up, customers pay the **$10 deposit by card** right after booking (Visa, Mastercard, Amex, Apple Pay and Google Pay). Without Stripe, the site still works: bookings wait for the deposit by Interac or in person, as before.

Your secret keys go **only in `server/.env`** (or in your host's environment variables). Never paste them in a chat, an email or the code.

## 1. Test mode on your computer

1. Create a free account at [dashboard.stripe.com](https://dashboard.stripe.com) and stay in **Test mode** (switch at the top right).
2. Go to **Developers → API keys** and copy the **Secret key** (`sk_test_…`).
3. Install the [Stripe CLI](https://docs.stripe.com/stripe-cli), then run `stripe login`.
   - Windows: `winget install Stripe.StripeCli` (then open a new terminal). The PowerShell `install.ps1` script may fail.
   - macOS: `brew install stripe/stripe-cli/stripe`
4. In a separate terminal, forward Stripe's events to your server (recent CLI versions require the event list):
   ```bash
   stripe listen --forward-to localhost:4000/api/stripe/webhook --events checkout.session.completed,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed,checkout.session.expired,charge.refunded,charge.refund.updated,refund.updated,refund.failed
   ```
   It prints a **webhook signing secret** (`whsec_…`). Keep this terminal open.
5. In `server/.env`:
   ```env
   STRIPE_SECRET_KEY=sk_test_...
   STRIPE_WEBHOOK_SECRET=whsec_...
   ```
6. Restart `npm run dev`. *Admin → Paramètres → Paiements* now shows **Stripe: Activé**.
7. Book an appointment. On Stripe's page, pay with the test card `4242 4242 4242 4242`, any future date, any CVC. You come back to the confirmation page, the booking is **Confirmé**, and the receipt email is in `server/tmp/emails/`.

Other test cards: `4000 0000 0000 9995` (declined), `4000 0025 0000 3155` (asks for 3-D Secure).

## 2. Going live

1. Finish activating your Stripe account (business details, bank account for payouts).
2. Switch to **Live mode** and copy the live **Secret key** (`sk_live_…`).
3. **Developers → Webhooks → Add endpoint**:
   - URL: `https://www.ashstyles.com/api/stripe/webhook` (also shown in *Admin → Paramètres → Paiements*)
   - Events:
     - `checkout.session.completed`
     - `checkout.session.async_payment_succeeded`
     - `checkout.session.async_payment_failed`
     - `checkout.session.expired`
     - `charge.refunded`
     - `charge.refund.updated`
     - `refund.updated`
     - `refund.failed`
4. Open the endpoint and reveal its **Signing secret** (`whsec_…`).
5. Put both live values in your host's environment variables (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`) and restart.

## How it works

- **Booking**: the slot is held (status *Paiement en attente*) for at least 30 minutes while the customer pays on Stripe's secure page. If she doesn't pay, the slot is released automatically. She can retry from her booking link while the hold lasts (up to 3 hours).
- **Confirmation** only comes from Stripe's signed webhook, never from the browser: the booking becomes *Confirmé*, a numbered PDF receipt is created and both emails (confirmation + receipt) are sent.
- **Balance**: if *Paramètres → Permettre de payer le solde en ligne* is on, the customer sees "Payer le solde" in her booking link after the deposit.
- **Refunds**: in *Admin → Paiements*, refunding a card payment goes through Stripe. Refunds made directly in the Stripe dashboard are copied into the site too. Deposits stay non-refundable by policy: refund only when you decide to.
- **Payment received after the hold ended**: the booking is kept if the time is still free; otherwise the customer is refunded automatically.
- If Stripe is down when someone books, the booking falls back to "deposit by Interac or in person" so no customer is lost.

Stripe charges its own fees per card payment (see [stripe.com/en-ca/pricing](https://stripe.com/en-ca/pricing)).
