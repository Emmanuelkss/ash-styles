import { TipButton } from "../../components/ui/primitives";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { ArrowDown, ArrowUp, Eye, EyeOff, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { AdminTitle } from "../../components/admin/AdminLayout";
import { ImageUpload } from "../../components/admin/ImageUpload";
import { Badge, Button, ConfirmDialog, EmptyState, Field, Input, Modal, PageLoader, Select, ServiceImage, Tabs, Textarea, Toggle } from "../../components/ui";
import { api } from "../../lib/api";
import { dollars, onAdminError, toCents } from "../../lib/admin";
import { duration, money } from "../../lib/format";
import type { Category, Service } from "../../lib/types";

const slugify = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

interface OptionDraft {
  id?: string;
  nameFr: string;
  nameEn: string;
  price: string;
  minutes: string;
  active: boolean;
}
interface GroupDraft {
  id?: string;
  kind: "VARIATION" | "LENGTH" | "ADDON";
  nameFr: string;
  nameEn: string;
  required: boolean;
  options: OptionDraft[];
}
interface Draft {
  id?: string;
  categoryId: string;
  slug: string;
  nameFr: string;
  nameEn: string;
  descriptionFr: string;
  descriptionEn: string;
  whatToBringFr: string;
  whatToBringEn: string;
  price: string;
  minutes: string;
  imageUrl: string | null;
  featured: boolean;
  isNew: boolean;
  active: boolean;
  groups: GroupDraft[];
}

const KIND_LABEL = { VARIATION: "Variante (ex. taille) — remplace le prix", LENGTH: "Longueur — ajoute au prix", ADDON: "Extras — choix multiples" };

function toDraft(s: Service | null, categoryId: string): Draft {
  if (!s)
    return {
      categoryId,
      slug: "",
      nameFr: "",
      nameEn: "",
      descriptionFr: "",
      descriptionEn: "",
      whatToBringFr: "",
      whatToBringEn: "",
      price: "",
      minutes: "120",
      imageUrl: null,
      featured: false,
      isNew: false,
      active: true,
      groups: [],
    };
  return {
    id: s.id,
    categoryId: s.categoryId,
    slug: s.slug,
    nameFr: s.nameFr,
    nameEn: s.nameEn,
    descriptionFr: s.descriptionFr,
    descriptionEn: s.descriptionEn,
    whatToBringFr: s.whatToBringFr ?? "",
    whatToBringEn: s.whatToBringEn ?? "",
    price: dollars(s.basePriceCents),
    minutes: String(s.durationMinutes),
    imageUrl: s.imageUrl,
    featured: s.featured,
    isNew: s.isNew,
    active: s.active,
    groups: s.optionGroups.map((g) => ({
      id: g.id,
      kind: g.kind,
      nameFr: g.nameFr,
      nameEn: g.nameEn,
      required: g.required,
      options: g.options.map((o) => ({
        id: o.id,
        nameFr: o.nameFr,
        nameEn: o.nameEn,
        price: dollars(g.kind === "VARIATION" ? (o.priceCents ?? s.basePriceCents) : o.priceDeltaCents),
        minutes: String(s.durationMinutes + o.durationDeltaMinutes),
        active: o.active,
      })),
    })),
  };
}

function ServiceEditor({ service, categories, onClose }: { service: Service | null; categories: Category[]; onClose: () => void }) {
  const qc = useQueryClient();
  const [d, setD] = useState<Draft>(() => toDraft(service, categories[0]?.id ?? ""));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));
  const setGroup = (i: number, g: Partial<GroupDraft>) => setD((x) => ({ ...x, groups: x.groups.map((y, j) => (j === i ? { ...y, ...g } : y)) }));
  const setOpt = (gi: number, oi: number, o: Partial<OptionDraft>) =>
    setD((x) => ({ ...x, groups: x.groups.map((g, j) => (j === gi ? { ...g, options: g.options.map((y, k) => (k === oi ? { ...y, ...o } : y)) } : g)) }));

  const save = useMutation({
    mutationFn: () => {
      const base = Number(d.minutes) || 0;
      const body = {
        categoryId: d.categoryId,
        slug: d.slug || slugify(d.nameFr),
        nameFr: d.nameFr,
        nameEn: d.nameEn || d.nameFr,
        descriptionFr: d.descriptionFr,
        descriptionEn: d.descriptionEn || d.descriptionFr,
        whatToBringFr: d.whatToBringFr || null,
        whatToBringEn: d.whatToBringEn || d.whatToBringFr || null,
        basePriceCents: toCents(d.price),
        durationMinutes: base,
        imageUrl: d.imageUrl,
        featured: d.featured,
        isNew: d.isNew,
        active: d.active,
        optionGroups: d.groups.map((g) => ({
          id: g.id,
          kind: g.kind,
          nameFr: g.nameFr,
          nameEn: g.nameEn || g.nameFr,
          required: g.kind === "ADDON" ? false : g.required,
          options: g.options.map((o) => ({
            id: o.id,
            nameFr: o.nameFr,
            nameEn: o.nameEn || o.nameFr,
            priceCents: g.kind === "VARIATION" ? toCents(o.price) : null,
            priceDeltaCents: g.kind === "VARIATION" ? 0 : toCents(o.price),
            durationDeltaMinutes: (Number(o.minutes) || base) - base,
            active: o.active,
          })),
        })),
      };
      return d.id ? api.put(`/admin/services/${d.id}`, body) : api.post("/admin/services", body);
    },
    onSuccess: () => {
      toast.success("Service enregistré.");
      qc.invalidateQueries({ queryKey: ["admin", "services"] });
      qc.invalidateQueries({ queryKey: ["categories"] });
      qc.invalidateQueries({ queryKey: ["services"] });
      onClose();
    },
    onError: (e) => {
      setErrors((e as { fields?: Record<string, string> }).fields ?? {});
      onAdminError(e);
    },
  });

  return (
    <Modal
      open
      onClose={onClose}
      size="xl"
      title={d.id ? `Modifier · ${d.nameFr}` : "Nouveau service"}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Annuler
          </Button>
          <Button onClick={() => save.mutate()} loading={save.isPending} disabled={!d.nameFr || !d.price || !d.categoryId}>
            Enregistrer
          </Button>
        </>
      }
    >
      <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
        <div>
          <ImageUpload value={d.imageUrl} onChange={(u) => set("imageUrl", u)} folder="services" />
          <div className="mt-4 space-y-1 rounded-2xl bg-sand/50 px-4 py-2">
            <Toggle label="Visible sur le site" checked={d.active} onChange={(v) => set("active", v)} />
            <Toggle label="En vedette (accueil)" checked={d.featured} onChange={(v) => set("featured", v)} />
            <Toggle label="Badge « Nouveau »" checked={d.isNew} onChange={(v) => set("isNew", v)} />
          </div>
        </div>
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nom (FR)" required error={errors.nameFr}>
              <Input value={d.nameFr} onChange={(e) => (set("nameFr", e.target.value), !d.id && set("slug", slugify(e.target.value)))} />
            </Field>
            <Field label="Nom (EN)">
              <Input value={d.nameEn} onChange={(e) => set("nameEn", e.target.value)} placeholder={d.nameFr} />
            </Field>
            <Field label="Catégorie" required>
              <Select value={d.categoryId} onChange={(e) => set("categoryId", e.target.value)}>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nameFr}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Adresse web (slug)" error={errors.slug} hint={`/services/${d.slug || slugify(d.nameFr)}`}>
              <Input value={d.slug} onChange={(e) => set("slug", slugify(e.target.value))} />
            </Field>
            <Field label="Prix de base ($)" required error={errors.basePriceCents}>
              <Input inputMode="decimal" value={d.price} onChange={(e) => set("price", e.target.value)} />
            </Field>
            <Field label="Durée estimée (minutes)" required hint={duration(Number(d.minutes) || 0, "fr")}>
              <Input type="number" min={15} step={15} value={d.minutes} onChange={(e) => set("minutes", e.target.value)} />
            </Field>
          </div>
          <Field label="Description (FR)">
            <Textarea rows={3} value={d.descriptionFr} onChange={(e) => set("descriptionFr", e.target.value)} />
          </Field>
          <Field label="Description (EN)">
            <Textarea rows={3} value={d.descriptionEn} onChange={(e) => set("descriptionEn", e.target.value)} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="À apporter (FR)" hint="Mèches, nombre de paquets…">
              <Textarea rows={2} value={d.whatToBringFr} onChange={(e) => set("whatToBringFr", e.target.value)} />
            </Field>
            <Field label="À apporter (EN)">
              <Textarea rows={2} value={d.whatToBringEn} onChange={(e) => set("whatToBringEn", e.target.value)} />
            </Field>
          </div>

          <div className="border-t border-line pt-4">
            <div className="mb-3 flex items-center justify-between">
              <p className="font-display text-xl">Options</p>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => set("groups", [...d.groups, { kind: "VARIATION", nameFr: "Taille", nameEn: "Size", required: true, options: [] }])}>
                  + Tailles
                </Button>
                <Button size="sm" variant="outline" onClick={() => set("groups", [...d.groups, { kind: "ADDON", nameFr: "Extras", nameEn: "Extras", required: false, options: [] }])}>
                  + Extras
                </Button>
              </div>
            </div>
            {d.groups.length === 0 && <p className="text-sm text-mauve">Aucune option. Ajoutez des tailles (petites, moyennes, grosses) ou des extras (perles, longueur…).</p>}
            <div className="space-y-4">
              {d.groups.map((g, gi) => (
                <div key={gi} className="rounded-3xl bg-sand/40 p-4 ring-1 ring-line">
                  <div className="grid gap-3 sm:grid-cols-[1fr_1fr_1.3fr_auto]">
                    <Input value={g.nameFr} onChange={(e) => setGroup(gi, { nameFr: e.target.value })} placeholder="Nom (FR)" />
                    <Input value={g.nameEn} onChange={(e) => setGroup(gi, { nameEn: e.target.value })} placeholder="Name (EN)" />
                    <Select value={g.kind} onChange={(e) => setGroup(gi, { kind: e.target.value as GroupDraft["kind"] })}>
                      {Object.entries(KIND_LABEL).map(([k, l]) => (
                        <option key={k} value={k}>
                          {l}
                        </option>
                      ))}
                    </Select>
                    <button onClick={() => set("groups", d.groups.filter((_, j) => j !== gi))} className="rounded-full p-3 text-danger hover:bg-danger/10" aria-label="Supprimer le groupe">
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                  {g.kind !== "ADDON" && (
                    <label className="mt-2 flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={g.required} onChange={(e) => setGroup(gi, { required: e.target.checked })} className="accent-ink" /> Choix obligatoire
                    </label>
                  )}
                  <div className="mt-3 space-y-2">
                    <div className="hidden grid-cols-[1fr_1fr_110px_110px_auto] gap-2 px-1 text-xs font-semibold text-mauve sm:grid">
                      <span>Option (FR)</span>
                      <span>Option (EN)</span>
                      <span>{g.kind === "VARIATION" ? "Prix ($)" : "+ Prix ($)"}</span>
                      <span>Durée (min)</span>
                      <span />
                    </div>
                    {g.options.map((o, oi) => (
                      <div key={oi} className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_110px_110px_auto]">
                        <Input value={o.nameFr} onChange={(e) => setOpt(gi, oi, { nameFr: e.target.value })} placeholder="Petites" />
                        <Input value={o.nameEn} onChange={(e) => setOpt(gi, oi, { nameEn: e.target.value })} placeholder="Small" />
                        <Input inputMode="decimal" value={o.price} onChange={(e) => setOpt(gi, oi, { price: e.target.value })} />
                        <Input type="number" step={15} value={o.minutes} onChange={(e) => setOpt(gi, oi, { minutes: e.target.value })} />
                        <button onClick={() => setGroup(gi, { options: g.options.filter((_, k) => k !== oi) })} className="rounded-full p-3 text-mauve hover:bg-danger/10 hover:text-danger" aria-label="Supprimer">
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    ))}
                    <Button size="sm" variant="ghost" onClick={() => setGroup(gi, { options: [...g.options, { nameFr: "", nameEn: "", price: g.kind === "VARIATION" ? d.price : "0", minutes: d.minutes, active: true }] })}>
                      <Plus className="size-4" /> Ajouter une option
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}

function CategoryEditor({ category, onClose }: { category: Category | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [d, setD] = useState({
    nameFr: category?.nameFr ?? "",
    nameEn: category?.nameEn ?? "",
    slug: category?.slug ?? "",
    descriptionFr: category?.descriptionFr ?? "",
    descriptionEn: category?.descriptionEn ?? "",
    audience: category?.audience ?? "",
    active: category?.active ?? true,
  });
  const save = useMutation({
    mutationFn: () => {
      const body = { ...d, slug: d.slug || slugify(d.nameFr), nameEn: d.nameEn || d.nameFr, audience: d.audience || null };
      return category ? api.put(`/admin/categories/${category.id}`, body) : api.post("/admin/categories", body);
    },
    onSuccess: () => {
      toast.success("Catégorie enregistrée.");
      qc.invalidateQueries({ queryKey: ["admin"] });
      qc.invalidateQueries({ queryKey: ["categories"] });
      onClose();
    },
    onError: onAdminError,
  });
  return (
    <Modal
      open
      onClose={onClose}
      title={category ? "Modifier la catégorie" : "Nouvelle catégorie"}
      footer={
        <Button onClick={() => save.mutate()} loading={save.isPending} disabled={!d.nameFr}>
          Enregistrer
        </Button>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nom (FR)">
          <Input value={d.nameFr} onChange={(e) => setD({ ...d, nameFr: e.target.value, slug: category ? d.slug : slugify(e.target.value) })} />
        </Field>
        <Field label="Nom (EN)">
          <Input value={d.nameEn} onChange={(e) => setD({ ...d, nameEn: e.target.value })} />
        </Field>
        <Field label="Slug">
          <Input value={d.slug} onChange={(e) => setD({ ...d, slug: slugify(e.target.value) })} />
        </Field>
        <Field label="Public (ex. Filles, Garçons)">
          <Input value={d.audience} onChange={(e) => setD({ ...d, audience: e.target.value })} />
        </Field>
        <Field label="Description (FR)" className="sm:col-span-2">
          <Textarea rows={2} value={d.descriptionFr} onChange={(e) => setD({ ...d, descriptionFr: e.target.value })} />
        </Field>
        <Field label="Description (EN)" className="sm:col-span-2">
          <Textarea rows={2} value={d.descriptionEn} onChange={(e) => setD({ ...d, descriptionEn: e.target.value })} />
        </Field>
        <div className="sm:col-span-2">
          <Toggle label="Visible sur le site" checked={d.active} onChange={(v) => setD({ ...d, active: v })} />
        </div>
      </div>
    </Modal>
  );
}

export default function Services() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<"services" | "categories">("services");
  const [editing, setEditing] = useState<Service | null | "new">(null);
  const [editingCat, setEditingCat] = useState<Category | null | "new">(null);
  const [deleting, setDeleting] = useState<Service | null>(null);
  const services = useQuery({ queryKey: ["admin", "services"], queryFn: () => api.get<Service[]>("/admin/services") });
  const categories = useQuery({ queryKey: ["admin", "categories"], queryFn: () => api.get<Category[]>("/admin/categories") });
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["admin"] });
    qc.invalidateQueries({ queryKey: ["categories"] });
    qc.invalidateQueries({ queryKey: ["services"] });
  };
  const patch = useMutation({ mutationFn: ({ id, body }: { id: string; body: Record<string, boolean> }) => api.patch(`/admin/services/${id}`, body), onSuccess: invalidate, onError: onAdminError });
  const reorder = useMutation({ mutationFn: ({ kind, ids }: { kind: "services" | "categories"; ids: string[] }) => api.post(`/admin/${kind}/reorder`, { ids }), onSuccess: invalidate, onError: onAdminError });
  const del = useMutation({
    mutationFn: (id: string) => api.del<{ archived: boolean }>(`/admin/services/${id}`),
    onSuccess: (r) => {
      toast.success(r.archived ? "Ce service a des rendez-vous : il a été masqué au lieu d'être supprimé." : "Service supprimé.");
      setDeleting(null);
      invalidate();
    },
    onError: onAdminError,
  });
  const delCat = useMutation({ mutationFn: (id: string) => api.del(`/admin/categories/${id}`), onSuccess: () => (toast.success("Catégorie supprimée."), invalidate()), onError: onAdminError });

  if (services.isLoading || categories.isLoading) return <PageLoader />;
  const cats = categories.data ?? [];
  const all = services.data ?? [];
  const move = <T extends { id: string }>(list: T[], i: number, dir: -1 | 1) => {
    const ids = list.map((x) => x.id);
    const j = i + dir;
    if (j < 0 || j >= ids.length) return null;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    return ids;
  };

  return (
    <div>
      <AdminTitle
        title="Services & prix"
        subtitle="Ajoutez, modifiez, réorganisez vos styles. Les changements sont visibles immédiatement."
        actions={
          tab === "services" ? (
            <Button variant="pink" onClick={() => setEditing("new")}>
              + Nouveau service
            </Button>
          ) : (
            <Button variant="pink" onClick={() => setEditingCat("new")}>
              + Nouvelle catégorie
            </Button>
          )
        }
      />
      <Tabs
        className="mb-6"
        value={tab}
        onChange={setTab}
        items={[
          { value: "services", label: "Services", count: all.length },
          { value: "categories", label: "Catégories", count: cats.length },
        ]}
      />
      {tab === "services" ? (
        <div className="space-y-8">
          {cats.map((c) => {
            const list = all.filter((s) => s.categoryId === c.id);
            return (
              <section key={c.id}>
                <p className="eyebrow mb-3">
                  {c.nameFr} {!c.active && <Badge>masquée</Badge>}
                </p>
                {list.length === 0 ? (
                  <p className="text-sm text-mauve">Aucun service.</p>
                ) : (
                  <div className="card divide-y divide-line">
                    {list.map((s, i) => {
                      const variation = s.optionGroups.find((g) => g.kind === "VARIATION");
                      return (
                        <div key={s.id} className={clsx("flex flex-wrap items-center gap-4 p-4", !s.active && "opacity-50")}>
                          <ServiceImage src={s.imageUrl} alt="" className="size-14 shrink-0 rounded-2xl" />
                          <div className="min-w-0 flex-1">
                            <p className="flex items-center gap-2 font-semibold">
                              {s.nameFr} {s.isNew && <Badge tone="pink">Nouveau</Badge>}
                            </p>
                            <p className="text-sm text-mauve">
                              {variation ? variation.options.map((o) => `${o.nameFr} ${money(o.priceCents ?? s.basePriceCents, "fr")}`).join(" · ") : money(s.basePriceCents, "fr")} ·{" "}
                              {duration(s.durationMinutes, "fr")}
                            </p>
                          </div>
                          <div className="flex items-center gap-1">
                            <TipButton title="Monter" onClick={() => { const ids = move(list, i, -1); if (ids) reorder.mutate({ kind: "services", ids }); }} className="rounded-full p-2 text-mauve hover:bg-sand disabled:opacity-30" disabled={i === 0}>
                              <ArrowUp className="size-4" />
                            </TipButton>
                            <TipButton title="Descendre" onClick={() => { const ids = move(list, i, 1); if (ids) reorder.mutate({ kind: "services", ids }); }} className="rounded-full p-2 text-mauve hover:bg-sand disabled:opacity-30" disabled={i === list.length - 1}>
                              <ArrowDown className="size-4" />
                            </TipButton>
                            <TipButton title={s.featured ? "Retirer de la vedette" : "Mettre en vedette"} onClick={() => patch.mutate({ id: s.id, body: { featured: !s.featured } })} className="rounded-full p-2 hover:bg-sand">
                              <Star className={clsx("size-4", s.featured ? "fill-pink text-pink" : "text-mauve")} />
                            </TipButton>
                            <TipButton title={s.active ? "Masquer" : "Afficher"} onClick={() => patch.mutate({ id: s.id, body: { active: !s.active } })} className="rounded-full p-2 text-mauve hover:bg-sand">
                              {s.active ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
                            </TipButton>
                            <TipButton title="Modifier" onClick={() => setEditing(s)} className="rounded-full p-2 text-ink hover:bg-sand">
                              <Pencil className="size-4" />
                            </TipButton>
                            <TipButton title="Supprimer" onClick={() => setDeleting(s)} className="rounded-full p-2 text-mauve hover:bg-danger/10 hover:text-danger">
                              <Trash2 className="size-4" />
                            </TipButton>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      ) : cats.length === 0 ? (
        <EmptyState title="Aucune catégorie" />
      ) : (
        <div className="card divide-y divide-line">
          {cats.map((c, i) => (
            <div key={c.id} className="flex items-center gap-4 p-4">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">
                  {c.nameFr} <span className="font-normal text-mauve">/ {c.nameEn}</span> {!c.active && <Badge>masquée</Badge>}
                </p>
                <p className="text-sm text-mauve">
                  {c._count?.services ?? 0} service(s) {c.audience && `· ${c.audience}`}
                </p>
              </div>
              <TipButton onClick={() => { const ids = move(cats, i, -1); if (ids) reorder.mutate({ kind: "categories", ids }); }} disabled={i === 0} className="rounded-full p-2 text-mauve hover:bg-sand disabled:opacity-30" title="Monter">
                <ArrowUp className="size-4" />
              </TipButton>
              <TipButton onClick={() => { const ids = move(cats, i, 1); if (ids) reorder.mutate({ kind: "categories", ids }); }} disabled={i === cats.length - 1} className="rounded-full p-2 text-mauve hover:bg-sand disabled:opacity-30" title="Descendre">
                <ArrowDown className="size-4" />
              </TipButton>
              <TipButton onClick={() => setEditingCat(c)} className="rounded-full p-2 hover:bg-sand" title="Modifier">
                <Pencil className="size-4" />
              </TipButton>
              <TipButton onClick={() => delCat.mutate(c.id)} className="rounded-full p-2 text-mauve hover:bg-danger/10 hover:text-danger" title="Supprimer">
                <Trash2 className="size-4" />
              </TipButton>
            </div>
          ))}
        </div>
      )}

      {editing && <ServiceEditor service={editing === "new" ? null : editing} categories={cats} onClose={() => setEditing(null)} />}
      {editingCat && <CategoryEditor category={editingCat === "new" ? null : editingCat} onClose={() => setEditingCat(null)} />}
      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} danger title="Supprimer ce service?" loading={del.isPending} onConfirm={() => deleting && del.mutate(deleting.id)} confirmLabel="Supprimer">
        « {deleting?.nameFr} » sera retiré du site. S'il a déjà des rendez-vous, il sera masqué plutôt que supprimé pour garder l'historique.
      </ConfirmDialog>
    </div>
  );
}
