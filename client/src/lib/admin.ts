import { toast } from "sonner";
import { ApiError } from "./api";

export const onAdminError = (e: unknown) => toast.error(e instanceof ApiError ? e.message : "Une erreur est survenue.");

export const STATUS_FR: Record<string, string> = {
  REQUESTED: "En attente du dépôt",
  PENDING_PAYMENT: "Paiement en cours",
  CONFIRMED: "Confirmé",
  COMPLETED: "Complété",
  CANCELLED: "Annulé",
  NO_SHOW: "Absence",
  EXPIRED: "Expiré",
};

export const dollars = (cents: number) => (cents / 100).toFixed(2).replace(/\.00$/, "");
export const toCents = (v: string | number) => Math.round(Number(String(v).replace(",", ".")) * 100) || 0;
