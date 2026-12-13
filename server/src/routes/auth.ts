import bcrypt from "bcryptjs";
import { Router } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { badRequest, conflict, unauthorized } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";
import { randomToken, sha256 } from "../lib/tokens.js";
import { clearSessionCookie, requireAuth, setSessionCookie } from "../middleware/auth.js";
import { authLimiter } from "../middleware/security.js";
import { body } from "../middleware/validate.js";
import { sendEmail } from "../services/email.js";
import { brandOf } from "../services/notifications.js";
import { getSettings } from "../services/settings.js";
import * as T from "../emails/templates.js";

export const authRouter = Router();

const password = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128)
  .regex(/[A-Za-z]/, "Password must contain a letter")
  .regex(/\d/, "Password must contain a number");
const email = z.string().trim().toLowerCase().email().max(200);
const phone = z.string().trim().min(7).max(30).regex(/^[+\d\s().-]+$/, "Invalid phone number");

async function sendVerification(userId: string, to: string, name: string, lang: "fr" | "en") {
  const token = randomToken();
  await prisma.authToken.create({ data: { userId, kind: "VERIFY_EMAIL", tokenHash: sha256(token), expiresAt: new Date(Date.now() + 48 * 3600_000) } });
  const s = await getSettings();
  const r = T.verifyEmailEmail(brandOf(s), lang, { name, url: `${env.APP_URL}/verify-email?token=${token}` });
  await sendEmail({ to, ...r, template: "verify-email" });
}

/** Links guest bookings made with this email once the address is verified. */
async function linkGuestCustomer(userId: string, userEmail: string) {
  const guest = await prisma.customer.findUnique({ where: { email: userEmail } });
  const own = await prisma.customer.findUnique({ where: { userId } });
  if (guest && !guest.userId && !own) await prisma.customer.update({ where: { id: guest.id }, data: { userId } });
}

/** Accounts listed in ADMIN_EMAILS become administrators, but only once they proved they own the address. */
async function promoteListedAdmin(user: { id: string; email: string; role: "CUSTOMER" | "ADMIN"; emailVerifiedAt: Date | null }): Promise<"CUSTOMER" | "ADMIN"> {
  if (user.role === "ADMIN" || !user.emailVerifiedAt || !env.adminEmails.includes(user.email.toLowerCase())) return user.role;
  await prisma.user.update({ where: { id: user.id }, data: { role: "ADMIN" } });
  return "ADMIN" as const;
}

export async function meResponse(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, include: { customer: true } });
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    emailVerified: Boolean(user.emailVerifiedAt),
    customer: user.customer
      ? {
          fullName: user.customer.fullName,
          phone: user.customer.phone,
          locale: user.customer.locale,
          marketingOptIn: user.customer.marketingOptIn,
          loyaltyStamps: user.customer.loyaltyStamps,
          loyaltyRewards: user.customer.loyaltyRewards,
        }
      : null,
  };
}

authRouter.post("/register", authLimiter, async (req, res) => {
  const data = body(
    req,
    z.object({ fullName: z.string().trim().min(2).max(120), email, phone, password, locale: z.enum(["fr", "en"]).default("fr"), marketingOptIn: z.boolean().default(false) }),
  );
  if (await prisma.user.findUnique({ where: { email: data.email } })) throw conflict("EMAIL_TAKEN", "An account already exists with this email");
  const passwordHash = await bcrypt.hash(data.password, 12);
  const user = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({ data: { email: data.email, passwordHash } });
    const guest = await tx.customer.findUnique({ where: { email: data.email } });
    if (!guest) {
      await tx.customer.create({ data: { userId: user.id, email: data.email, fullName: data.fullName, phone: data.phone, locale: data.locale, marketingOptIn: data.marketingOptIn } });
    }
    // If a guest customer exists with this email, it is linked only after the email is verified.
    return user;
  });
  await sendVerification(user.id, user.email, data.fullName.split(" ")[0], data.locale);
  setSessionCookie(res, { id: user.id, email: user.email, role: user.role });
  res.status(201).json(await meResponse(user.id));
});

authRouter.post("/login", authLimiter, async (req, res) => {
  const data = body(req, z.object({ email, password: z.string().min(1).max(128) }));
  const user = await prisma.user.findUnique({ where: { email: data.email } });
  // Constant-ish time: always run bcrypt.
  const ok = await bcrypt.compare(data.password, user?.passwordHash ?? "$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinva");
  if (!user || !ok) throw unauthorized("Incorrect email or password");
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  const role = await promoteListedAdmin(user);
  setSessionCookie(res, { id: user.id, email: user.email, role });
  res.json(await meResponse(user.id));
});

authRouter.post("/logout", (_req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

authRouter.get("/me", async (req, res) => {
  if (!req.user) return res.json(null);
  res.json(await meResponse(req.user.id));
});

authRouter.post("/verify-email", authLimiter, async (req, res) => {
  const { token } = body(req, z.object({ token: z.string().min(10).max(200) }));
  const row = await prisma.authToken.findUnique({ where: { tokenHash: sha256(token) }, include: { user: true } });
  if (!row || row.kind !== "VERIFY_EMAIL" || row.usedAt || row.expiresAt < new Date()) throw badRequest("INVALID_TOKEN", "This link is invalid or has expired");
  await prisma.$transaction([
    prisma.authToken.update({ where: { id: row.id }, data: { usedAt: new Date() } }),
    prisma.user.update({ where: { id: row.userId }, data: { emailVerifiedAt: new Date() } }),
  ]);
  await linkGuestCustomer(row.userId, row.user.email);
  await promoteListedAdmin({ ...row.user, emailVerifiedAt: new Date() });
  res.json({ ok: true });
});

authRouter.post("/resend-verification", requireAuth, authLimiter, async (req, res) => {
  const me = await meResponse(req.user!.id);
  if (!me.emailVerified) await sendVerification(me.id, me.email, me.customer?.fullName.split(" ")[0] ?? "", me.customer?.locale ?? "fr");
  res.json({ ok: true });
});

authRouter.post("/forgot-password", authLimiter, async (req, res) => {
  const data = body(req, z.object({ email, locale: z.enum(["fr", "en"]).default("fr") }));
  const user = await prisma.user.findUnique({ where: { email: data.email }, include: { customer: true } });
  if (user) {
    const token = randomToken();
    await prisma.authToken.create({ data: { userId: user.id, kind: "RESET_PASSWORD", tokenHash: sha256(token), expiresAt: new Date(Date.now() + 3600_000) } });
    const s = await getSettings();
    const r = T.passwordResetEmail(brandOf(s), user.customer?.locale ?? data.locale, { name: user.customer?.fullName.split(" ")[0] ?? "", url: `${env.APP_URL}/reset-password?token=${token}` });
    await sendEmail({ to: user.email, ...r, template: "password-reset" });
  }
  // Same answer whether or not the account exists.
  res.json({ ok: true });
});

authRouter.post("/reset-password", authLimiter, async (req, res) => {
  const data = body(req, z.object({ token: z.string().min(10).max(200), password }));
  const row = await prisma.authToken.findUnique({ where: { tokenHash: sha256(data.token) } });
  if (!row || row.kind !== "RESET_PASSWORD" || row.usedAt || row.expiresAt < new Date()) throw badRequest("INVALID_TOKEN", "This link is invalid or has expired");
  const passwordHash = await bcrypt.hash(data.password, 12);
  await prisma.$transaction([
    prisma.user.update({ where: { id: row.userId }, data: { passwordHash, emailVerifiedAt: new Date() } }),
    prisma.authToken.updateMany({ where: { userId: row.userId, kind: "RESET_PASSWORD", usedAt: null }, data: { usedAt: new Date() } }),
  ]);
  res.json({ ok: true });
});

authRouter.post("/change-password", requireAuth, authLimiter, async (req, res) => {
  const data = body(req, z.object({ currentPassword: z.string().min(1).max(128), newPassword: password }));
  const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id } });
  if (!(await bcrypt.compare(data.currentPassword, user.passwordHash))) throw badRequest("WRONG_PASSWORD", "Current password is incorrect");
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(data.newPassword, 12) } });
  res.json({ ok: true });
});

export { email as emailSchema, phone as phoneSchema, password as passwordSchema };
