import bcrypt from "bcryptjs";
import { Router } from "express";
import { z } from "zod";
import { badRequest, conflict } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/auth.js";
import { body } from "../middleware/validate.js";
import { emailSchema, meResponse, phoneSchema } from "./auth.js";
import { serializeAppointment } from "./serializers.js";

export const accountRouter = Router();
accountRouter.use(requireAuth);

const appointmentInclude = {
  customer: true,
  options: true,
  service: { select: { slug: true, imageUrl: true } },
  payments: { include: { receipt: { select: { number: true, issuedAt: true } }, refunds: true }, orderBy: { createdAt: "asc" as const } },
  review: true,
};

accountRouter.get("/overview", async (req, res) => {
  const customer = await prisma.customer.findUnique({ where: { userId: req.user!.id } });
  if (!customer) return res.json({ appointments: [], payments: [], receipts: [], loyalty: { stamps: 0, rewards: 0 } });
  const appointments = await prisma.appointment.findMany({
    where: { customerId: customer.id, status: { not: "EXPIRED" } },
    orderBy: { startAt: "desc" },
    include: appointmentInclude,
  });
  const serialized = appointments.map((a) => serializeAppointment(a));
  const payments = serialized.flatMap((a) =>
    a.payments.map((p) => ({ ...p, reference: a.reference, serviceNameFr: a.serviceNameFr, serviceNameEn: a.serviceNameEn, startAt: a.startAt })),
  );
  res.json({
    appointments: serialized,
    payments: payments.sort((x, y) => +new Date(y.createdAt) - +new Date(x.createdAt)),
    receipts: payments.filter((p) => p.receiptNumber),
    loyalty: { stamps: customer.loyaltyStamps, rewards: customer.loyaltyRewards },
  });
});

accountRouter.patch("/profile", async (req, res) => {
  const data = body(
    req,
    z.object({ fullName: z.string().trim().min(2).max(120), phone: phoneSchema, locale: z.enum(["fr", "en"]), marketingOptIn: z.boolean() }),
  );
  const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id }, include: { customer: true } });
  if (user.customer) await prisma.customer.update({ where: { id: user.customer.id }, data });
  else {
    const guest = await prisma.customer.findUnique({ where: { email: user.email } });
    if (guest) throw badRequest("VERIFY_EMAIL_FIRST", "Please confirm your email address first");
    await prisma.customer.create({ data: { ...data, userId: user.id, email: user.email } });
  }
  res.json(await meResponse(user.id));
});

accountRouter.patch("/email", async (req, res) => {
  const data = body(req, z.object({ email: emailSchema, password: z.string().min(1).max(128) }));
  const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id }, include: { customer: true } });
  if (!(await bcrypt.compare(data.password, user.passwordHash))) throw badRequest("WRONG_PASSWORD", "Password is incorrect");
  if (data.email === user.email) return res.json(await meResponse(user.id));
  if (await prisma.user.findUnique({ where: { email: data.email } })) throw conflict("EMAIL_TAKEN", "This email is already used by another account");
  const otherCustomer = await prisma.customer.findUnique({ where: { email: data.email } });
  if (otherCustomer && otherCustomer.id !== user.customer?.id) throw conflict("EMAIL_TAKEN", "This email is already used by another customer record. Please contact us.");
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: user.id }, data: { email: data.email, emailVerifiedAt: null } });
    if (user.customer) await tx.customer.update({ where: { id: user.customer.id }, data: { email: data.email } });
  });
  res.json(await meResponse(user.id));
});
