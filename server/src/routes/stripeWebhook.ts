import express, { Router } from "express";
import { env } from "../config/env.js";
import { logger } from "../lib/logger.js";
import { constructEvent, handleStripeEvent } from "../services/stripe.js";

/**
 * POST /api/stripe/webhook — Stripe calls this after payments and refunds.
 * Needs the raw body to verify the signature, so it is mounted before express.json().
 */
export const stripeWebhookRouter = Router();

stripeWebhookRouter.post("/", express.raw({ type: "application/json", limit: "1mb" }), async (req, res) => {
  if (!env.stripeEnabled) return res.status(503).json({ error: { code: "STRIPE_DISABLED" } });
  let event;
  try {
    event = constructEvent(req.body as Buffer, req.header("stripe-signature"));
  } catch {
    logger.warn("stripe webhook with an invalid signature");
    return res.status(400).json({ error: { code: "BAD_SIGNATURE" } });
  }
  try {
    const r = await handleStripeEvent(event);
    res.json({ received: true, duplicate: r.duplicate });
  } catch (err) {
    // 500 → Stripe retries the event later.
    logger.error({ err, type: event.type, id: event.id }, "stripe webhook processing failed");
    res.status(500).json({ error: { code: "PROCESSING_FAILED" } });
  }
});
