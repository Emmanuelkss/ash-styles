import { useMutation } from "@tanstack/react-query";
import { CheckCircle2, XCircle } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Button, Checkbox, Field, Input, PageLoader } from "../components/ui";
import { useI18n } from "../i18n";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../lib/auth";
import { usePageTitle } from "../lib/hooks";

function AuthShell({ title, text, children }: { title: string; text?: string; children: ReactNode }) {
  return (
    <div className="grid min-h-[calc(100vh-72px)] lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-ink lg:block">
        <img src="/placeholders/island-twists.svg" alt="" className="absolute inset-0 size-full object-cover opacity-60" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/40 to-transparent" />
        <img src="/brand/logo.png" alt="Ash Styles" className="absolute bottom-12 left-12 h-24 w-auto" />
      </div>
      <div className="flex items-center justify-center px-5 py-14">
        <div className="w-full max-w-md animate-fade-up">
          <h1 className="text-4xl">{title}</h1>
          {text && <p className="mt-3 text-mauve">{text}</p>}
          <div className="mt-8">{children}</div>
        </div>
      </div>
    </div>
  );
}

function useFieldErrors() {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const handle = (e: unknown) => {
    if (e instanceof ApiError) {
      setErrors(e.fields ?? {});
      toast.error(e.message);
    } else toast.error(String(e));
  };
  return { errors, setErrors, handle };
}

export function Login() {
  const { t } = useI18n();
  usePageTitle(t("nav.login"));
  const { me, refresh } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get("next");
  const [form, setForm] = useState({ email: "", password: "" });
  const { errors, handle } = useFieldErrors();
  const m = useMutation({
    mutationFn: () => api.post<{ role: string }>("/auth/login", form),
    onSuccess: async (u) => {
      await refresh();
      navigate(next && next.startsWith("/") ? next : u.role === "ADMIN" ? "/admin" : "/account", { replace: true });
    },
    onError: handle,
  });
  if (me && !m.isPending && !m.isSuccess) return <Navigate to={me.role === "ADMIN" ? "/admin" : "/account"} replace />;
  const demo = import.meta.env.VITE_DEMO_MODE === "true";
  return (
    <AuthShell title={t("auth.loginTitle")} text={t("auth.loginText")}>
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          m.mutate();
        }}
        className="space-y-4"
      >
        <Field label={t("auth.email")} error={errors.email}>
          <Input type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
        </Field>
        <Field label={t("auth.password")} error={errors.password}>
          <Input type="password" autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
        </Field>
        <div className="text-right">
          <Link to="/forgot-password" className="text-sm font-semibold text-mauve hover:text-ink">
            {t("auth.forgot")}
          </Link>
        </div>
        <Button type="submit" size="lg" className="w-full" loading={m.isPending}>
          {t("auth.login")}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-mauve">
        {t("auth.noAccount")}{" "}
        <Link to="/register" className="font-semibold text-ink underline underline-offset-2">
          {t("auth.register")}
        </Link>
      </p>
      {demo && (
        <div className="mt-8 rounded-2xl bg-blush-soft p-4 text-sm">
          <p className="mb-2 font-semibold">{t("auth.demoAccounts")}</p>
          <button type="button" className="block text-left hover:underline" onClick={() => setForm({ email: "admin@ashstyles.demo", password: "AshStyles2026!" })}>
            Admin : admin@ashstyles.demo / AshStyles2026!
          </button>
          <button type="button" className="mt-1 block text-left hover:underline" onClick={() => setForm({ email: "maya.demo@example.com", password: "Cliente2026!" })}>
            Cliente : maya.demo@example.com / Cliente2026!
          </button>
        </div>
      )}
    </AuthShell>
  );
}

export function Register() {
  const { t, lang } = useI18n();
  usePageTitle(t("auth.registerTitle"));
  const { me, refresh } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ fullName: "", email: "", phone: "", password: "", marketingOptIn: false });
  const { errors, handle } = useFieldErrors();
  const m = useMutation({
    mutationFn: () => api.post("/auth/register", { ...form, locale: lang }),
    onSuccess: async () => {
      await refresh();
      navigate("/account", { replace: true });
    },
    onError: handle,
  });
  if (me && !m.isPending && !m.isSuccess) return <Navigate to="/account" replace />;
  const set = (k: "fullName" | "email" | "phone" | "password") => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });
  return (
    <AuthShell title={t("auth.registerTitle")} text={t("auth.registerText")}>
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          m.mutate();
        }}
        className="space-y-4"
      >
        <Field label={t("booking.fullName")} error={errors.fullName} required>
          <Input autoComplete="name" value={form.fullName} onChange={set("fullName")} required />
        </Field>
        <Field label={t("auth.email")} error={errors.email} required>
          <Input type="email" autoComplete="email" value={form.email} onChange={set("email")} required />
        </Field>
        <Field label={t("booking.phone")} error={errors.phone} required>
          <Input type="tel" autoComplete="tel" value={form.phone} onChange={set("phone")} required />
        </Field>
        <Field label={t("auth.password")} error={errors.password} hint={t("auth.passwordHint")} required>
          <Input type="password" autoComplete="new-password" value={form.password} onChange={set("password")} required minLength={8} />
        </Field>
        <Checkbox checked={form.marketingOptIn} onChange={(v) => setForm({ ...form, marketingOptIn: v })}>
          {t("booking.marketing")}
        </Checkbox>
        <Button type="submit" size="lg" className="w-full" loading={m.isPending}>
          {t("auth.register")}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-mauve">
        {t("auth.haveAccount")}{" "}
        <Link to="/login" className="font-semibold text-ink underline underline-offset-2">
          {t("auth.login")}
        </Link>
      </p>
    </AuthShell>
  );
}

export function ForgotPassword() {
  const { t, lang } = useI18n();
  usePageTitle(t("auth.forgotTitle"));
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const m = useMutation({ mutationFn: () => api.post("/auth/forgot-password", { email, locale: lang }), onSuccess: () => setSent(true), onError: (e) => toast.error((e as Error).message) });
  return (
    <AuthShell title={t("auth.forgotTitle")} text={t("auth.forgotText")}>
      {sent ? (
        <p className="rounded-2xl bg-success/10 p-5 text-success">{t("auth.linkSent")}</p>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            m.mutate();
          }}
          className="space-y-4"
        >
          <Field label={t("auth.email")}>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </Field>
          <Button type="submit" size="lg" className="w-full" loading={m.isPending}>
            {t("auth.sendLink")}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}

export function ResetPassword() {
  const { t } = useI18n();
  usePageTitle(t("auth.resetTitle"));
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const { errors, handle } = useFieldErrors();
  const m = useMutation({
    mutationFn: () => api.post("/auth/reset-password", { token: params.get("token") ?? "", password }),
    onSuccess: () => {
      toast.success(t("auth.resetDone"));
      navigate("/login");
    },
    onError: handle,
  });
  return (
    <AuthShell title={t("auth.resetTitle")}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          m.mutate();
        }}
        className="space-y-4"
      >
        <Field label={t("auth.newPassword")} hint={t("auth.passwordHint")} error={errors.password}>
          <Input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
        </Field>
        <Button type="submit" size="lg" className="w-full" loading={m.isPending}>
          {t("common.save")}
        </Button>
      </form>
    </AuthShell>
  );
}

export function VerifyEmail() {
  const { t } = useI18n();
  usePageTitle(t("auth.verifyTitle"));
  const [params] = useSearchParams();
  const { refresh } = useAuth();
  const [state, setState] = useState<"loading" | "ok" | "bad">("loading");
  const once = useRef(false);
  useEffect(() => {
    if (once.current) return;
    once.current = true;
    api
      .post("/auth/verify-email", { token: params.get("token") ?? "" })
      .then(async () => {
        setState("ok");
        await refresh();
      })
      .catch(() => setState("bad"));
  }, [params, refresh]);
  if (state === "loading") return <PageLoader />;
  return (
    <AuthShell title={t("auth.verifyTitle")}>
      <div className={`flex items-center gap-3 rounded-2xl p-5 ${state === "ok" ? "bg-success/10 text-success" : "bg-danger/10 text-danger"}`}>
        {state === "ok" ? <CheckCircle2 className="size-6" /> : <XCircle className="size-6" />}
        {state === "ok" ? t("auth.verifyOk") : t("auth.verifyBad")}
      </div>
      <Link to="/account" className="mt-6 inline-block font-semibold underline underline-offset-2">
        {t("nav.account")}
      </Link>
    </AuthShell>
  );
}

export function Unsubscribe() {
  const { t } = useI18n();
  const [params] = useSearchParams();
  const [done, setDone] = useState(false);
  const once = useRef(false);
  useEffect(() => {
    if (once.current) return;
    once.current = true;
    api.post("/newsletter/unsubscribe", { token: params.get("token") ?? "" }).finally(() => setDone(true));
  }, [params]);
  return <AuthShell title={t("unsubscribe.title")}>{done ? <p className="rounded-2xl bg-sand p-5">{t("unsubscribe.done")}</p> : <PageLoader />}</AuthShell>;
}
