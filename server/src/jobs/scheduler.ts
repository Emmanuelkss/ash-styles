import { logger } from "../lib/logger.js";
import { prisma } from "../lib/prisma.js";
import { restoreReward } from "../services/loyalty.js";
import { stripe } from "../services/stripe.js";
import { notifyReminder } from "../services/notifications.js";
import { getSettings } from "../services/settings.js";

/** Releases slots whose online payment was never completed. */
export async function expireHolds() {
  const stale = await prisma.appointment.findMany({ where: { status: "PENDING_PAYMENT", holdExpiresAt: { lt: new Date() } }, select: { id: true } });
  for (const { id } of stale) {
    // Close the unfinished Stripe checkout so it can no longer be paid.
    const open = await prisma.payment.findMany({ where: { appointmentId: id, status: "PENDING", stripeCheckoutSessionId: { not: null } }, select: { stripeCheckoutSessionId: true } });
    for (const p of open) await stripe()?.checkout.sessions.expire(p.stripeCheckoutSessionId!).catch(() => undefined);
    await prisma.$transaction(async (tx) => {
      const paid = await tx.payment.count({ where: { appointmentId: id, status: "SUCCEEDED" } });
      if (paid) return;
      await tx.appointment.update({ where: { id }, data: { status: "EXPIRED", cancelledBy: "system", cancelledAt: new Date() } });
      await tx.payment.updateMany({ where: { appointmentId: id, status: "PENDING" }, data: { status: "CANCELLED" } });
      await restoreReward(tx, id);
    });
  }
  return stale.length;
}

export async function sendReminders() {
  const s = await getSettings();
  if (!s.emailReminders) return 0;
  const now = new Date();
  const due = await prisma.appointment.findMany({
    where: { status: "CONFIRMED", reminderSentAt: null, startAt: { gt: now, lte: new Date(now.getTime() + s.reminderHoursBefore * 3600_000) } },
    select: { id: true, createdAt: true, startAt: true },
  });
  let sent = 0;
  for (const a of due) {
    // Skip reminders for bookings made just now for a near slot.
    if (a.startAt.getTime() - a.createdAt.getTime() < 3 * 3600_000) {
      await prisma.appointment.update({ where: { id: a.id }, data: { reminderSentAt: now } });
      continue;
    }
    if (await notifyReminder(a.id)) {
      await prisma.appointment.update({ where: { id: a.id }, data: { reminderSentAt: new Date() } });
      sent++;
    }
  }
  return sent;
}

export function startScheduler() {
  const run = async () => {
    try {
      const expired = await expireHolds();
      const reminders = await sendReminders();
      if (expired || reminders) logger.info({ expired, reminders }, "scheduled jobs ran");
    } catch (err) {
      logger.error({ err }, "scheduled jobs failed");
    }
  };
  setTimeout(run, 10_000);
  return setInterval(run, 5 * 60_000);
}
