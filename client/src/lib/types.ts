export type Locale = "fr" | "en";

export interface ServiceOption {
  id: string;
  nameFr: string;
  nameEn: string;
  priceCents: number | null;
  priceDeltaCents: number;
  durationDeltaMinutes: number;
  active: boolean;
  sortOrder: number;
}
export interface ServiceOptionGroup {
  id: string;
  kind: "VARIATION" | "LENGTH" | "ADDON";
  nameFr: string;
  nameEn: string;
  required: boolean;
  sortOrder: number;
  options: ServiceOption[];
}
export interface Service {
  id: string;
  categoryId: string;
  slug: string;
  nameFr: string;
  nameEn: string;
  descriptionFr: string;
  descriptionEn: string;
  whatToBringFr: string | null;
  whatToBringEn: string | null;
  basePriceCents: number;
  durationMinutes: number;
  imageUrl: string | null;
  featured: boolean;
  isNew: boolean;
  active: boolean;
  sortOrder: number;
  optionGroups: ServiceOptionGroup[];
  category?: { id: string; slug?: string; nameFr: string; nameEn: string };
  _count?: { appointments: number };
}
export interface Category {
  id: string;
  slug: string;
  nameFr: string;
  nameEn: string;
  descriptionFr: string | null;
  descriptionEn: string | null;
  audience: string | null;
  sortOrder: number;
  active: boolean;
  services?: Service[];
  _count?: { services: number };
}
export interface GalleryImage {
  id: string;
  url: string;
  altFr: string;
  altEn: string;
  captionFr: string | null;
  captionEn: string | null;
  categoryId: string | null;
  featured: boolean;
  sortOrder: number;
  category?: { slug?: string; nameFr: string; nameEn?: string } | null;
}
export interface Review {
  id: string;
  authorName: string;
  rating: number;
  comment: string;
  createdAt: string;
  featured: boolean;
  approved?: boolean;
  appointment?: { reference: string; serviceNameFr: string } | null;
}
export interface Promotion {
  id: string;
  code: string | null;
  titleFr: string;
  titleEn: string;
  descriptionFr: string | null;
  descriptionEn: string | null;
  discountType: "PERCENT" | "FIXED";
  discountValue: number;
  endsAt: string | null;
  startsAt?: string | null;
  minSubtotalCents?: number;
  maxRedemptions?: number | null;
  redemptions?: number;
  showBanner?: boolean;
  active?: boolean;
}
export interface LateFeeTier {
  minutes: number;
  feeCents: number;
}
export interface PublicSettings {
  businessName: string;
  tagline: string;
  logoUrl: string | null;
  email: string | null;
  phone: string | null;
  address: { line: string | null; city: string | null; province: string | null; postalCode: string | null; country: string };
  social: { instagram: string | null; tiktok: string | null; facebook: string | null };
  aboutFr: string | null;
  aboutEn: string | null;
  timezone: string;
  currency: string;
  hours: { dayOfWeek: number; isOpen: boolean; openTime: string; closeTime: string }[];
  booking: { slotIntervalMinutes: number; minNoticeHours: number; maxAdvanceDays: number; allowSelfReschedule: boolean };
  payments: {
    depositType: "PERCENT" | "FIXED";
    depositValue: number;
    depositRefundable: boolean;
    allowPayInFull: boolean;
    allowOnlineBalance: boolean;
    onlineEnabled: boolean;
    cancellationHours: number;
    refundOnTimelyCancel: boolean;
    lateFeeTiers: LateFeeTier[];
    taxesEnabled: boolean;
    gstRatePercent: number;
    qstRatePercent: number;
  };
  policyFr: string | null;
  policyEn: string | null;
  loyalty: { enabled: boolean; stampsRequired: number; rewardPercent: number };
}
export interface Quote {
  serviceId: string;
  serviceNameFr: string;
  serviceNameEn: string;
  basePriceCents: number;
  options: { optionId: string; groupNameFr: string; groupNameEn: string; nameFr: string; nameEn: string; priceCents: number; durationDeltaMinutes: number; replacesBase: boolean }[];
  durationMinutes: number;
  subtotalCents: number;
  discountCents: number;
  discountLabel: string | null;
  promotionId: string | null;
  loyaltyRewardUsed: boolean;
  gstCents: number;
  qstCents: number;
  taxCents: number;
  totalCents: number;
  depositCents: number;
  payInFull: boolean;
  dueNowCents: number;
  currency: string;
}
export type AppointmentStatus = "REQUESTED" | "PENDING_PAYMENT" | "CONFIRMED" | "COMPLETED" | "CANCELLED" | "NO_SHOW" | "EXPIRED";
export type PaymentStatus = "PENDING" | "SUCCEEDED" | "FAILED" | "CANCELLED" | "REFUNDED" | "PARTIALLY_REFUNDED";
export interface PaymentInfo {
  id: string;
  kind: "DEPOSIT" | "FULL" | "BALANCE" | "LATE_FEE";
  provider: "STRIPE" | "IN_PERSON";
  status: PaymentStatus;
  amountCents: number;
  refundedCents: number;
  methodDescription: string | null;
  paidAt: string | null;
  createdAt: string;
  receiptNumber: string | null;
  refunds: { id: string; amountCents: number; status: string; reason: string | null; createdAt: string }[];
}
export interface Appointment {
  id: string;
  reference: string;
  status: AppointmentStatus;
  startAt: string;
  endAt: string;
  notes: string | null;
  locale: Locale;
  serviceNameFr: string;
  serviceNameEn: string;
  serviceSlug: string;
  serviceImageUrl: string | null;
  options: { groupNameFr: string; groupNameEn: string; nameFr: string; nameEn: string; priceCents: number }[];
  subtotalCents: number;
  discountCents: number;
  discountLabel: string | null;
  taxCents: number;
  totalCents: number;
  lateFeeCents: number;
  depositCents: number;
  paidCents: number;
  balanceCents: number;
  cancelledAt: string | null;
  cancelReason: string | null;
  cancelledBy: string | null;
  createdAt: string;
  hasReview: boolean;
  customer: { id?: string; fullName: string; email: string; phone: string; adminNotes?: string | null };
  payments: PaymentInfo[];
  canCancel?: boolean;
  cancelIsLate?: boolean;
  canReschedule?: boolean;
  canReview?: boolean;
  holdExpiresAt?: string | null;
  canPayDeposit?: boolean;
  canPayBalance?: boolean;
  customerCompletedVisits?: number;
  loyaltyStamps?: number;
  loyaltyRewards?: number;
}
export interface Me {
  id: string;
  email: string;
  role: "CUSTOMER" | "ADMIN";
  emailVerified: boolean;
  customer: { fullName: string; phone: string; locale: Locale; marketingOptIn: boolean; loyaltyStamps: number; loyaltyRewards: number } | null;
}
export interface Paged<T> {
  total: number;
  page: number;
  pageSize: number;
  items: T[];
}
