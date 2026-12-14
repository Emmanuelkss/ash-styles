import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { app, bookingBody, fakeStripe, firstSlot, H, resetData, sendWebhook, simpleService } from "./helpers.js";

let stripe: ReturnType<typeof fakeStripe>;
beforeEach(async () => {
  await resetData();
  stripe = fakeStripe();
});

async function book(email?: string, skip = 0) {
  const service = await simpleService();
  const startAt = await firstSlot(service.id, skip);
  const res = await request(app).post("/api/booking/bookings").set(H).send(bookingBody(service.id, startAt, email));
  return { res, service, startAt };
}

describe("booking with online deposit", () => {
  it("holds the slot and sends the customer to Stripe Checkout", async () => {
    const { res, service, startAt } = await book();
    expect(res.status).toBe(201);
    expect(res.body.status).toBe("PENDING_PAYMENT");
    expect(res.body.checkoutUrl).toMatch(/^https:\/\/checkout\.stripe\.test\//);

    const params = stripe.checkout.sessions.create.mock.calls[0][0];
    expect(params.line_items?.[0].price_data?.unit_amount).toBe(1000); // $10 deposit
    expect(params.success_url).toContain(`/booking/confirmed/${res.body.reference}`);
    expect(params.metadata?.reference).toBe(res.body.reference);

    const a = await prisma.appointment.findUniqueOrThrow({ where: { reference: res.body.reference } });
    expect(a.holdExpiresAt!.getTime()).toBeGreaterThan(Date.now() + 29 * 60_000);

    // The held time is no longer offered to others.
    const day = startAt.slice(0, 10);
    const slots = await request(app).get(`/api/booking/availability/day?serviceId=${service.id}&date=${day}`).set(H);
    expect(slots.body.slots).not.toContain(startAt);
  });

  it("gives a slot to exactly one of several simultaneous bookings", async () => {
    const service = await simpleService();
    const startAt = await firstSlot(service.id);
    const results = await Promise.all(
      Array.from({ length: 6 }, (_, i) => request(app).post("/api/booking/bookings").set(H).send(bookingBody(service.id, startAt, `racer${i}@example.com`))),
    );
    const statuses = results.map((r) => r.status).sort();
    expect(statuses.filter((s) => s === 201)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409 && r.body.error.code === "SLOT_TAKEN")).toHaveLength(5);
    expect(await prisma.appointment.count({ where: { startAt: new Date(startAt) } })).toBe(1);
  });

  it("falls back to a manual deposit when Stripe is unreachable", async () => {
    stripe.checkout.sessions.create.mockRejectedValueOnce(new Error("network down"));
    const { res } = await book();
    expect(res.status).toBe(201);
    expect(res.body.checkoutError).toBe(true);
    expect(res.body.checkoutUrl).toBeUndefined();
    const a = await prisma.appointment.findUniqueOrThrow({ where: { reference: res.body.reference } });
    expect(a.status).toBe("REQUESTED");
  });

  it("lets the customer retry the payment from the booking link", async () => {
    const { res } = await book();
    const retry = await request(app).post(`/api/booking/bookings/${res.body.reference}/checkout`).set(H).send({ token: res.body.manageToken });
    expect(retry.status).toBe(200);
    expect(retry.body.checkoutUrl).toBeTruthy();
    // The first checkout is closed so only one can be paid.
    expect(stripe.checkout.sessions.expire).toHaveBeenCalledWith("cs_test_1");
    const payments = await prisma.payment.findMany({ where: { appointment: { reference: res.body.reference } }, orderBy: { createdAt: "asc" } });
    expect(payments.map((p) => p.status)).toEqual(["CANCELLED", "PENDING"]);
  });

  it("refuses the checkout without the booking token", async () => {
    const { res } = await book();
    const retry = await request(app).post(`/api/booking/bookings/${res.body.reference}/checkout`).set(H).send({ token: "wrong" });
    expect(retry.status).toBe(403);
  });
});

describe("Stripe webhooks", () => {
  it("rejects unsigned or badly signed calls", async () => {
    const res = await request(app).post("/api/stripe/webhook").set("Stripe-Signature", "t=1,v1=bad").set("Content-Type", "application/json").send("{}");
    expect(res.status).toBe(400);
  });

  it("confirms the booking, records the card and issues one receipt, even if Stripe sends the event twice", async () => {
    const { res } = await book();
    const payment = await prisma.payment.findFirstOrThrow({ where: { appointment: { reference: res.body.reference } } });
    const session = { id: payment.stripeCheckoutSessionId, object: "checkout.session", payment_status: "paid", payment_intent: "pi_1", amount_total: 1000, metadata: { paymentId: payment.id } };

    const [first, second] = await Promise.all([sendWebhook("checkout.session.completed", session, "evt_paid"), sendWebhook("checkout.session.completed", session, "evt_paid")]);
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    await sendWebhook("checkout.session.completed", session, "evt_paid");

    const a = await prisma.appointment.findUniqueOrThrow({ where: { reference: res.body.reference }, include: { payments: { include: { receipt: true } } } });
    expect(a.status).toBe("CONFIRMED");
    expect(a.payments[0].status).toBe("SUCCEEDED");
    expect(a.payments[0].methodDescription).toBe("Visa •••• 4242");
    expect(a.payments[0].receipt).toBeTruthy();
    expect(await prisma.receipt.count()).toBe(1);
  });

  it("confirms from Stripe directly when the webhook never arrives", async () => {
    const { res } = await book();
    const payment = await prisma.payment.findFirstOrThrow({ where: { appointment: { reference: res.body.reference } } });
    const view = () => request(app).get(`/api/booking/bookings/${res.body.reference}?token=${res.body.manageToken}`).set(H);
    expect((await view()).body.status).toBe("PENDING_PAYMENT");
    stripe.checkout.sessions.retrieve.mockResolvedValue({ id: payment.stripeCheckoutSessionId, status: "complete", payment_status: "paid", payment_intent: "pi_r", amount_total: 1000 });
    const after = await view();
    expect(after.body.status).toBe("CONFIRMED");
    expect(after.body.paidCents).toBe(1000);
  });

  it("releases the slot when the checkout expires unpaid", async () => {
    const { res, service, startAt } = await book();
    const payment = await prisma.payment.findFirstOrThrow({ where: { appointment: { reference: res.body.reference } } });
    await prisma.appointment.update({ where: { id: payment.appointmentId }, data: { holdExpiresAt: new Date(Date.now() - 1000) } });
    const ev = await sendWebhook("checkout.session.expired", { id: payment.stripeCheckoutSessionId, object: "checkout.session" });
    expect(ev.status).toBe(200);
    const a = await prisma.appointment.findUniqueOrThrow({ where: { id: payment.appointmentId } });
    expect(a.status).toBe("EXPIRED");
    const slots = await request(app).get(`/api/booking/availability/day?serviceId=${service.id}&date=${startAt.slice(0, 10)}`).set(H);
    expect(slots.body.slots).toContain(startAt);
  });

  it("keeps refunds in sync, including ones made in the Stripe dashboard", async () => {
    const { res } = await book();
    const payment = await prisma.payment.findFirstOrThrow({ where: { appointment: { reference: res.body.reference } } });
    await sendWebhook("checkout.session.completed", { id: payment.stripeCheckoutSessionId, object: "checkout.session", payment_status: "paid", payment_intent: "pi_9", amount_total: 1000 });

    await stripe.refunds.create({ payment_intent: "pi_9", amount: 400, metadata: {} });
    await sendWebhook("charge.refunded", { id: "ch_pi_9", object: "charge", payment_intent: "pi_9" });

    const p = await prisma.payment.findUniqueOrThrow({ where: { id: payment.id }, include: { refunds: true } });
    expect(p.refundedCents).toBe(400);
    expect(p.status).toBe("PARTIALLY_REFUNDED");
    expect(p.refunds).toHaveLength(1);
    expect(p.refunds[0].initiatedBy).toBe("stripe-dashboard");
  });
});

describe("balance online", () => {
  it("charges what is left after the deposit", async () => {
    await prisma.businessSettings.updateMany({ data: { allowOnlineBalance: true } });
    const { res } = await book();
    const payment = await prisma.payment.findFirstOrThrow({ where: { appointment: { reference: res.body.reference } } });
    await sendWebhook("checkout.session.completed", { id: payment.stripeCheckoutSessionId, object: "checkout.session", payment_status: "paid", payment_intent: "pi_b", amount_total: 1000 });

    const view = await request(app).get(`/api/booking/bookings/${res.body.reference}?token=${res.body.manageToken}`).set(H);
    expect(view.body.canPayBalance).toBe(true);
    const pay = await request(app).post(`/api/booking/bookings/${res.body.reference}/checkout`).set(H).send({ token: res.body.manageToken, kind: "BALANCE" });
    expect(pay.status).toBe(200);
    const params = stripe.checkout.sessions.create.mock.calls.at(-1)![0];
    expect(params.line_items?.[0].price_data?.unit_amount).toBe(view.body.totalCents - 1000);
    expect(params.success_url).toContain(`/booking/manage/${res.body.reference}`);
  });
});
