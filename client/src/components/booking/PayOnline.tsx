import { useMutation } from "@tanstack/react-query";
import { CreditCard, Lock } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "../../i18n";
import { api, ApiError } from "../../lib/api";
import { money } from "../../lib/format";
import type { Appointment } from "../../lib/types";
import { Button } from "../ui";

/** "Pay deposit" / "Pay balance" buttons: they open Stripe Checkout. Renders nothing when online payment isn't available. */
export function PayOnline({ a, token, className }: { a: Appointment; token: string | null; className?: string }) {
  const { t, lang } = useI18n();
  const pay = useMutation({
    mutationFn: (kind: "DEPOSIT" | "BALANCE") =>
      api.post<{ checkoutUrl: string }>(`/booking/bookings/${a.reference}/checkout`, { token: token ?? undefined, kind }),
    onSuccess: (res) => {
      toast.message(t("booking.redirecting"));
      window.location.assign(res.checkoutUrl);
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : t("common.error")),
  });
  if (!a.canPayDeposit && !a.canPayBalance) return null;
  const balance = a.totalCents + a.lateFeeCents - a.paidCents;
  const kind = a.canPayDeposit ? "DEPOSIT" : "BALANCE";
  const full = a.payments.some((p) => p.kind === "FULL");
  const label = a.canPayDeposit
    ? full
      ? t("booking.payAndBook", { amount: money(balance, lang) })
      : t("manage.payDeposit", { amount: money(Math.min(a.depositCents || balance, balance), lang) })
    : t("manage.payBalance", { amount: money(balance, lang) });
  return (
    <div className={className}>
      <Button variant="pink" size="lg" className="w-full sm:w-auto" loading={pay.isPending || pay.isSuccess} onClick={() => pay.mutate(kind)}>
        <CreditCard className="size-4" /> {label}
      </Button>
      <p className="mt-2 flex items-center gap-1.5 text-xs text-mauve">
        <Lock className="size-3.5" /> {t("manage.securePayment")}
      </p>
    </div>
  );
}
