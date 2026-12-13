import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Download, EyeOff, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { AdminTitle } from "../../components/admin/AdminLayout";
import { Badge, Button, ConfirmDialog, EmptyState, Field, Input, Modal, PageLoader, Select, Stars, Textarea, Toggle } from "../../components/ui";
import { api } from "../../lib/api";
import { dollars, onAdminError, toCents } from "../../lib/admin";
import { dateShort, money } from "../../lib/format";
import type { Promotion, Review } from "../../lib/types";

// ---------------- Promotions ----------------
function PromoEditor({ promo, onClose }: { promo: Promotion | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [d, setD] = useState({
    code: promo?.code ?? "",
    titleFr: promo?.titleFr ?? "",
    titleEn: promo?.titleEn ?? "",
    descriptionFr: promo?.descriptionFr ?? "",
    descriptionEn: promo?.descriptionEn ?? "",
    discountType: promo?.discountType ?? "PERCENT",
    value: promo ? (promo.discountType === "PERCENT" ? String(promo.discountValue) : dollars(promo.discountValue)) : "10",
    minSubtotal: promo?.minSubtotalCents ? dollars(promo.minSubtotalCents) : "",
    startsAt: promo?.startsAt?.slice(0, 10) ?? "",
    endsAt: promo?.endsAt?.slice(0, 10) ?? "",
    maxRedemptions: promo?.maxRedemptions ? String(promo.maxRedemptions) : "",
    showBanner: promo?.showBanner ?? true,
    active: promo?.active ?? true,
  });
  const save = useMutation({
    mutationFn: () => {
      const body = {
        code: d.code.trim() || null,
        titleFr: d.titleFr,
        titleEn: d.titleEn || d.titleFr,
        descriptionFr: d.descriptionFr || null,
        descriptionEn: d.descriptionEn || d.descriptionFr || null,
        discountType: d.discountType,
        discountValue: d.discountType === "PERCENT" ? Number(d.value) : toCents(d.value),
        minSubtotalCents: d.minSubtotal ? toCents(d.minSubtotal) : 0,
        startsAt: d.startsAt ? new Date(`${d.startsAt}T00:00:00`).toISOString() : null,
        endsAt: d.endsAt ? new Date(`${d.endsAt}T23:59:59`).toISOString() : null,
        maxRedemptions: d.maxRedemptions ? Number(d.maxRedemptions) : null,
        showBanner: d.showBanner,
        active: d.active,
      };
      return promo ? api.put(`/admin/promotions/${promo.id}`, body) : api.post("/admin/promotions", body);
    },
    onSuccess: () => {
      toast.success("Promotion enregistrée.");
      qc.invalidateQueries({ queryKey: ["admin", "promotions"] });
      qc.invalidateQueries({ queryKey: ["promotions"] });
      onClose();
    },
    onError: onAdminError,
  });
  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={promo ? "Modifier la promotion" : "Nouvelle promotion"}
      footer={
        <Button onClick={() => save.mutate()} loading={save.isPending} disabled={!d.titleFr}>
          Enregistrer
        </Button>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Titre (FR)">
          <Input value={d.titleFr} onChange={(e) => setD({ ...d, titleFr: e.target.value })} placeholder="10 % sur votre première visite" />
        </Field>
        <Field label="Titre (EN)">
          <Input value={d.titleEn} onChange={(e) => setD({ ...d, titleEn: e.target.value })} />
        </Field>
        <Field label="Description (FR)">
          <Textarea rows={2} value={d.descriptionFr} onChange={(e) => setD({ ...d, descriptionFr: e.target.value })} />
        </Field>
        <Field label="Description (EN)">
          <Textarea rows={2} value={d.descriptionEn} onChange={(e) => setD({ ...d, descriptionEn: e.target.value })} />
        </Field>
        <Field label="Code promo" hint="Laisser vide pour une simple bannière sans code">
          <Input value={d.code} onChange={(e) => setD({ ...d, code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, "") })} placeholder="BIENVENUE10" />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Type">
            <Select value={d.discountType} onChange={(e) => setD({ ...d, discountType: e.target.value as "PERCENT" | "FIXED" })}>
              <option value="PERCENT">%</option>
              <option value="FIXED">$</option>
            </Select>
          </Field>
          <Field label="Valeur">
            <Input inputMode="decimal" value={d.value} onChange={(e) => setD({ ...d, value: e.target.value })} />
          </Field>
        </div>
        <Field label="Début">
          <Input type="date" value={d.startsAt} onChange={(e) => setD({ ...d, startsAt: e.target.value })} />
        </Field>
        <Field label="Fin">
          <Input type="date" value={d.endsAt} onChange={(e) => setD({ ...d, endsAt: e.target.value })} />
        </Field>
        <Field label="Minimum d'achat ($)">
          <Input inputMode="decimal" value={d.minSubtotal} onChange={(e) => setD({ ...d, minSubtotal: e.target.value })} />
        </Field>
        <Field label="Utilisations max">
          <Input type="number" min={1} value={d.maxRedemptions} onChange={(e) => setD({ ...d, maxRedemptions: e.target.value })} placeholder="Illimité" />
        </Field>
        <div className="sm:col-span-2">
          <Toggle label="Afficher en bannière sur le site" checked={d.showBanner} onChange={(v) => setD({ ...d, showBanner: v })} />
          <Toggle label="Active" checked={d.active} onChange={(v) => setD({ ...d, active: v })} />
        </div>
      </div>
    </Modal>
  );
}

export function Promotions() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Promotion | null | "new">(null);
  const [deleting, setDeleting] = useState<Promotion | null>(null);
  const { data, isLoading } = useQuery({ queryKey: ["admin", "promotions"], queryFn: () => api.get<Promotion[]>("/admin/promotions") });
  const del = useMutation({
    mutationFn: (id: string) => api.del(`/admin/promotions/${id}`),
    onSuccess: () => {
      toast.success("Promotion retirée.");
      setDeleting(null);
      qc.invalidateQueries({ queryKey: ["admin", "promotions"] });
      qc.invalidateQueries({ queryKey: ["promotions"] });
    },
    onError: onAdminError,
  });
  return (
    <div>
      <AdminTitle
        title="Promotions"
        subtitle="Codes promo, bannières et offres spéciales."
        actions={
          <Button variant="pink" onClick={() => setEditing("new")}>
            <Plus className="size-4" /> Nouvelle promotion
          </Button>
        }
      />
      {isLoading ? (
        <PageLoader />
      ) : !data?.length ? (
        <EmptyState title="Aucune promotion" text="Créez un code promo ou une bannière pour attirer de nouvelles clientes." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.map((p) => {
            const expired = p.endsAt && new Date(p.endsAt) < new Date();
            return (
              <div key={p.id} className="card flex gap-4 p-5">
                <div className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-ink font-display text-lg text-pink">
                  {p.discountType === "PERCENT" ? `${p.discountValue}%` : money(p.discountValue, "fr")}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{p.titleFr}</p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {p.code && <Badge tone="ink">{p.code}</Badge>}
                    {p.active && !expired ? <Badge tone="success">Active</Badge> : <Badge>{expired ? "Expirée" : "Inactive"}</Badge>}
                    {p.showBanner && <Badge tone="pink">Bannière</Badge>}
                  </div>
                  <p className="mt-2 text-xs text-mauve">
                    {p.redemptions ?? 0} utilisation(s){p.maxRedemptions ? ` / ${p.maxRedemptions}` : ""}
                    {p.endsAt && ` · jusqu'au ${dateShort(p.endsAt, "fr")}`}
                  </p>
                </div>
                <div className="flex flex-col gap-1">
                  <button onClick={() => setEditing(p)} className="rounded-full p-2 hover:bg-sand" title="Modifier">
                    <Pencil className="size-4" />
                  </button>
                  <button onClick={() => setDeleting(p)} className="rounded-full p-2 text-mauve hover:bg-danger/10 hover:text-danger" title="Supprimer">
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {editing && <PromoEditor promo={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} danger title="Retirer cette promotion?" loading={del.isPending} onConfirm={() => deleting && del.mutate(deleting.id)}>
        Si le code a déjà été utilisé, il sera désactivé (pour garder l'historique) plutôt que supprimé.
      </ConfirmDialog>
    </div>
  );
}

// ---------------- Reviews ----------------
export function Reviews() {
  const qc = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ authorName: "", rating: 5, comment: "" });
  const { data, isLoading } = useQuery({ queryKey: ["admin", "reviews"], queryFn: () => api.get<Review[]>("/admin/reviews") });
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["admin", "reviews"] });
    qc.invalidateQueries({ queryKey: ["reviews"] });
  };
  const patch = useMutation({ mutationFn: ({ id, body }: { id: string; body: Record<string, boolean> }) => api.patch(`/admin/reviews/${id}`, body), onSuccess: invalidate, onError: onAdminError });
  const del = useMutation({ mutationFn: (id: string) => api.del(`/admin/reviews/${id}`), onSuccess: () => (toast.success("Avis supprimé."), invalidate()), onError: onAdminError });
  const add = useMutation({
    mutationFn: () => api.post("/admin/reviews", form),
    onSuccess: () => {
      toast.success("Avis ajouté.");
      setAdding(false);
      setForm({ authorName: "", rating: 5, comment: "" });
      invalidate();
    },
    onError: onAdminError,
  });
  return (
    <div>
      <AdminTitle
        title="Avis clients"
        subtitle="Approuvez les avis laissés après un rendez-vous et choisissez ceux à mettre en avant."
        actions={
          <Button variant="outline" onClick={() => setAdding(true)}>
            <Plus className="size-4" /> Ajouter un avis reçu ailleurs
          </Button>
        }
      />
      {isLoading ? (
        <PageLoader />
      ) : !data?.length ? (
        <EmptyState title="Aucun avis pour l'instant" />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.map((r) => (
            <div key={r.id} className={`card p-5 ${!r.approved ? "ring-2 ring-warning/40" : ""}`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">{r.authorName}</p>
                  <Stars value={r.rating} size={14} />
                </div>
                <div className="flex gap-1.5">
                  {!r.approved ? <Badge tone="warning">À approuver</Badge> : <Badge tone="success">Publié</Badge>}
                  {r.featured && <Badge tone="pink">En vedette</Badge>}
                </div>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-ink/80">« {r.comment} »</p>
              <p className="mt-2 text-xs text-mauve">
                {dateShort(r.createdAt, "fr")} {r.appointment && `· ${r.appointment.serviceNameFr} (${r.appointment.reference})`}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {!r.approved ? (
                  <Button size="sm" onClick={() => patch.mutate({ id: r.id, body: { approved: true } })}>
                    <Check className="size-4" /> Approuver
                  </Button>
                ) : (
                  <Button size="sm" variant="outline" onClick={() => patch.mutate({ id: r.id, body: { approved: false } })}>
                    <EyeOff className="size-4" /> Masquer
                  </Button>
                )}
                <Button size="sm" variant="outline" onClick={() => patch.mutate({ id: r.id, body: { featured: !r.featured } })}>
                  <Star className="size-4" /> {r.featured ? "Retirer de la vedette" : "Mettre en vedette"}
                </Button>
                <Button size="sm" variant="ghost" className="text-danger" onClick={() => del.mutate(r.id)}>
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
      <Modal
        open={adding}
        onClose={() => setAdding(false)}
        title="Ajouter un avis"
        footer={
          <Button onClick={() => add.mutate()} loading={add.isPending} disabled={!form.authorName || form.comment.length < 3}>
            Ajouter
          </Button>
        }
      >
        <p className="mb-4 text-sm text-mauve">Pour un vrai avis reçu par Instagram, Google ou message. N'inventez pas d'avis.</p>
        <div className="space-y-3">
          <Field label="Nom">
            <Input value={form.authorName} onChange={(e) => setForm({ ...form, authorName: e.target.value })} />
          </Field>
          <Field label="Note">
            <Stars value={form.rating} size={26} onChange={(v) => setForm({ ...form, rating: v })} />
          </Field>
          <Field label="Commentaire">
            <Textarea value={form.comment} onChange={(e) => setForm({ ...form, comment: e.target.value })} />
          </Field>
        </div>
      </Modal>
    </div>
  );
}

// ---------------- Newsletter ----------------
export function Newsletter() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["admin", "newsletter"], queryFn: () => api.get<{ id: string; email: string; locale: string; createdAt: string }[]>("/admin/newsletter") });
  const del = useMutation({ mutationFn: (id: string) => api.del(`/admin/newsletter/${id}`), onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "newsletter"] }), onError: onAdminError });
  return (
    <div>
      <AdminTitle
        title="Infolettre"
        subtitle="Personnes inscrites à vos promotions. Exportez la liste vers votre outil d'envoi (Mailchimp, Brevo…)."
        actions={
          <a href="/api/admin/newsletter?format=csv" className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-6 font-semibold text-white">
            <Download className="size-4" /> Exporter CSV
          </a>
        }
      />
      {isLoading ? (
        <PageLoader />
      ) : !data?.length ? (
        <EmptyState title="Aucune inscription pour l'instant" />
      ) : (
        <div className="card divide-y divide-line">
          {data.map((s) => (
            <div key={s.id} className="flex items-center gap-4 px-5 py-3 text-sm">
              <span className="flex-1 font-semibold">{s.email}</span>
              <Badge>{s.locale.toUpperCase()}</Badge>
              <span className="w-28 text-mauve">{dateShort(s.createdAt, "fr")}</span>
              <button onClick={() => del.mutate(s.id)} className="rounded-full p-2 text-mauve hover:bg-danger/10 hover:text-danger" aria-label="Retirer">
                <Trash2 className="size-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
