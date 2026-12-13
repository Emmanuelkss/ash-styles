import fs from "node:fs/promises";
import path from "node:path";
import { DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import sharp, { type Metadata } from "sharp";
import { env } from "../config/env.js";
import { badRequest } from "../lib/errors.js";
import { randomToken } from "../lib/tokens.js";

export const UPLOAD_ROOT = path.resolve(env.UPLOAD_DIR);
const ALLOWED_FORMATS = new Set(["jpeg", "png", "webp", "heif", "avif"]);

let s3: S3Client | null = null;
function s3Client() {
  if (!s3) {
    s3 = new S3Client({
      region: env.S3_REGION,
      endpoint: env.S3_ENDPOINT,
      credentials:
        env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY
          ? { accessKeyId: env.S3_ACCESS_KEY_ID, secretAccessKey: env.S3_SECRET_ACCESS_KEY }
          : undefined,
    });
  }
  return s3;
}

/**
 * Validates an uploaded image by decoding it (not by trusting its name or
 * MIME type), strips metadata (incl. GPS), resizes and re-encodes to WebP.
 */
export async function saveImage(buffer: Buffer, folder: "services" | "gallery" | "brand"): Promise<string> {
  let meta: Metadata;
  try {
    meta = await sharp(buffer).metadata();
  } catch {
    throw badRequest("INVALID_IMAGE", "The file is not a valid image");
  }
  if (!meta.format || !ALLOWED_FORMATS.has(meta.format)) throw badRequest("INVALID_IMAGE", "Use a JPG, PNG, WebP or HEIC image");
  if ((meta.width ?? 0) * (meta.height ?? 0) > 60_000_000) throw badRequest("INVALID_IMAGE", "Image dimensions are too large");

  const output = await sharp(buffer)
    .rotate()
    .resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();

  const key = `${folder}/${new Date().getFullYear()}/${randomToken(12)}.webp`;
  if (env.STORAGE_DRIVER === "s3") {
    if (!env.S3_BUCKET || !env.S3_PUBLIC_URL) throw new Error("S3_BUCKET and S3_PUBLIC_URL are required for the s3 storage driver");
    await s3Client().send(
      new PutObjectCommand({ Bucket: env.S3_BUCKET, Key: key, Body: output, ContentType: "image/webp", CacheControl: "public, max-age=31536000, immutable" }),
    );
    return `${env.S3_PUBLIC_URL.replace(/\/$/, "")}/${key}`;
  }
  const file = path.join(UPLOAD_ROOT, key);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, output);
  return `/uploads/${key}`;
}

/** Deletes an image we stored. URLs we don't own (e.g. seed images) are ignored. */
export async function deleteImage(url: string | null | undefined): Promise<void> {
  if (!url) return;
  try {
    if (url.startsWith("/uploads/")) {
      const file = path.resolve(UPLOAD_ROOT, url.slice("/uploads/".length));
      if (!file.startsWith(UPLOAD_ROOT + path.sep)) return;
      await fs.unlink(file);
    } else if (env.STORAGE_DRIVER === "s3" && env.S3_PUBLIC_URL && url.startsWith(env.S3_PUBLIC_URL)) {
      const key = url.slice(env.S3_PUBLIC_URL.replace(/\/$/, "").length + 1);
      await s3Client().send(new DeleteObjectCommand({ Bucket: env.S3_BUCKET!, Key: key }));
    }
  } catch {
    /* already gone */
  }
}
