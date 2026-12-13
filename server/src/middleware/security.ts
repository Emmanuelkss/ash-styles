import type { NextFunction, Request, Response } from "express";
import { rateLimit } from "express-rate-limit";
import { env } from "../config/env.js";
import { forbidden } from "../lib/errors.js";

/**
 * CSRF defence for cookie-authenticated, state-changing requests: the browser
 * must send our custom header, which cross-site forms cannot set and which
 * triggers a CORS preflight for cross-origin scripts.
 */
export function requireCsrfHeader(req: Request, _res: Response, next: NextFunction) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  if (req.get("x-requested-with") !== "ash-styles") return next(forbidden("Missing request header"));
  next();
}

const make = (windowMinutes: number, limit: number) =>
  rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    limit: env.isTest ? 10_000 : limit,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: { code: "RATE_LIMITED", message: "Too many requests, please try again later." } },
  });

export const authLimiter = make(15, 20);
export const bookingLimiter = make(15, 30);
export const formLimiter = make(60, 20);
export const apiLimiter = make(1, 300);
