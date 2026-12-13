import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import { env } from "./config/env.js";
import { logger } from "./lib/logger.js";
import { prisma } from "./lib/prisma.js";
import { loadUser } from "./middleware/auth.js";
import { errorHandler, notFoundHandler } from "./middleware/error.js";
import { apiLimiter, requireCsrfHeader } from "./middleware/security.js";
import { accountRouter } from "./routes/account.js";
import { adminRouter } from "./routes/admin/index.js";
import { authRouter } from "./routes/auth.js";
import { bookingRouter } from "./routes/booking.js";
import { publicRouter } from "./routes/public.js";
import { stripeWebhookRouter } from "./routes/stripeWebhook.js";
import { UPLOAD_ROOT } from "./services/storage.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const CLIENT_DIST = path.resolve(here, "../../client/dist");

export function createApp() {
  const app = express();
  app.set("trust proxy", env.TRUST_PROXY);
  app.disable("x-powered-by");

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          imgSrc: ["'self'", "data:", "blob:", "https:"],
          styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
          fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
          scriptSrc: ["'self'"],
          frameSrc: ["https://www.google.com", "https://maps.google.com"],
          connectSrc: ["'self'"],
          formAction: ["'self'"],
          upgradeInsecureRequests: env.cookieSecure ? [] : null,
        },
      },
      crossOriginEmbedderPolicy: false,
    }),
  );
  if (!env.isProd) app.use(cors({ origin: env.APP_URL, credentials: true }));
  if (!env.isTest) app.use(pinoHttp({
        logger,
        autoLogging: { ignore: (req) => !req.url?.startsWith("/api") },
        serializers: { req: (r) => ({ method: r.method, url: r.url }), res: (r) => ({ statusCode: r.statusCode }) },
      }));

  // Stripe webhooks need the raw request body (signature check): mounted before the JSON parser.
  app.use("/api/stripe/webhook", stripeWebhookRouter);
  app.use(express.json({ limit: "200kb" }));
  app.use(cookieParser());

  app.get("/api/health", async (_req, res) => {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ ok: true });
  });

  app.use("/api", apiLimiter, requireCsrfHeader, loadUser);
  app.use("/api/auth", authRouter);
  app.use("/api/account", accountRouter);
  app.use("/api/booking", bookingRouter);
  app.use("/api/admin", adminRouter);
  app.use("/api", publicRouter);
  app.use("/api", notFoundHandler);

  app.use("/uploads", express.static(UPLOAD_ROOT, { maxAge: "365d", immutable: true, index: false, dotfiles: "deny" }));

  app.get("/robots.txt", (_req, res) => {
    res.type("text/plain").send(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /account\nDisallow: /booking/manage\nSitemap: ${env.APP_URL}/sitemap.xml\n`);
  });
  app.get("/sitemap.xml", async (_req, res) => {
    const services = await prisma.service.findMany({ where: { active: true }, select: { slug: true, updatedAt: true } });
    const urls = ["", "/services", "/gallery", "/about", "/booking", "/contact", "/policies"].map((p) => `<url><loc>${env.APP_URL}${p}</loc></url>`);
    for (const s of services) urls.push(`<url><loc>${env.APP_URL}/services/${s.slug}</loc><lastmod>${s.updatedAt.toISOString()}</lastmod></url>`);
    res.type("application/xml").send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join("")}</urlset>`);
  });

  if (fs.existsSync(CLIENT_DIST)) {
    app.use(express.static(CLIENT_DIST, { index: false, maxAge: "1h", setHeaders: (res, p) => p.includes("/assets/") && res.setHeader("Cache-Control", "public, max-age=31536000, immutable") }));
    app.get(/^(?!\/api|\/uploads).*/, (_req, res) => res.sendFile(path.join(CLIENT_DIST, "index.html")));
  }

  app.use(errorHandler);
  return app;
}
