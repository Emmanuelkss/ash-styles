import { Router } from "express";
import { prisma } from "../../lib/prisma.js";
import { getSettings } from "../../services/settings.js";
import { zonedDateString, zonedDateTime } from "../../lib/time.js";

export const dashboardRouter = Router();

dashboardRouter.get("/", async (_req, res) => {
  const s = await getSettings();
  const now = new Date();
  const monthKey = zonedDateString(now, s.timezone).slice(0, 7);
  const monthStart = zonedDateTime(`${monthKey}-01`, "00:00", s.timezone);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 86400_000);

  const [byStatus, upcoming, pendingRequests, revenueAll, revenueMonth, newCustomers, totalCustomers, recentPayments, nextAppointments, pendingReviews] = await Promise.all([
    prisma.appointment.groupBy({ by: ["status"], _count: true }),
    prisma.appointment.count({ where: { status: "CONFIRMED", startAt: { gte: now } } }),
    prisma.appointment.count({ where: { status: "REQUESTED" } }),
    prisma.payment.aggregate({ where: { status: { in: ["SUCCEEDED", "PARTIALLY_REFUNDED"] } }, _sum: { amountCents: true, refundedCents: true } }),
    prisma.payment.aggregate({ where: { status: { in: ["SUCCEEDED", "PARTIALLY_REFUNDED"] }, paidAt: { gte: monthStart } }, _sum: { amountCents: true, refundedCents: true } }),
    prisma.customer.count({ where: { createdAt: { gte: thirtyDaysAgo } } }),
    prisma.customer.count(),
    prisma.payment.findMany({
      where: { status: { not: "PENDING" } },
      orderBy: { createdAt: "desc" },
      take: 6,
      include: { customer: { select: { fullName: true } }, appointment: { select: { reference: true, serviceNameFr: true } } },
    }),
    prisma.appointment.findMany({
      where: { status: { in: ["CONFIRMED", "REQUESTED"] }, startAt: { gte: now } },
      orderBy: { startAt: "asc" },
      take: 6,
      include: { customer: { select: { fullName: true, phone: true } } },
    }),
    prisma.review.count({ where: { approved: false } }),
  ]);

  // Outstanding balances on active / completed appointments
  const open = await prisma.appointment.findMany({
    where: { status: { in: ["REQUESTED", "CONFIRMED", "COMPLETED"] } },
    select: { totalCents: true, lateFeeCents: true, payments: { select: { amountCents: true, refundedCents: true, status: true } } },
  });
  const outstanding = open.reduce((sum, a) => {
    const paid = a.payments.filter((p) => ["SUCCEEDED", "PARTIALLY_REFUNDED", "REFUNDED"].includes(p.status)).reduce((x, p) => x + p.amountCents - p.refundedCents, 0);
    return sum + Math.max(0, a.totalCents + a.lateFeeCents - paid);
  }, 0);

  // Revenue per month, last 6 months
  const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);
  const pays = await prisma.payment.findMany({
    where: { status: { in: ["SUCCEEDED", "PARTIALLY_REFUNDED", "REFUNDED"] }, paidAt: { gte: sixMonthsAgo } },
    select: { amountCents: true, refundedCents: true, paidAt: true },
  });
  const months: { month: string; revenueCents: number; appointments: number }[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 15);
    months.push({ month: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, revenueCents: 0, appointments: 0 });
  }
  for (const p of pays) {
    const key = zonedDateString(p.paidAt!, s.timezone).slice(0, 7);
    const m = months.find((x) => x.month === key);
    if (m) m.revenueCents += p.amountCents - p.refundedCents;
  }
  const appts = await prisma.appointment.findMany({ where: { startAt: { gte: sixMonthsAgo }, status: { in: ["CONFIRMED", "COMPLETED"] } }, select: { startAt: true } });
  for (const a of appts) {
    const m = months.find((x) => x.month === zonedDateString(a.startAt, s.timezone).slice(0, 7));
    if (m) m.appointments += 1;
  }

  const count = (st: string) => byStatus.find((b) => b.status === st)?._count ?? 0;
  res.json({
    totals: {
      appointments: byStatus.filter((b) => b.status !== "EXPIRED").reduce((x, b) => x + b._count, 0),
      upcoming,
      pendingRequests,
      completed: count("COMPLETED"),
      cancelled: count("CANCELLED"),
      noShow: count("NO_SHOW"),
      revenueCents: (revenueAll._sum.amountCents ?? 0) - (revenueAll._sum.refundedCents ?? 0),
      revenueMonthCents: (revenueMonth._sum.amountCents ?? 0) - (revenueMonth._sum.refundedCents ?? 0),
      outstandingCents: outstanding,
      newCustomers,
      totalCustomers,
      pendingReviews,
    },
    months,
    statusBreakdown: byStatus.map((b) => ({ status: b.status, count: b._count })),
    recentPayments: recentPayments.map((p) => ({
      id: p.id,
      amountCents: p.amountCents,
      refundedCents: p.refundedCents,
      status: p.status,
      kind: p.kind,
      provider: p.provider,
      paidAt: p.paidAt,
      createdAt: p.createdAt,
      customerName: p.customer.fullName,
      reference: p.appointment.reference,
      serviceName: p.appointment.serviceNameFr,
    })),
    nextAppointments: nextAppointments.map((a) => ({
      id: a.id,
      reference: a.reference,
      status: a.status,
      startAt: a.startAt,
      endAt: a.endAt,
      serviceNameFr: a.serviceNameFr,
      serviceNameEn: a.serviceNameEn,
      customerName: a.customer.fullName,
      customerPhone: a.customer.phone,
    })),
  });
});
