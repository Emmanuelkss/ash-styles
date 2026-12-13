import type { Request } from "express";
import type { ZodSchema, z } from "zod";
import { badRequest } from "../lib/errors.js";

function parse<T extends ZodSchema>(schema: T, data: unknown): z.infer<T> {
  const result = schema.safeParse(data);
  if (!result.success) {
    const fields: Record<string, string> = {};
    for (const issue of result.error.issues) fields[issue.path.join(".") || "_"] = issue.message;
    throw badRequest("VALIDATION_ERROR", "Some fields are invalid", { fields });
  }
  return result.data;
}

export const body = <T extends ZodSchema>(req: Request, schema: T): z.infer<T> => parse(schema, req.body);
export const query = <T extends ZodSchema>(req: Request, schema: T): z.infer<T> => parse(schema, req.query);
export const params = <T extends ZodSchema>(req: Request, schema: T): z.infer<T> => parse(schema, req.params);
