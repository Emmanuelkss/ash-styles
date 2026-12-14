import Stripe from "stripe";
import request from "supertest";
import { vi } from "vitest";
import { createApp } from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";
import { setStripeClient } from "../src/services/stripe.js";

export const app = createApp();
export const H = { "X-Requested-With": "ash-styles" };

/** Removes bookings and customers between tests (test database only). */
export async function resetData() {
  await prisma.$executeRawUnsafe(`TRUNCATE "Appointment", "Customer", "StripeEvent" RESTART IDENTITY CASCADE`);
}

/** A service that can be booked without picking an option. */
export async function simpleService() {
  const s = await prisma.service.findFirst({
    where: { active: true, optionGroups: { none: { required: true } } },
    orderBy: { sortOrder: "asc" },
  });
  if (!s) throw new Error("no simple service in the seed");
  return s;
}

/** The first bookable slot for the service, looking ahead month by month. */
export async function firstSlot(serviceId: string, skip = 0): Promise<string> {
  const now = new Date();
  for (let m = 0; m < 3; m++) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + m, 1));
    const month = d.toISOString().slice(0, 7);
    const res = await request(app).get(`/api/booking/availability/month?serviceId=${serviceId}&month=${month}`).set(H);
    for (const day of res.body.days as { date: string; available: boolean }[]) {
      if (!day.available) continue;
      const slots = await request(app).get(`/api/booking/availability/day?serviceId=${serviceId}&date=${day.date}`).set(H);
      const list = slots.body.slots as string[];
      if (list.length > skip) return list[skip];
      skip -= list.length;
    }
  }
  throw new Error("no slot found");
}

export function bookingBody(serviceId: string, startAt: string, email = "client@example.com") {
  return {
    serviceId,
    optionIds: [],
    startAt,
    acceptPolicies: true,
    customer: { fullName: "Test Client", email, phone: "(514) 555-0199", locale: "fr" },
  };
}

/** A Stripe client that never touches the network; webhooks use the real signature code. */
export function fakeStripe() {
  const real = new Stripe("sk_test_fake");
  let n = 0;
  const refunds: Stripe.Refund[] = [];
  const fake = {
    webhooks: real.webhooks,
    checkout: {
      sessions: {
        create: vi.fn(async (params: Stripe.Checkout.SessionCreateParams) => ({ id: `cs_test_${++n}`, url: `https://checkout.stripe.test/cs_test_${n}`, ...params })),
        expire: vi.fn(async (id: string) => ({ id, status: "expired" })),
        retrieve: vi.fn(async (id: string) => ({ id, status: "open", payment_status: "unpaid" }) as Record<string, unknown>),
      },
    },
    paymentIntents: {
      retrieve: vi.fn(async (id: string) => ({
        id,
        latest_charge: { id: `ch_${id}`, payment_method_details: { type: "card", card: { brand: "visa", last4: "4242" } } },
      })),
    },
    refunds: {
      create: vi.fn(async (p: { payment_intent: string; amount: number; metadata: Record<string, string> }) => {
        const r = { id: `re_${refunds.length + 1}`, amount: p.amount, status: "succeeded", payment_intent: p.payment_intent, metadata: p.metadata, reason: null } as unknown as Stripe.Refund;
        refunds.push(r);
        return r;
      }),
      list: vi.fn(async ({ payment_intent }: { payment_intent: string }) => ({ data: refunds.filter((r) => r.payment_intent === payment_intent) })),
    },
  };
  setStripeClient(fake as unknown as Stripe);
  return fake;
}

/** Sends a signed webhook like Stripe does. */
export function sendWebhook(type: string, object: Record<string, unknown>, id = `evt_${Math.random().toString(36).slice(2)}`) {
  const payload = JSON.stringify({ id, object: "event", type, data: { object } });
  const signature = new Stripe("sk_test_fake").webhooks.generateTestHeaderString({ payload, secret: "whsec_test_fake" });
  return request(app).post("/api/stripe/webhook").set("Stripe-Signature", signature).set("Content-Type", "application/json").send(payload);
}
