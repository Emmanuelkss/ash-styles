/**
 * Seeds Ash Styles with the owner's real services, prices and policies.
 *   npm run db:seed        → settings, hours, services, admin account
 *   npm run db:seed:demo   → the above + SAMPLE customers, bookings, payments,
 *                            reviews and gallery (for demos only, never production)
 * Safe to re-run: services are upserted by slug.
 */
import { PrismaClient, type OptionGroupKind } from "@prisma/client";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";

const prisma = new PrismaClient();
const DEMO = process.argv.includes("--demo");
if (DEMO && process.env.NODE_ENV === "production") {
  console.error("Refusing to load demo data in production (NODE_ENV=production).");
  process.exit(1);
}
const $ = (dollars: number) => Math.round(dollars * 100);

type Variant = { fr: string; en: string; price: number; minutes?: number };
interface SeedService {
  slug: string;
  fr: string;
  en: string;
  descFr: string;
  descEn: string;
  price: number;
  minutes: number; // estimate — owner should adjust in Admin → Services
  sizes?: Variant[];
  hair?: boolean;
  bringFr?: string;
  bringEn?: string;
  featured?: boolean;
  isNew?: boolean;
  addons?: Variant[];
}

const SIZE = (small: number | null, medium: number | null, large: number | null, mins: [number, number, number]): Variant[] =>
  [
    small != null ? { fr: "Petites", en: "Small", price: small, minutes: mins[0] } : null,
    medium != null ? { fr: "Moyennes", en: "Medium", price: medium, minutes: mins[1] } : null,
    large != null ? { fr: "Grosses", en: "Large", price: large, minutes: mins[2] } : null,
  ].filter(Boolean) as Variant[];

const HAIR_FR = "Mèches non incluses : apportez vos mèches. Écrivez-nous si vous avez un doute sur le type ou le nombre de paquets.";
const HAIR_EN = "Hair not included: please bring your hair. Message us if you're unsure about the type or number of packs.";

const CATEGORIES: { slug: string; fr: string; en: string; audience: string; descFr: string; descEn: string; services: SeedService[] }[] = [
  {
    slug: "tresses",
    fr: "Tresses",
    en: "Braids",
    audience: "Filles",
    descFr: "Knotless, goddess, fulani et plus : des tresses nettes, légères et durables.",
    descEn: "Knotless, goddess, fulani and more: neat, lightweight, long-lasting braids.",
    services: [
      {
        slug: "knotless-braids",
        fr: "Knotless braids",
        en: "Knotless braids",
        descFr: "Tresses sans nœud à la racine, pour un résultat naturel, léger et sans tension sur le cuir chevelu.",
        descEn: "Braids with no knot at the root for a natural, lightweight finish with less tension on the scalp.",
        price: 70,
        minutes: 300,
        sizes: SIZE(80, 70, 55, [360, 300, 240]),
        hair: true,
        bringFr: "Mèches pré-étirées (ex. X-Pression 3X) non incluses. " + HAIR_FR.split(": ")[1],
        bringEn: "Pre-stretched braiding hair (e.g. X-Pression 3X) not included. " + HAIR_EN.split(": ")[1],
        featured: true,
      },
      {
        slug: "goddess-braids",
        fr: "Goddess braids",
        en: "Goddess braids",
        descFr: "Knotless avec des mèches bouclées qui s'échappent tout au long des tresses, pour un look bohème et féminin.",
        descEn: "Knotless braids with curly strands flowing throughout for a soft, boho, feminine look.",
        price: 80,
        minutes: 330,
        sizes: SIZE(90, 80, 65, [390, 330, 270]),
        hair: true,
        featured: true,
      },
      {
        slug: "fulani-braids",
        fr: "Fulani braids",
        en: "Fulani braids",
        descFr: "Cornrows sur le dessus combinées à des tresses libres, inspirées du style peul.",
        descEn: "Cornrows on top combined with free-hanging braids, inspired by the Fulani style.",
        price: 80,
        minutes: 300,
        hair: true,
        featured: true,
      },
      {
        slug: "alicia-keys-braids",
        fr: "Alicia Keys braids",
        en: "Alicia Keys braids",
        descFr: "Nattes collées en motifs, inspirées du style iconique d'Alicia Keys.",
        descEn: "Patterned cornrow braids inspired by Alicia Keys' iconic style.",
        price: 55,
        minutes: 180,
        hair: true,
      },
      {
        slug: "jayda-wayda-braids",
        fr: "Jayda Wayda braids",
        en: "Jayda Wayda braids",
        descFr: "Nattes collées vers l'arrière avec des mèches bouclées libres aux extrémités.",
        descEn: "Cornrows going back with loose curly hair at the ends.",
        price: 55,
        minutes: 180,
        hair: true,
      },
      {
        slug: "french-braids",
        fr: "French braids",
        en: "French braids",
        descFr: "Tresses françaises classiques, élégantes et rapides.",
        descEn: "Classic, elegant and quick French braids.",
        price: 25,
        minutes: 60,
        hair: true,
      },
    ],
  },
  {
    slug: "locs-twists",
    fr: "Locs & twists",
    en: "Locs & twists",
    audience: "Filles",
    descFr: "Soft locs et island twists : des styles protecteurs tendance et doux.",
    descEn: "Soft locs and island twists: trendy, soft protective styles.",
    services: [
      {
        slug: "soft-locs",
        fr: "Soft locs",
        en: "Soft locs",
        descFr: "Locs légères et souples, au fini naturel.",
        descEn: "Light, flexible locs with a natural finish.",
        price: 70,
        minutes: 300,
        sizes: SIZE(80, 70, 50, [360, 300, 240]),
        hair: true,
        featured: true,
      },
      {
        slug: "island-twists",
        fr: "Island twists",
        en: "Island twists",
        descFr: "Twists torsadées avec mèches bouclées, pour un look frais et vacances.",
        descEn: "Twists with curly hair for a fresh, vacation-ready look.",
        price: 70,
        minutes: 300,
        sizes: SIZE(80, 70, null, [360, 300, 0]),
        hair: true,
        featured: true,
      },
    ],
  },
  {
    slug: "cornrows",
    fr: "Cornrows",
    en: "Cornrows",
    audience: "Filles",
    descFr: "Nattes collées simples ou en motifs.",
    descEn: "Simple or patterned cornrows.",
    services: [
      {
        slug: "cornrows",
        fr: "Cornrows",
        en: "Cornrows",
        descFr: "Nattes collées nettes et précises, en lignes droites ou en motifs.",
        descEn: "Neat, precise cornrows, straight back or in patterns.",
        price: 45,
        minutes: 120,
      },
    ],
  },
  {
    slug: "sew-in",
    fr: "Tissage",
    en: "Sew-in",
    audience: "Filles",
    descFr: "Tissage cousu pour plus de longueur et de volume.",
    descEn: "Sew-in weave for added length and volume.",
    services: [
      {
        slug: "sew-in",
        fr: "Sew In",
        en: "Sew In",
        descFr: "Pose de tissage cousu sur nattes, pour un résultat naturel et durable.",
        descEn: "Sew-in weave installed over braids for a natural, long-lasting result.",
        price: 65,
        minutes: 180,
        hair: true,
        bringFr: "Mèches (bundles) non incluses. " + HAIR_FR.split(": ")[1],
        bringEn: "Hair bundles not included. " + HAIR_EN.split(": ")[1],
        isNew: true,
        featured: true,
      },
    ],
  },
  {
    slug: "garcons",
    fr: "Garçons",
    en: "Boys",
    audience: "Garçons",
    descFr: "Cornrows, twists, retwists et freestyle pour garçons.",
    descEn: "Cornrows, twists, retwists and freestyle for boys.",
    services: [
      { slug: "boys-cornrows", fr: "Cornrows (garçons)", en: "Cornrows (boys)", descFr: "Nattes collées pour garçons.", descEn: "Cornrows for boys.", price: 40, minutes: 90 },
      { slug: "boys-twists", fr: "Twists (garçons)", en: "Twists (boys)", descFr: "Twists sur cheveux naturels.", descEn: "Twists on natural hair.", price: 45, minutes: 90 },
      {
        slug: "boys-retwist-barrel",
        fr: "Retwist + barrel",
        en: "Retwist + barrels",
        descFr: "Retwist des locs et coiffure en barrels.",
        descEn: "Loc retwist styled into barrels.",
        price: 70,
        minutes: 150,
      },
      { slug: "boys-freestyle", fr: "Freestyle (garçons)", en: "Freestyle (boys)", descFr: "Motif de nattes au choix, créé sur mesure.", descEn: "Custom braid pattern of your choice.", price: 45, minutes: 120 },
    ],
  },
];

async function upsertService(categoryId: string, s: SeedService, sortOrder: number) {
  const data = {
    categoryId,
    nameFr: s.fr,
    nameEn: s.en,
    descriptionFr: s.descFr,
    descriptionEn: s.descEn,
    whatToBringFr: s.bringFr ?? (s.hair ? HAIR_FR : null),
    whatToBringEn: s.bringEn ?? (s.hair ? HAIR_EN : null),
    basePriceCents: $(s.price),
    durationMinutes: s.minutes,
    featured: Boolean(s.featured),
    isNew: Boolean(s.isNew),
    sortOrder,
    imageUrl: `/photos/${s.slug}.jpg`,
  };
  const existing = await prisma.service.findUnique({ where: { slug: s.slug } });
  if (existing) return existing; // never overwrite the owner's edits on re-seed
  const service = await prisma.service.create({ data: { slug: s.slug, ...data } });
  const groups: { kind: OptionGroupKind; fr: string; en: string; required: boolean; options: Variant[] }[] = [];
  if (s.sizes) groups.push({ kind: "VARIATION", fr: "Taille des tresses", en: "Braid size", required: true, options: s.sizes });
  for (const [gi, g] of groups.entries()) {
    await prisma.serviceOptionGroup.create({
      data: {
        serviceId: service.id,
        kind: g.kind,
        nameFr: g.fr,
        nameEn: g.en,
        required: g.required,
        sortOrder: gi,
        options: {
          create: g.options.map((o, oi) => ({
            nameFr: o.fr,
            nameEn: o.en,
            priceCents: g.kind === "VARIATION" ? $(o.price) : null,
            priceDeltaCents: g.kind === "VARIATION" ? 0 : $(o.price),
            durationDeltaMinutes: (o.minutes ?? s.minutes) - s.minutes,
            sortOrder: oi,
          })),
        },
      },
    });
  }
  return service;
}

async function seedCore() {
  await prisma.businessSettings.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      businessName: "Ash Styles",
      tagline: "Hair by Ash",
      logoUrl: "/brand/logo.png",
      phone: "(514) 464-6518",
      addressLine: "1199 rue Saint-Jacques",
      city: "Saint-Jean-sur-Richelieu",
      province: "QC",
      country: "CA",
      timezone: "America/Toronto",
      currency: "cad",
      depositType: "FIXED",
      depositValue: $(10),
      depositRefundable: false,
      cancellationHours: 24,
      lateFeeTiers: [
        { minutes: 10, feeCents: $(5) },
        { minutes: 30, feeCents: $(15) },
      ],
      policyFr: "Lisez toutes les politiques avant de réserver.\nArrivez avec les cheveux propres et démêlés.",
      policyEn: "Please read all policies before booking.\nCome with clean, detangled hair.",
      aboutFr:
        "Ash Styles, c'est l'art de la tresse à Saint-Jean-sur-Richelieu. Chaque coiffure est réalisée avec soin, précision et amour du détail, pour que vous repartiez confiante et sublime.",
      aboutEn:
        "Ash Styles is the art of braiding in Saint-Jean-sur-Richelieu. Every style is done with care, precision and attention to detail, so you leave feeling confident and beautiful.",
      loyaltyEnabled: true,
      loyaltyStampsRequired: 5,
      loyaltyRewardPercent: 50,
      slotIntervalMinutes: 30,
      minNoticeHours: 12,
      maxAdvanceDays: 60,
    },
  });

  // Placeholder opening hours — confirm and edit in Admin → Availability.
  const hours = [
    { dayOfWeek: 0, isOpen: false, openTime: "10:00", closeTime: "17:00" },
    { dayOfWeek: 1, isOpen: false, openTime: "09:00", closeTime: "18:00" },
    { dayOfWeek: 2, isOpen: true, openTime: "09:00", closeTime: "19:00" },
    { dayOfWeek: 3, isOpen: true, openTime: "09:00", closeTime: "19:00" },
    { dayOfWeek: 4, isOpen: true, openTime: "09:00", closeTime: "19:00" },
    { dayOfWeek: 5, isOpen: true, openTime: "09:00", closeTime: "19:00" },
    { dayOfWeek: 6, isOpen: true, openTime: "08:00", closeTime: "18:00" },
  ];
  for (const h of hours) await prisma.businessHours.upsert({ where: { dayOfWeek: h.dayOfWeek }, update: {}, create: h });

  for (const [ci, c] of CATEGORIES.entries()) {
    const cat = await prisma.serviceCategory.upsert({
      where: { slug: c.slug },
      update: {},
      create: { slug: c.slug, nameFr: c.fr, nameEn: c.en, descriptionFr: c.descFr, descriptionEn: c.descEn, audience: c.audience, sortOrder: ci },
    });
    for (const [si, s] of c.services.entries()) await upsertService(cat.id, s, si);
  }

  // Older installs used drawn placeholders: swap them for the sample photos. Photos uploaded in the admin are never touched.
  const swapped = await prisma.$executeRaw`UPDATE "Service" SET "imageUrl" = '/photos/' || slug || '.jpg' WHERE "imageUrl" LIKE '/placeholders/%'`;
  const swappedGallery = await prisma.$executeRawUnsafe(String.raw`UPDATE "GalleryImage" SET url = regexp_replace(url, '^/placeholders/(.*)\.svg$', '/photos/\1.jpg') WHERE url LIKE '/placeholders/%'`);
  if (swapped + swappedGallery > 0) console.log(`Placeholder images replaced by photos: ${swapped} services, ${swappedGallery} gallery images.`);

  const adminEmail = (process.env.ADMIN_EMAIL || (DEMO ? "admin@ashstyles.demo" : "")).toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || (DEMO ? "AshStyles2026!" : "");
  if (adminEmail && adminPassword) {
    await prisma.user.upsert({
      where: { email: adminEmail },
      update: { role: "ADMIN" },
      create: { email: adminEmail, passwordHash: await bcrypt.hash(adminPassword, 12), role: "ADMIN", emailVerifiedAt: new Date() },
    });
    console.log(`Admin account ready: ${adminEmail}`);
  } else {
    console.log("No admin created. Set ADMIN_EMAIL and ADMIN_PASSWORD, or run: npm run admin:create");
  }
}

// ---------------- SAMPLE DATA (demo only) ----------------
async function seedDemo() {
  if ((await prisma.appointment.count()) > 0) {
    console.log("Appointments already exist: demo data skipped.");
    return;
  }
  console.log("Adding SAMPLE demo data (not real customers or transactions)…");
  const pw = await bcrypt.hash("Cliente2026!", 12);
  const people = [
    { fullName: "Maya Joseph", email: "maya.demo@example.com", phone: "(514) 555-0101", account: true },
    { fullName: "Kiara Pierre", email: "kiara.demo@example.com", phone: "(450) 555-0142", account: false },
    { fullName: "Naomie Laurent", email: "naomie.demo@example.com", phone: "(438) 555-0177", account: false },
    { fullName: "Amira Benali", email: "amira.demo@example.com", phone: "(514) 555-0190", account: false },
    { fullName: "Jaylen Dorvil", email: "jaylen.demo@example.com", phone: "(450) 555-0123", account: false },
    { fullName: "Sarah-Ève Tremblay", email: "sarah.demo@example.com", phone: "(450) 555-0168", account: false },
  ];
  const customers = [];
  for (const p of people) {
    const user = p.account ? await prisma.user.create({ data: { email: p.email, passwordHash: pw, emailVerifiedAt: new Date() } }) : null;
    customers.push(await prisma.customer.create({ data: { email: p.email, fullName: p.fullName, phone: p.phone, userId: user?.id, loyaltyStamps: p.account ? 3 : 0 } }));
  }
  console.log("Sample customer login: maya.demo@example.com / Cliente2026!");

  const services = await prisma.service.findMany({ include: { optionGroups: { include: { options: true } } } });
  const bySlug = (s: string) => services.find((x) => x.slug === s)!;
  const tz = "America/Toronto";
  const day = (offset: number, hour: number) => {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    while (d.getDay() === 0 || d.getDay() === 1) d.setDate(d.getDate() + (offset >= 0 ? 1 : -1));
    const ymd = d.toLocaleDateString("en-CA", { timeZone: tz });
    // Convert local time in Toronto to UTC (DST-safe via Intl offset)
    const probe = new Date(`${ymd}T${String(hour).padStart(2, "0")}:00:00Z`);
    const local = new Date(probe.toLocaleString("en-US", { timeZone: tz }));
    return new Date(probe.getTime() + (probe.getTime() - local.getTime()));
  };

  let receiptSeq = 0;
  const book = async (ci: number, slug: string, sizeIdx: number | null, start: Date, status: "REQUESTED" | "CONFIRMED" | "COMPLETED" | "CANCELLED" | "NO_SHOW", paid: number[]) => {
    const svc = bySlug(slug);
    const variation = sizeIdx != null ? svc.optionGroups[0]?.options.sort((a, b) => a.sortOrder - b.sortOrder)[sizeIdx] : undefined;
    const price = variation?.priceCents ?? svc.basePriceCents;
    const minutes = svc.durationMinutes + (variation?.durationDeltaMinutes ?? 0);
    const a = await prisma.appointment.create({
      data: {
        reference: `AS-DEMO-${String(Math.floor(Math.random() * 9000) + 1000)}`,
        customerId: customers[ci].id,
        serviceId: svc.id,
        status,
        startAt: start,
        endAt: new Date(start.getTime() + minutes * 60_000),
        serviceNameFr: svc.nameFr,
        serviceNameEn: svc.nameEn,
        subtotalCents: price,
        totalCents: price,
        depositCents: $(10),
        manageTokenHash: crypto.randomBytes(16).toString("hex"),
        completedAt: status === "COMPLETED" ? start : null,
        loyaltyStampGiven: status === "COMPLETED",
        cancelledAt: status === "CANCELLED" ? new Date() : null,
        cancelledBy: status === "CANCELLED" ? "customer" : null,
        notes: ci === 0 && status === "CONFIRMED" ? "Je voudrais les tresses jusqu'au milieu du dos." : null,
        options: variation
          ? { create: [{ optionId: variation.id, groupNameFr: "Taille des tresses", groupNameEn: "Braid size", nameFr: variation.nameFr, nameEn: variation.nameEn, priceCents: price }] }
          : undefined,
      },
    });
    for (const [i, cents] of paid.entries()) {
      const payment = await prisma.payment.create({
        data: {
          appointmentId: a.id,
          customerId: a.customerId,
          kind: i === 0 ? (cents >= price ? "FULL" : "DEPOSIT") : "BALANCE",
          provider: "IN_PERSON",
          status: "SUCCEEDED",
          amountCents: cents,
          methodDescription: i === 0 ? "Virement Interac" : "Comptant",
          paidAt: new Date(Math.min(start.getTime(), Date.now()) - (i === 0 ? 3 * 86400_000 : 0)),
        },
      });
      receiptSeq++;
      const total = paid.slice(0, i + 1).reduce((x, y) => x + y, 0);
      const [{ nextval }] = await prisma.$queryRaw<{ nextval: bigint }[]>`SELECT nextval('receipt_number_seq')`;
      await prisma.receipt.create({
        data: {
          number: `ASR-${new Date().getFullYear()}-${String(nextval).padStart(6, "0")}`,
          paymentId: payment.id,
          data: {
            business: { name: "Ash Styles", address: "1199 rue Saint-Jacques, Saint-Jean-sur-Richelieu, QC", phone: "(514) 464-6518", email: null, gstNumber: null, qstNumber: null },
            locale: "fr",
            currency: "cad",
            timezone: tz,
            customer: { name: customers[ci].fullName, email: customers[ci].email, phone: customers[ci].phone },
            appointment: {
              reference: a.reference,
              startAt: a.startAt.toISOString(),
              serviceNameFr: a.serviceNameFr,
              serviceNameEn: a.serviceNameEn,
              options: variation ? [{ fr: `Taille des tresses: ${variation.nameFr}`, en: `Braid size: ${variation.nameEn}`, priceCents: price }] : [],
            },
            pricing: { subtotalCents: price, discountCents: 0, discountLabel: null, gstCents: 0, qstCents: 0, taxCents: 0, totalCents: price, lateFeeCents: 0 },
            payment: { kind: payment.kind, amountCents: cents, method: payment.methodDescription, transactionId: payment.id, paidAt: payment.paidAt!.toISOString(), status: "SUCCEEDED", provider: "IN_PERSON" },
            totals: { paidToDateCents: total, balanceCents: Math.max(0, price - total) },
          },
        },
      });
    }
    return a;
  };

  // Past
  await book(0, "knotless-braids", 1, day(-40, 10), "COMPLETED", [$(10), $(60)]);
  await book(0, "soft-locs", 0, day(-25, 9), "COMPLETED", [$(10), $(70)]);
  await book(0, "goddess-braids", 1, day(-10, 10), "COMPLETED", [$(10), $(70)]);
  await book(1, "fulani-braids", null, day(-33, 13), "COMPLETED", [$(10), $(70)]);
  await book(2, "boys-cornrows", null, day(-20, 15), "COMPLETED", [$(40)]);
  await book(3, "island-twists", 1, day(-15, 9), "CANCELLED", [$(10)]);
  await book(4, "boys-retwist-barrel", null, day(-8, 14), "COMPLETED", [$(10), $(60)]);
  await book(5, "french-braids", null, day(-5, 16), "NO_SHOW", [$(10)]);
  await book(1, "sew-in", null, day(-62, 11), "COMPLETED", [$(65)]);
  await book(3, "knotless-braids", 2, day(-75, 10), "COMPLETED", [$(10), $(45)]);
  // Upcoming
  await book(0, "knotless-braids", 0, day(3, 9), "CONFIRMED", [$(10)]);
  await book(2, "goddess-braids", 2, day(4, 13), "CONFIRMED", [$(10)]);
  await book(5, "alicia-keys-braids", null, day(6, 10), "REQUESTED", []);
  await book(4, "boys-twists", null, day(8, 15), "CONFIRMED", [$(45)]);

  await prisma.review.createMany({
    data: [
      { authorName: "Maya J.", rating: 5, comment: "Mes knotless sont parfaites, légères et super propres. Ash est minutieuse et douce, je recommande à 100 %!", approved: true, featured: true, customerId: customers[0].id },
      { authorName: "Kiara P.", rating: 5, comment: "Fulani braids magnifiques, j'ai reçu des compliments toute la semaine. Ambiance chill et accueillante.", approved: true, featured: true, customerId: customers[1].id },
      { authorName: "Jaylen D.", rating: 5, comment: "Retwist + barrels très clean, rapide et professionnel. Je reviens c'est sûr.", approved: true, customerId: customers[4].id },
      { authorName: "Naomie L.", rating: 4, comment: "Super travail sur les cornrows de mon fils, il était très content.", approved: true, customerId: customers[2].id },
      { authorName: "Amira B.", rating: 5, comment: "Réservation facile en ligne et résultat au-delà de mes attentes.", approved: false, customerId: customers[3].id },
    ],
  });

  const cats = await prisma.serviceCategory.findMany();
  const catId = (slug: string) => cats.find((c) => c.slug === slug)?.id;
  const gallery = [
    ["knotless-braids", "tresses", "Knotless moyennes", "Medium knotless", true],
    ["gallery-01", "tresses", "Tresses à motifs", "Patterned braids", true],
    ["gallery-02", "tresses", "Box braids bohèmes", "Boho box braids", true],
    ["gallery-03", "tresses", "Tresses avec perles", "Braids with beads", false],
    ["gallery-04", "tresses", "Box braids cuivrées", "Copper box braids", false],
    ["gallery-05", "locs-twists", "Twists blondes en chignon", "Blonde twist updo", true],
    ["gallery-08", "tresses", "Box braids longues", "Long box braids", false],
    ["gallery-10", "tresses", "Box braids chocolat", "Chocolate box braids", false],
    ["goddess-braids", "tresses", "Goddess braids bohèmes", "Boho goddess braids", true],
    ["fulani-braids", "tresses", "Fulani braids", "Fulani braids", true],
    ["soft-locs", "locs-twists", "Soft locs longues", "Long soft locs", true],
    ["island-twists", "locs-twists", "Island twists", "Island twists", true],
    ["cornrows", "cornrows", "Cornrows en motif", "Patterned cornrows", false],
    ["sew-in", "sew-in", "Sew-in lisse", "Sleek sew-in", true],
    ["alicia-keys-braids", "tresses", "Alicia Keys braids", "Alicia Keys braids", false],
    ["boys-retwist-barrel", "garcons", "Retwist + barrels", "Retwist + barrels", false],
    ["jayda-wayda-braids", "tresses", "Jayda Wayda braids", "Jayda Wayda braids", false],
    ["boys-freestyle", "garcons", "Freestyle", "Freestyle", false],
    ["french-braids", "tresses", "French braids", "French braids", false],
  ] as const;
  await prisma.galleryImage.createMany({
    data: gallery.map(([img, cat, fr, en, featured], i) => ({
      url: `/photos/${img}.jpg`,
      altFr: fr,
      altEn: en,
      captionFr: fr,
      captionEn: en,
      categoryId: catId(cat),
      featured,
      sortOrder: i,
    })),
  });

  await prisma.promotion.create({
    data: {
      code: "BIENVENUE10",
      titleFr: "10 % sur votre première visite",
      titleEn: "10% off your first visit",
      descriptionFr: "Utilisez le code BIENVENUE10 lors de votre réservation en ligne.",
      descriptionEn: "Use code BIENVENUE10 when you book online.",
      discountType: "PERCENT",
      discountValue: 10,
      showBanner: true,
      endsAt: new Date(Date.now() + 60 * 86400_000),
    },
  });
  await prisma.newsletterSubscriber.createMany({
    data: customers.slice(0, 3).map((c) => ({ email: c.email, locale: "fr" as const, unsubscribeToken: crypto.randomBytes(12).toString("hex") })),
  });
  void receiptSeq;
}

seedCore()
  .then(() => (DEMO ? seedDemo() : undefined))
  .then(() => console.log("Seed complete."))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
