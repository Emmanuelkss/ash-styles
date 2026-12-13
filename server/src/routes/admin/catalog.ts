import { Router } from "express";
import { z } from "zod";
import { badRequest } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";
import { body } from "../../middleware/validate.js";
import { deleteImage } from "../../services/storage.js";

export const catalogRouter = Router();

const slug = z
  .string()
  .trim()
  .toLowerCase()
  .min(2)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and dashes");
const text = (max: number) => z.string().trim().max(max);
const imageUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v.startsWith("/") || /^https:\/\//.test(v), "Invalid image URL")
  .nullable()
  .optional();

// ---------- Categories ----------
const categorySchema = z.object({
  slug,
  nameFr: text(80).min(1),
  nameEn: text(80).min(1),
  descriptionFr: text(500).nullable().optional(),
  descriptionEn: text(500).nullable().optional(),
  audience: text(40).nullable().optional(),
  active: z.boolean().default(true),
});

catalogRouter.get("/categories", async (_req, res) => {
  res.json(await prisma.serviceCategory.findMany({ orderBy: { sortOrder: "asc" }, include: { _count: { select: { services: true } } } }));
});

catalogRouter.post("/categories", async (req, res) => {
  const data = body(req, categorySchema);
  const max = await prisma.serviceCategory.aggregate({ _max: { sortOrder: true } });
  res.status(201).json(await prisma.serviceCategory.create({ data: { ...data, sortOrder: (max._max.sortOrder ?? 0) + 1 } }));
});

catalogRouter.put("/categories/:id", async (req, res) => {
  res.json(await prisma.serviceCategory.update({ where: { id: String(req.params.id) }, data: body(req, categorySchema) }));
});

catalogRouter.delete("/categories/:id", async (req, res) => {
  const count = await prisma.service.count({ where: { categoryId: String(req.params.id) } });
  if (count) throw badRequest("CATEGORY_NOT_EMPTY", "Move or delete the services in this category first");
  await prisma.serviceCategory.delete({ where: { id: String(req.params.id) } });
  res.json({ ok: true });
});

const reorderSchema = z.object({ ids: z.array(z.string().max(40)).min(1).max(500) });

catalogRouter.post("/categories/reorder", async (req, res) => {
  const { ids } = body(req, reorderSchema);
  await prisma.$transaction(ids.map((id, i) => prisma.serviceCategory.update({ where: { id }, data: { sortOrder: i } })));
  res.json({ ok: true });
});

// ---------- Services ----------
const optionSchema = z.object({
  id: z.string().max(40).optional(),
  nameFr: text(80).min(1),
  nameEn: text(80).min(1),
  priceCents: z.number().int().min(0).max(10_000_000).nullable().optional(),
  priceDeltaCents: z.number().int().min(-10_000_000).max(10_000_000).default(0),
  durationDeltaMinutes: z.number().int().min(-600).max(1200).default(0),
  active: z.boolean().default(true),
});
const groupSchema = z.object({
  id: z.string().max(40).optional(),
  kind: z.enum(["VARIATION", "LENGTH", "ADDON"]),
  nameFr: text(80).min(1),
  nameEn: text(80).min(1),
  required: z.boolean().default(false),
  options: z.array(optionSchema).max(40),
});
const serviceSchema = z.object({
  categoryId: z.string().max(40),
  slug,
  nameFr: text(120).min(1),
  nameEn: text(120).min(1),
  descriptionFr: text(3000).default(""),
  descriptionEn: text(3000).default(""),
  whatToBringFr: text(1000).nullable().optional(),
  whatToBringEn: text(1000).nullable().optional(),
  basePriceCents: z.number().int().min(0).max(10_000_000),
  durationMinutes: z.number().int().min(15).max(1440),
  imageUrl,
  featured: z.boolean().default(false),
  isNew: z.boolean().default(false),
  active: z.boolean().default(true),
  optionGroups: z.array(groupSchema).max(10).default([]),
});

const fullService = {
  category: { select: { id: true, nameFr: true, nameEn: true } },
  optionGroups: { orderBy: { sortOrder: "asc" as const }, include: { options: { orderBy: { sortOrder: "asc" as const } } } },
  _count: { select: { appointments: true } },
};

catalogRouter.get("/services", async (_req, res) => {
  res.json(await prisma.service.findMany({ orderBy: [{ category: { sortOrder: "asc" } }, { sortOrder: "asc" }], include: fullService }));
});

catalogRouter.get("/services/:id", async (req, res) => {
  res.json(await prisma.service.findUniqueOrThrow({ where: { id: String(req.params.id) }, include: fullService }));
});

/** Replaces option groups/options while keeping ids of the ones that still exist. */
async function saveService(id: string | null, data: z.infer<typeof serviceSchema>) {
  const { optionGroups, ...fields } = data;
  return prisma.$transaction(async (tx) => {
    let serviceId = id;
    if (serviceId) {
      const old = await tx.service.findUniqueOrThrow({ where: { id: serviceId } });
      await tx.service.update({ where: { id: serviceId }, data: fields });
      if (old.imageUrl && old.imageUrl !== fields.imageUrl) await deleteImage(old.imageUrl);
    } else {
      const max = await tx.service.aggregate({ where: { categoryId: fields.categoryId }, _max: { sortOrder: true } });
      serviceId = (await tx.service.create({ data: { ...fields, sortOrder: (max._max.sortOrder ?? 0) + 1 } })).id;
    }
    const keepGroupIds = optionGroups.map((g) => g.id).filter(Boolean) as string[];
    await tx.serviceOptionGroup.deleteMany({ where: { serviceId, id: { notIn: keepGroupIds } } });
    for (const [gi, g] of optionGroups.entries()) {
      const groupData = { kind: g.kind, nameFr: g.nameFr, nameEn: g.nameEn, required: g.required, sortOrder: gi };
      const exists = g.id ? await tx.serviceOptionGroup.findFirst({ where: { id: g.id, serviceId } }) : null;
      const groupId = exists ? (await tx.serviceOptionGroup.update({ where: { id: exists.id }, data: groupData })).id : (await tx.serviceOptionGroup.create({ data: { ...groupData, serviceId } })).id;
      const keepOptionIds = g.options.map((o) => o.id).filter(Boolean) as string[];
      await tx.serviceOption.deleteMany({ where: { groupId, id: { notIn: keepOptionIds } } });
      for (const [oi, o] of g.options.entries()) {
        const optionData = {
          nameFr: o.nameFr,
          nameEn: o.nameEn,
          priceCents: g.kind === "VARIATION" ? (o.priceCents ?? null) : null,
          priceDeltaCents: o.priceDeltaCents,
          durationDeltaMinutes: o.durationDeltaMinutes,
          active: o.active,
          sortOrder: oi,
        };
        const oExists = o.id ? await tx.serviceOption.findFirst({ where: { id: o.id, groupId } }) : null;
        if (oExists) await tx.serviceOption.update({ where: { id: oExists.id }, data: optionData });
        else await tx.serviceOption.create({ data: { ...optionData, groupId } });
      }
    }
    return tx.service.findUniqueOrThrow({ where: { id: serviceId }, include: fullService });
  });
}

catalogRouter.post("/services", async (req, res) => {
  res.status(201).json(await saveService(null, body(req, serviceSchema)));
});

catalogRouter.put("/services/:id", async (req, res) => {
  res.json(await saveService(String(req.params.id), body(req, serviceSchema)));
});

catalogRouter.patch("/services/:id", async (req, res) => {
  const data = body(req, z.object({ active: z.boolean().optional(), featured: z.boolean().optional() }));
  res.json(await prisma.service.update({ where: { id: String(req.params.id) }, data }));
});

catalogRouter.delete("/services/:id", async (req, res) => {
  const id = String(req.params.id);
  const used = await prisma.appointment.count({ where: { serviceId: id } });
  if (used) {
    // Keep history intact: hide it instead.
    await prisma.service.update({ where: { id }, data: { active: false } });
    return res.json({ ok: true, archived: true });
  }
  const s = await prisma.service.delete({ where: { id } });
  await deleteImage(s.imageUrl);
  res.json({ ok: true, archived: false });
});

catalogRouter.post("/services/reorder", async (req, res) => {
  const { ids } = body(req, reorderSchema);
  await prisma.$transaction(ids.map((id, i) => prisma.service.update({ where: { id }, data: { sortOrder: i } })));
  res.json({ ok: true });
});
