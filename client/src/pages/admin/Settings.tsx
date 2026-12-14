import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { AdminTitle } from "../../components/admin/AdminLayout";
import { Badge, Button, Field, Input, PageLoader, Select, Tabs, Textarea, Toggle } from "../../components/ui";
import { api } from "../../lib/api";
import { dollars, onAdminError, toCents } from "../../lib/admin";
import { dateShort, time } from "../../lib/format";
import { useSettings } from "../../lib/hooks";

type S = Record<string, unknown> & {
  lateFeeTiers: { minutes: number; feeCents: number }[];
  depositType: "PERCENT" | "FIXED";
  depositValue: number;
};

function Section({ title, text, children }: { title: string; text?: string; children: ReactNode }) {
  return (
    <section className="card p-6 sm:p-8">
      <h2 className="text-2xl">{title}</h2>
      {text && <p className="mt-1 text-sm text-mauve">{text}</p>}
      <div className="mt-6">{children}</div>
    </section>
  );
}

function EmailLog() {
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ["admin", "emails"],
    queryFn: () => api.get<{ id: string; to: string; subject: string; status: string; error: string | null; createdAt: string; template: string }[]>("/admin/emails"),
  });
  const test = useMutation({
    mutationFn: () => api.post<{ status: string; to: string; error: string | null; smtpConfigured: boolean; from: string }>("/admin/emails/test"),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ["admin", "emails"] });
      if (r.status === "sent") toast.success(`Courriel test envoyé à ${r.to}. Vérifiez votre boîte (et les indésirables).`);
      else if (!r.smtpConfigured) toast.error("Aucun service d'envoi configuré (SMTP_HOST vide sur le serveur).");
      else toast.error(`Échec de l'envoi depuis ${r.from} : ${r.error ?? "erreur inconnue"}`, { duration: 15000 });
    },
    onError: onAdminError,
  });
  return (
    <Section title="Courriels envoyés" text="Les 100 derniers courriels automatiques. « skipped » = aucun service d'envoi configuré. Pour un échec, la raison est affichée sous la ligne.">
      <Button variant="outline" size="sm" className="mb-4" loading={test.isPending} onClick={() => test.mutate()}>
        Envoyer un courriel test (à moi)
      </Button>
      <div className="max-h-[480px] divide-y divide-line overflow-y-auto text-sm">
        {data?.map((e) => (
          <div key={e.id} className="py-2.5">
            <div className="flex flex-wrap items-center gap-3">
              <span className="w-32 text-mauve">
                {dateShort(e.createdAt, "fr")} {time(e.createdAt, "fr")}
              </span>
              <span className="min-w-0 flex-1 truncate">
                <span className="font-semibold">{e.subject}</span> <span className="text-mauve">→ {e.to}</span>
              </span>
              <Badge tone={e.status === "sent" ? "success" : e.status === "failed" ? "danger" : "neutral"}>{e.status}</Badge>
            </div>
            {e.error && <p className="mt-1 break-words rounded-xl bg-danger/5 px-3 py-2 font-mono text-xs text-danger">{e.error}</p>}
          </div>
        ))}
        {!data?.length && <p className="text-mauve">Aucun courriel.</p>}
      </div>
    </Section>
  );
}

export default function Settings() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["admin", "settings"], queryFn: () => api.get<S>("/admin/settings") });
  const [s, setS] = useState<S | null>(null);
  const [tab, setTab] = useState<"business" | "booking" | "payments" | "notifications">("business");
  useEffect(() => {
    if (data) setS(data);
  }, [data]);
  const save = useMutation({
    mutationFn: () => {
      const { id: _id, updatedAt: _u, ...rest } = s!;
      void _id;
      void _u;
      return api.put("/admin/settings", rest);
    },
    onSuccess: () => {
      toast.success("Paramètres enregistrés.");
      qc.invalidateQueries({ queryKey: ["admin", "settings"] });
      qc.invalidateQueries({ queryKey: ["settings"] });
    },
    onError: onAdminError,
  });
  if (isLoading || !s) return <PageLoader />;
  const str = (k: string) => (s[k] as string | null) ?? "";
  const num = (k: string) => String(s[k] ?? "");
  const set = (k: string, v: unknown) => setS({ ...s, [k]: v });
  const bool = (k: string) => Boolean(s[k]);

  return (
    <div className="pb-24">
      <AdminTitle title="Paramètres" subtitle="Tout ce qui s'affiche sur le site et s'applique aux réservations." />
      <Tabs
        className="mb-6"
        value={tab}
        onChange={setTab}
        items={[
          { value: "business", label: "Entreprise" },
          { value: "booking", label: "Réservations" },
          { value: "payments", label: "Paiements & politiques" },
          { value: "notifications", label: "Courriels" },
        ]}
      />
      <div className="space-y-6">
        {tab === "business" && (
          <>
            <Section title="Identité">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Nom de l'entreprise">
                  <Input value={str("businessName")} onChange={(e) => set("businessName", e.target.value)} />
                </Field>
                <Field label="Slogan">
                  <Input value={str("tagline")} onChange={(e) => set("tagline", e.target.value)} />
                </Field>
                <Field label="Téléphone">
                  <Input value={str("phone")} onChange={(e) => set("phone", e.target.value)} />
                </Field>
                <Field label="Courriel public" hint="Affiché sur le site et utilisé pour les réponses">
                  <Input type="email" value={str("email")} onChange={(e) => set("email", e.target.value)} placeholder="ex. bonjour@ashstyles.ca" />
                </Field>
              </div>
            </Section>
            <Section title="Adresse">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Adresse" className="sm:col-span-2">
                  <Input value={str("addressLine")} onChange={(e) => set("addressLine", e.target.value)} />
                </Field>
                <Field label="Ville">
                  <Input value={str("city")} onChange={(e) => set("city", e.target.value)} />
                </Field>
                <Field label="Province">
                  <Input value={str("province")} onChange={(e) => set("province", e.target.value)} />
                </Field>
                <Field label="Code postal">
                  <Input value={str("postalCode")} onChange={(e) => set("postalCode", e.target.value)} />
                </Field>
                <Field label="Fuseau horaire">
                  <Input value={str("timezone")} onChange={(e) => set("timezone", e.target.value)} />
                </Field>
              </div>
            </Section>
            <Section title="Réseaux sociaux" text="Liens complets commençant par https://">
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Instagram">
                  <Input value={str("instagramUrl")} onChange={(e) => set("instagramUrl", e.target.value)} placeholder="https://instagram.com/…" />
                </Field>
                <Field label="TikTok">
                  <Input value={str("tiktokUrl")} onChange={(e) => set("tiktokUrl", e.target.value)} placeholder="https://tiktok.com/@…" />
                </Field>
                <Field label="Facebook">
                  <Input value={str("facebookUrl")} onChange={(e) => set("facebookUrl", e.target.value)} />
                </Field>
              </div>
            </Section>
            <Section title="À propos">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Texte (FR)">
                  <Textarea rows={5} value={str("aboutFr")} onChange={(e) => set("aboutFr", e.target.value)} />
                </Field>
                <Field label="Texte (EN)">
                  <Textarea rows={5} value={str("aboutEn")} onChange={(e) => set("aboutEn", e.target.value)} />
                </Field>
              </div>
            </Section>
          </>
        )}

        {tab === "booking" && (
          <Section title="Règles de réservation">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Intervalle des créneaux (min)" hint="Ex. 30 = 9 h, 9 h 30, 10 h…">
                <Select value={num("slotIntervalMinutes")} onChange={(e) => set("slotIntervalMinutes", Number(e.target.value))}>
                  {[15, 30, 45, 60, 90, 120].map((v) => (
                    <option key={v} value={v}>
                      {v} min
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Préavis minimum (heures)" hint="Délai minimum avant un rendez-vous en ligne">
                <Input type="number" min={0} value={num("minNoticeHours")} onChange={(e) => set("minNoticeHours", Number(e.target.value))} />
              </Field>
              <Field label="Réservation jusqu'à (jours à l'avance)">
                <Input type="number" min={1} value={num("maxAdvanceDays")} onChange={(e) => set("maxAdvanceDays", Number(e.target.value))} />
              </Field>
              <Field label="Battement entre rendez-vous (min)" hint="Temps de nettoyage / pause">
                <Input type="number" min={0} step={5} value={num("bufferMinutes")} onChange={(e) => set("bufferMinutes", Number(e.target.value))} />
              </Field>
              <div className="sm:col-span-2">
                <Toggle label="Permettre aux clientes de déplacer leur rendez-vous en ligne" description="Seulement si c'est fait avant le délai d'annulation" checked={bool("allowSelfReschedule")} onChange={(v) => set("allowSelfReschedule", v)} />
              </div>
            </div>
          </Section>
        )}

        {tab === "payments" && (
          <>
            <Section title="Dépôt">
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Type de dépôt">
                  <Select value={s.depositType} onChange={(e) => setS({ ...s, depositType: e.target.value as "PERCENT" | "FIXED", depositValue: e.target.value === "PERCENT" ? 20 : 1000 })}>
                    <option value="FIXED">Montant fixe ($)</option>
                    <option value="PERCENT">Pourcentage du total (%)</option>
                  </Select>
                </Field>
                <Field label={s.depositType === "FIXED" ? "Montant ($)" : "Pourcentage (%)"}>
                  <Input
                    inputMode="decimal"
                    value={s.depositType === "FIXED" ? dollars(s.depositValue) : String(s.depositValue)}
                    onChange={(e) => set("depositValue", s.depositType === "FIXED" ? toCents(e.target.value) : Number(e.target.value) || 0)}
                  />
                </Field>
                <Field label="Devise">
                  <Input value={str("currency").toUpperCase()} onChange={(e) => set("currency", e.target.value.toLowerCase())} maxLength={3} />
                </Field>
                <div className="sm:col-span-3">
                  <Toggle label="Dépôt remboursable" description="Désactivé = les dépôts ne sont jamais remboursés (votre politique actuelle)" checked={bool("depositRefundable")} onChange={(v) => set("depositRefundable", v)} />
                  <Toggle label="Permettre de payer le montant complet en ligne" description="La cliente peut payer tout le rendez-vous à la réservation au lieu du dépôt" checked={bool("allowPayInFull")} onChange={(v) => set("allowPayInFull", v)} />
                  <Toggle label="Permettre de payer le solde en ligne" description="Bouton « Payer le solde » dans le lien de gestion du rendez-vous" checked={bool("allowOnlineBalance")} onChange={(v) => set("allowOnlineBalance", v)} />
                </div>
              </div>
            </Section>
            <StripeStatus />
            <Section title="Annulation et retards">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Délai d'annulation (heures)">
                  <Input type="number" min={0} value={num("cancellationHours")} onChange={(e) => set("cancellationHours", Number(e.target.value))} />
                </Field>
              </div>
              <p className="mt-6 mb-2 text-sm font-semibold">Frais de retard</p>
              <div className="space-y-2">
                {s.lateFeeTiers.map((tier, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <span className="text-sm text-mauve">Retard de</span>
                    <Input
                      type="number"
                      min={1}
                      className="h-10 w-24"
                      value={tier.minutes}
                      onChange={(e) => set("lateFeeTiers", s.lateFeeTiers.map((t, j) => (j === i ? { ...t, minutes: Number(e.target.value) } : t)))}
                    />
                    <span className="text-sm text-mauve">min et plus =</span>
                    <Input
                      inputMode="decimal"
                      className="h-10 w-24"
                      value={dollars(tier.feeCents)}
                      onChange={(e) => set("lateFeeTiers", s.lateFeeTiers.map((t, j) => (j === i ? { ...t, feeCents: toCents(e.target.value) } : t)))}
                    />
                    <span className="text-sm text-mauve">$</span>
                    <button onClick={() => set("lateFeeTiers", s.lateFeeTiers.filter((_, j) => j !== i))} className="rounded-full p-2 text-mauve hover:text-danger" aria-label="Supprimer">
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                ))}
                <Button size="sm" variant="ghost" onClick={() => set("lateFeeTiers", [...s.lateFeeTiers, { minutes: 15, feeCents: 500 }])}>
                  <Plus className="size-4" /> Ajouter un palier
                </Button>
              </div>
            </Section>
            <Section title="Autres politiques" text="Une politique par ligne. Affichées sur le site, à la réservation et dans les courriels.">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Français">
                  <Textarea rows={4} value={str("policyFr")} onChange={(e) => set("policyFr", e.target.value)} />
                </Field>
                <Field label="English">
                  <Textarea rows={4} value={str("policyEn")} onChange={(e) => set("policyEn", e.target.value)} />
                </Field>
              </div>
            </Section>
            <Section title="Taxes (TPS / TVQ)" text="À activer seulement si l'entreprise est inscrite aux fichiers de taxes (obligatoire au-delà de 30 000 $ de revenus par année).">
              <Toggle label="Facturer les taxes" checked={bool("taxesEnabled")} onChange={(v) => set("taxesEnabled", v)} />
              {bool("taxesEnabled") && (
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <Field label="TPS (%)">
                    <Input inputMode="decimal" value={num("gstRatePercent")} onChange={(e) => set("gstRatePercent", Number(e.target.value))} />
                  </Field>
                  <Field label="TVQ (%)">
                    <Input inputMode="decimal" value={num("qstRatePercent")} onChange={(e) => set("qstRatePercent", Number(e.target.value))} />
                  </Field>
                  <Field label="N° de TPS">
                    <Input value={str("gstNumber")} onChange={(e) => set("gstNumber", e.target.value)} />
                  </Field>
                  <Field label="N° de TVQ">
                    <Input value={str("qstNumber")} onChange={(e) => set("qstNumber", e.target.value)} />
                  </Field>
                </div>
              )}
            </Section>
            <Section title="Carte fidélité">
              <Toggle label="Programme de fidélité actif" checked={bool("loyaltyEnabled")} onChange={(v) => set("loyaltyEnabled", v)} />
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field label="Étampes requises">
                  <Input type="number" min={1} value={num("loyaltyStampsRequired")} onChange={(e) => set("loyaltyStampsRequired", Number(e.target.value))} />
                </Field>
                <Field label="Rabais de la récompense (%)">
                  <Input type="number" min={1} max={100} value={num("loyaltyRewardPercent")} onChange={(e) => set("loyaltyRewardPercent", Number(e.target.value))} />
                </Field>
              </div>
            </Section>
          </>
        )}

        {tab === "notifications" && (
          <>
            <Section title="Courriels automatiques">
              <Toggle label="Confirmation de réservation" checked={bool("emailBookingConfirmation")} onChange={(v) => set("emailBookingConfirmation", v)} />
              <Toggle label="Rappels de rendez-vous" checked={bool("emailReminders")} onChange={(v) => set("emailReminders", v)} />
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field label="Envoyer le rappel (heures avant)">
                  <Input type="number" min={1} value={num("reminderHoursBefore")} onChange={(e) => set("reminderHoursBefore", Number(e.target.value))} />
                </Field>
                <Field label="M'aviser des nouvelles réservations à" hint="Laisser vide pour utiliser le courriel public">
                  <Input type="email" value={str("adminNotifyEmail")} onChange={(e) => set("adminNotifyEmail", e.target.value)} />
                </Field>
              </div>
            </Section>
            <EmailLog />
          </>
        )}
      </div>

      <div className="fixed right-0 bottom-0 left-0 z-30 border-t border-line bg-white/90 backdrop-blur lg:left-64">
        <div className="mx-auto flex max-w-7xl justify-end px-5 py-3 sm:px-8">
          <Button onClick={() => save.mutate()} loading={save.isPending} size="lg">
            Enregistrer les paramètres
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Read-only: Stripe is configured with keys in server/.env, never from the browser. */
function StripeStatus() {
  const { data } = useSettings();
  const on = !!data?.payments.onlineEnabled;
  const webhook = `${window.location.origin}/api/stripe/webhook`;
  return (
    <Section title="Paiement en ligne (Stripe)">
      <div className="space-y-3 text-sm">
        <p className="flex items-center gap-2">
          État : {on ? <Badge tone="success">Activé</Badge> : <Badge tone="warning">Non configuré</Badge>}
        </p>
        {on ? (
          <p className="text-ink/80">Les clientes paient le dépôt par carte à la réservation. Les paiements, reçus et remboursements se synchronisent automatiquement avec Stripe.</p>
        ) : (
          <p className="text-ink/80">
            Ajoutez <code className="rounded bg-sand px-1.5 py-0.5">STRIPE_SECRET_KEY</code> et <code className="rounded bg-sand px-1.5 py-0.5">STRIPE_WEBHOOK_SECRET</code> dans <code className="rounded bg-sand px-1.5 py-0.5">server/.env</code>, puis redémarrez le serveur. En attendant, les réservations restent en attente du dépôt (Interac ou en personne).
          </p>
        )}
        <p className="text-ink/80">
          Adresse du webhook à créer dans Stripe : <code className="rounded bg-sand px-1.5 py-0.5 break-all">{webhook}</code>
        </p>
      </div>
    </Section>
  );
}
