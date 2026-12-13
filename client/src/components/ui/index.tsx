import { RevealWords } from "../motion";
import clsx from "clsx";
import { Loader2, Star, X } from "lucide-react";
import { forwardRef, useEffect, useId, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { Link, type LinkProps } from "react-router-dom";
import { useI18n } from "../../i18n";
import type { AppointmentStatus, PaymentStatus } from "../../lib/types";

type Variant = "primary" | "pink" | "outline" | "ghost" | "danger" | "light";
type Size = "sm" | "md" | "lg";
const variants: Record<Variant, string> = {
  primary: "btn-fill [--fill:var(--color-pink)] bg-ink text-white hover:text-ink shadow-soft",
  pink: "btn-fill [--fill:var(--color-ink)] bg-pink text-ink hover:text-white shadow-glow",
  outline: "btn-fill [--fill:var(--color-ink)] border border-ink/15 bg-white/60 text-ink hover:border-ink hover:text-white",
  ghost: "text-ink hover:bg-ink/5",
  danger: "bg-danger text-white hover:bg-danger/90",
  light: "btn-fill [--fill:var(--color-pink)] bg-white text-ink shadow-soft",
};
const sizes: Record<Size, string> = {
  sm: "h-9 px-4 text-sm gap-1.5",
  md: "h-11 px-6 text-[15px] gap-2",
  lg: "h-14 px-8 text-base gap-2.5",
};
export const buttonClass = (variant: Variant = "primary", size: Size = "md", extra?: string) =>
  clsx(
    "inline-flex items-center justify-center rounded-full font-semibold transition-[color,border-color,box-shadow,transform] duration-300 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 select-none",
    variants[variant],
    sizes[size],
    extra,
  );

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button({ variant, size, loading, className, children, disabled, ...rest }, ref) {
  return (
    <button ref={ref} className={buttonClass(variant, size, className)} disabled={disabled || loading} {...rest}>
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
});

export function ButtonLink({ variant, size, className, ...rest }: LinkProps & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClass(variant, size, className)} {...rest} />;
}

export function Field({ label, error, hint, children, required, className }: { label?: string; error?: string; hint?: string; children: ReactNode; required?: boolean; className?: string }) {
  return (
    <label className={clsx("block", className)}>
      {label && (
        <span className="mb-1.5 block text-sm font-medium text-ink">
          {label}
          {required && <span className="text-pink-deep"> *</span>}
        </span>
      )}
      {children}
      {error ? <span className="mt-1.5 block text-sm text-danger">{error}</span> : hint ? <span className="mt-1.5 block text-xs text-mauve">{hint}</span> : null}
    </label>
  );
}

const inputBase =
  "w-full rounded-2xl border bg-white px-4 text-[15px] text-ink placeholder:text-mauve-light transition focus:outline-none focus:ring-4 focus:ring-pink/20 disabled:bg-sand disabled:text-mauve";
export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(function Input({ className, invalid, ...rest }, ref) {
  return <input ref={ref} className={clsx(inputBase, "h-12", invalid ? "border-danger" : "border-line focus:border-pink", className)} aria-invalid={invalid || undefined} {...rest} />;
});
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }>(function Textarea({ className, invalid, ...rest }, ref) {
  return <textarea ref={ref} className={clsx(inputBase, "min-h-28 py-3", invalid ? "border-danger" : "border-line focus:border-pink", className)} {...rest} />;
});
export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className, children, ...rest }, ref) {
  return (
    <select ref={ref} className={clsx(inputBase, "h-12 appearance-none border-line bg-[length:16px] bg-[right_1rem_center] bg-no-repeat pr-10 focus:border-pink", className)} style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%238f6772' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")" }} {...rest}>
      {children}
    </select>
  );
});

export function Checkbox({ checked, onChange, children, className }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode; className?: string }) {
  return (
    <label className={clsx("flex cursor-pointer items-start gap-3 text-sm text-ink/80", className)}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 size-5 shrink-0 cursor-pointer rounded-md border-line accent-ink" />
      <span>{children}</span>
    </label>
  );
}

export function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string }) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4 py-2">
      <label htmlFor={id} className="cursor-pointer">
        <span className="block text-sm font-medium text-ink">{label}</span>
        {description && <span className="mt-0.5 block text-xs text-mauve">{description}</span>}
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={clsx("relative h-7 w-12 shrink-0 rounded-full transition", checked ? "bg-ink" : "bg-line")}
      >
        <span className={clsx("absolute top-1 size-5 rounded-full bg-white shadow transition-all", checked ? "left-6 bg-pink" : "left-1")} />
      </button>
    </div>
  );
}

export function Badge({ children, tone = "neutral", className }: { children: ReactNode; tone?: "neutral" | "pink" | "success" | "warning" | "danger" | "ink" | "mauve"; className?: string }) {
  const tones = {
    neutral: "bg-sand text-ink/70",
    pink: "bg-blush text-ink",
    success: "bg-success/10 text-success",
    warning: "bg-warning/12 text-warning",
    danger: "bg-danger/10 text-danger",
    ink: "bg-ink text-white",
    mauve: "bg-mauve/12 text-mauve",
  };
  return <span className={clsx("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap", tones[tone], className)}>{children}</span>;
}

const statusTone: Record<AppointmentStatus, Parameters<typeof Badge>[0]["tone"]> = {
  REQUESTED: "warning",
  PENDING_PAYMENT: "warning",
  CONFIRMED: "success",
  COMPLETED: "ink",
  CANCELLED: "danger",
  NO_SHOW: "danger",
  EXPIRED: "neutral",
};
export function StatusBadge({ status }: { status: AppointmentStatus }) {
  const { t } = useI18n();
  return (
    <Badge tone={statusTone[status]}>
      <span className="size-1.5 rounded-full bg-current" />
      {t(`status.${status}`)}
    </Badge>
  );
}
const payTone: Record<PaymentStatus, Parameters<typeof Badge>[0]["tone"]> = {
  PENDING: "warning",
  SUCCEEDED: "success",
  FAILED: "danger",
  CANCELLED: "neutral",
  REFUNDED: "mauve",
  PARTIALLY_REFUNDED: "mauve",
};
export function PaymentBadge({ status }: { status: PaymentStatus }) {
  const { t } = useI18n();
  return <Badge tone={payTone[status]}>{t(`pay.${status}`)}</Badge>;
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={clsx("animate-spin text-mauve", className ?? "size-6")} aria-label="Loading" />;
}

export function PageLoader() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <Spinner className="size-8" />
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={clsx("skeleton", className)} />;
}

export function EmptyState({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-line bg-white/50 px-6 py-14 text-center">
      <div className="mb-4 flex size-14 items-center justify-center rounded-full bg-blush text-ink">{icon ?? <Star className="size-6" />}</div>
      <p className="font-display text-xl">{title}</p>
      {text && <p className="mt-2 max-w-md text-sm text-mauve">{text}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function ErrorState({ onRetry, message }: { onRetry?: () => void; message?: string }) {
  const { t } = useI18n();
  return (
    <div className="rounded-3xl border border-danger/20 bg-danger/5 p-6 text-center text-sm text-danger">
      <p>{message ?? t("common.error")}</p>
      {onRetry && (
        <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>
          {t("common.retry")}
        </Button>
      )}
    </div>
  );
}

export function Stars({ value, size = 16, onChange }: { value: number; size?: number; onChange?: (v: number) => void }) {
  return (
    <div className="flex gap-0.5" role={onChange ? "radiogroup" : "img"} aria-label={`${value}/5`}>
      {[1, 2, 3, 4, 5].map((i) => {
        const icon = <Star style={{ width: size, height: size }} className={i <= value ? "fill-pink text-pink" : "text-line"} />;
        return onChange ? (
          <button key={i} type="button" onClick={() => onChange(i)} aria-label={`${i}`} className="p-0.5 transition hover:scale-110">
            {icon}
          </button>
        ) : (
          <span key={i}>{icon}</span>
        );
      })}
    </div>
  );
}

export function Modal({ open, onClose, title, children, size = "md", footer }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; size?: "sm" | "md" | "lg" | "xl"; footer?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.__lenis?.stop();
    ref.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
      window.__lenis?.start();
    };
  }, [open, onClose]);
  if (!open) return null;
  const widths = { sm: "max-w-md", md: "max-w-xl", lg: "max-w-3xl", xl: "max-w-5xl" };
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true">
      <div className="absolute inset-0 animate-fade-in bg-ink/50 backdrop-blur-sm" onClick={onClose} />
      <div ref={ref} tabIndex={-1} className={clsx("relative flex max-h-[92vh] w-full animate-scale-in flex-col overflow-hidden rounded-t-3xl bg-white shadow-lift outline-none sm:rounded-3xl", widths[size])}>
        {title !== undefined && (
          <div className="flex items-center justify-between gap-4 border-b border-line px-6 py-4">
            <div className="font-display text-xl">{title}</div>
            <button onClick={onClose} className="rounded-full p-2 text-mauve transition hover:bg-sand hover:text-ink" aria-label="Close">
              <X className="size-5" />
            </button>
          </div>
        )}
        <div className="overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-3 border-t border-line bg-cream/60 px-6 py-4">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  children,
  confirmLabel,
  danger,
  loading,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  children?: ReactNode;
  confirmLabel?: string;
  danger?: boolean;
  loading?: boolean;
}) {
  const { t } = useI18n();
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button variant={danger ? "danger" : "primary"} onClick={onConfirm} loading={loading}>
            {confirmLabel ?? t("common.confirm")}
          </Button>
        </>
      }
    >
      <div className="text-sm leading-relaxed text-ink/80">{children}</div>
    </Modal>
  );
}

export function SectionHeading({ eyebrow, title, text, align = "center", light }: { eyebrow?: string; title: ReactNode; text?: string; align?: "center" | "left"; light?: boolean }) {
  return (
    <div className={clsx("reveal max-w-2xl", align === "center" && "mx-auto text-center")}>
      {eyebrow && (
        <p className={clsx("eyebrow mb-3 inline-flex items-center gap-2", light && "text-blush")}>
          <span className="text-pink">★</span>
          {eyebrow}
        </p>
      )}
      <h2 className={clsx("text-4xl leading-[1.05] sm:text-5xl", light ? "text-white" : "text-ink")}>{typeof title === "string" ? <RevealWords text={title} /> : title}</h2>
      {text && <p className={clsx("mt-4 text-base leading-relaxed sm:text-lg", light ? "text-blush/80" : "text-mauve")}>{text}</p>}
    </div>
  );
}

export function StarIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path d="M12 1.5l3.1 7.2 7.8.6-5.9 5.1 1.8 7.6L12 18l-6.8 4 1.8-7.6L1.1 9.3l7.8-.6z" fill="currentColor" />
    </svg>
  );
}

export function ServiceImage({ src, alt, className }: { src: string | null | undefined; alt: string; className?: string }) {
  return (
    <div className={clsx("relative overflow-hidden bg-plum", className)}>
      {src ? (
        <img src={src} alt={alt} loading="lazy" decoding="async" className="size-full object-cover transition duration-700 group-hover:scale-105" />
      ) : (
        <div className="flex size-full items-center justify-center text-pink">
          <StarIcon className="size-10" />
        </div>
      )}
    </div>
  );
}

export function Tabs<T extends string>({ value, onChange, items, className }: { value: T; onChange: (v: T) => void; items: { value: T; label: ReactNode; count?: number }[]; className?: string }) {
  return (
    <div className={clsx("-mx-1 flex gap-1 overflow-x-auto px-1 pb-1", className)} role="tablist">
      {items.map((it) => (
        <button
          key={it.value}
          role="tab"
          aria-selected={value === it.value}
          onClick={() => onChange(it.value)}
          className={clsx(
            "inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition",
            value === it.value ? "bg-ink text-white shadow-soft" : "bg-white text-ink/70 ring-1 ring-line hover:text-ink",
          )}
        >
          {it.label}
          {it.count != null && <span className={clsx("rounded-full px-1.5 text-xs", value === it.value ? "bg-pink text-ink" : "bg-sand")}>{it.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Instagram({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="2" y="2" width="20" height="20" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" />
    </svg>
  );
}
