import type { FullAppointment } from "../services/booking.js";
import { paidCents } from "../services/notifications.js";

export function serializeAppointment(a: FullAppointment, opts: { admin?: boolean } = {}) {
  const paid = paidCents(a);
  return {
    id: a.id,
    reference: a.reference,
    status: a.status,
    startAt: a.startAt,
    endAt: a.endAt,
    notes: a.notes,
    locale: a.locale,
    serviceNameFr: a.serviceNameFr,
    serviceNameEn: a.serviceNameEn,
    serviceSlug: a.service.slug,
    serviceImageUrl: a.service.imageUrl,
    options: a.options.map((o) => ({ groupNameFr: o.groupNameFr, groupNameEn: o.groupNameEn, nameFr: o.nameFr, nameEn: o.nameEn, priceCents: o.priceCents })),
    subtotalCents: a.subtotalCents,
    discountCents: a.discountCents,
    discountLabel: a.discountLabel,
    taxCents: a.taxCents,
    totalCents: a.totalCents,
    lateFeeCents: a.lateFeeCents,
    depositCents: a.depositCents,
    paidCents: paid,
    balanceCents: Math.max(0, a.totalCents + a.lateFeeCents - paid),
    cancelledAt: a.cancelledAt,
    cancelReason: a.cancelReason,
    cancelledBy: a.cancelledBy,
    createdAt: a.createdAt,
    hasReview: Boolean(a.review),
    customer: { fullName: a.customer.fullName, email: a.customer.email, phone: a.customer.phone, ...(opts.admin ? { id: a.customer.id, adminNotes: a.customer.adminNotes } : {}) },
    payments: a.payments.map((p) => ({
      id: p.id,
      kind: p.kind,
      provider: p.provider,
      status: p.status,
      amountCents: p.amountCents,
      refundedCents: p.refundedCents,
      methodDescription: p.methodDescription,
      paidAt: p.paidAt,
      createdAt: p.createdAt,
      receiptNumber: p.receipt?.number ?? null,
      refunds: p.refunds.map((r) => ({ id: r.id, amountCents: r.amountCents, status: r.status, reason: r.reason, createdAt: r.createdAt })),
    })),
  };
}
