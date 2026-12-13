import type { NextFunction, Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { MulterError } from "multer";
import { HttpError } from "../lib/errors.js";
import { logger } from "../lib/logger.js";

export function notFoundHandler(_req: Request, res: Response) {
  res.status(404).json({ error: { code: "NOT_FOUND", message: "Route not found" } });
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
  }
  if (err instanceof MulterError) {
    return res.status(400).json({ error: { code: "UPLOAD_ERROR", message: err.message } });
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") return res.status(409).json({ error: { code: "DUPLICATE", message: "This value already exists" } });
    if (err.code === "P2025") return res.status(404).json({ error: { code: "NOT_FOUND", message: "Not found" } });
    // Write conflict or too many bookings at the same instant: safe to retry.
    if (err.code === "P2034" || err.code === "P2028") return res.status(409).json({ error: { code: "BUSY", message: "Many people are booking right now. Please try again." } });
    if (err.code === "P2003") return res.status(409).json({ error: { code: "IN_USE", message: "This item is still in use" } });
  }
  if (err && typeof err === "object" && "type" in err && (err as { type: string }).type === "entity.parse.failed") {
    return res.status(400).json({ error: { code: "INVALID_JSON", message: "Invalid JSON body" } });
  }
  logger.error({ err, path: req.path }, "Unhandled error");
  if (process.env.DEBUG_ERRORS) console.error(err);
  res.status(500).json({ error: { code: "INTERNAL", message: "Something went wrong. Please try again." } });
}
