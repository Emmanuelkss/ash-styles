import { TipButton } from "../../components/ui/primitives";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, ImagePlus, Loader2, Pencil, Star, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { AdminTitle } from "../../components/admin/AdminLayout";
import { uploadImage } from "../../components/admin/ImageUpload";
import { Button, ConfirmDialog, EmptyState, Field, Input, Modal, PageLoader, Select, Toggle } from "../../components/ui";
import { api, ApiError } from "../../lib/api";
import { onAdminError } from "../../lib/admin";
import type { Category, GalleryImage } from "../../lib/types";

export default function AdminGallery() {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(0);
  const [editing, setEditing] = useState<GalleryImage | null>(null);
  const [deleting, setDeleting] = useState<GalleryImage | null>(null);
  const { data, isLoading } = useQuery({ queryKey: ["admin", "gallery"], queryFn: () => api.get<GalleryImage[]>("/admin/gallery") });
  const { data: cats } = useQuery({ queryKey: ["admin", "categories"], queryFn: () => api.get<Category[]>("/admin/categories") });
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["admin", "gallery"] });
    qc.invalidateQueries({ queryKey: ["gallery"] });
  };
  const save = useMutation({
    mutationFn: (img: GalleryImage) =>
      api.put(`/admin/gallery/${img.id}`, { url: img.url, altFr: img.altFr, altEn: img.altEn, captionFr: img.captionFr, captionEn: img.captionEn, categoryId: img.categoryId, featured: img.featured }),
    onSuccess: () => {
      toast.success("Photo mise à jour.");
      setEditing(null);
      invalidate();
    },
    onError: onAdminError,
  });
  const del = useMutation({
    mutationFn: (id: string) => api.del(`/admin/gallery/${id}`),
    onSuccess: () => {
      toast.success("Photo supprimée.");
      setDeleting(null);
      invalidate();
    },
    onError: onAdminError,
  });
  const reorder = useMutation({ mutationFn: (ids: string[]) => api.post("/admin/gallery/reorder", { ids }), onSuccess: invalidate, onError: onAdminError });

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    const list = Array.from(files).slice(0, 20);
    setUploading(list.length);
    for (const f of list) {
      try {
        const url = await uploadImage(f, "gallery");
        await api.post("/admin/gallery", { url, altFr: "Coiffure Ash Styles", altEn: "Ash Styles hairstyle", featured: false });
      } catch (e) {
        toast.error(`${f.name} : ${e instanceof ApiError ? e.message : "échec"}`);
      }
      setUploading((n) => n - 1);
    }
    invalidate();
    toast.success("Photos ajoutées à la galerie.");
  }

  const move = (i: number, dir: -1 | 1) => {
    if (!data) return;
    const ids = data.map((x) => x.id);
    const j = i + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    reorder.mutate(ids);
  };

  return (
    <div>
      <AdminTitle
        title="Galerie"
        subtitle="Téléversez vos plus belles réalisations. Les photos sont optimisées automatiquement."
        actions={
          <Button variant="pink" onClick={() => fileRef.current?.click()} loading={uploading > 0}>
            <ImagePlus className="size-4" /> {uploading ? `Téléversement (${uploading})…` : "Ajouter des photos"}
          </Button>
        }
      />
      <input ref={fileRef} type="file" multiple accept="image/jpeg,image/png,image/webp,image/heic,image/heif" className="hidden" onChange={(e) => (onFiles(e.target.files), (e.target.value = ""))} />
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          onFiles(e.dataTransfer.files);
        }}
        className="mb-6 flex items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-line bg-white/60 p-6 text-sm text-mauve"
      >
        {uploading ? <Loader2 className="size-5 animate-spin" /> : <ImagePlus className="size-5" />} Glissez vos photos ici (JPG, PNG, WebP, HEIC — 12 Mo max chacune)
      </div>
      {isLoading ? (
        <PageLoader />
      ) : !data?.length ? (
        <EmptyState title="La galerie est vide" text="Ajoutez vos premières photos." />
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {data.map((img, i) => (
            <div key={img.id} className="group card overflow-hidden">
              <div className="relative aspect-square">
                <img src={img.url} alt={img.altFr} className="size-full object-cover" loading="lazy" />
                {img.featured && (
                  <span className="absolute top-2 left-2 flex items-center gap-1 rounded-full bg-pink px-2 py-0.5 text-xs font-bold">
                    <Star className="size-3 fill-ink" /> Accueil
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between gap-1 p-2">
                <p className="min-w-0 flex-1 truncate px-1 text-xs text-mauve">{img.captionFr || img.category?.nameFr || "—"}</p>
                <TipButton onClick={() => move(i, -1)} disabled={i === 0} className="rounded-full p-1.5 text-mauve hover:bg-sand disabled:opacity-30" title="Avant">
                  <ArrowLeft className="size-4" />
                </TipButton>
                <TipButton onClick={() => move(i, 1)} disabled={i === data.length - 1} className="rounded-full p-1.5 text-mauve hover:bg-sand disabled:opacity-30" title="Après">
                  <ArrowRight className="size-4" />
                </TipButton>
                <TipButton onClick={() => setEditing(img)} className="rounded-full p-1.5 hover:bg-sand" title="Modifier">
                  <Pencil className="size-4" />
                </TipButton>
                <TipButton onClick={() => setDeleting(img)} className="rounded-full p-1.5 text-mauve hover:bg-danger/10 hover:text-danger" title="Supprimer">
                  <Trash2 className="size-4" />
                </TipButton>
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <Modal
          open
          onClose={() => setEditing(null)}
          title="Modifier la photo"
          footer={
            <Button onClick={() => save.mutate(editing)} loading={save.isPending}>
              Enregistrer
            </Button>
          }
        >
          <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
            <img src={editing.url} alt="" className="aspect-square w-full rounded-2xl object-cover" />
            <div className="space-y-3">
              <Field label="Légende (FR)">
                <Input value={editing.captionFr ?? ""} onChange={(e) => setEditing({ ...editing, captionFr: e.target.value })} />
              </Field>
              <Field label="Légende (EN)">
                <Input value={editing.captionEn ?? ""} onChange={(e) => setEditing({ ...editing, captionEn: e.target.value })} />
              </Field>
              <Field label="Texte alternatif (accessibilité, FR)">
                <Input value={editing.altFr} onChange={(e) => setEditing({ ...editing, altFr: e.target.value })} />
              </Field>
              <Field label="Catégorie">
                <Select value={editing.categoryId ?? ""} onChange={(e) => setEditing({ ...editing, categoryId: e.target.value || null })}>
                  <option value="">Aucune</option>
                  {cats?.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameFr}
                    </option>
                  ))}
                </Select>
              </Field>
              <Toggle label="Afficher sur l'accueil" checked={editing.featured} onChange={(v) => setEditing({ ...editing, featured: v })} />
            </div>
          </div>
        </Modal>
      )}
      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} danger title="Supprimer cette photo?" loading={del.isPending} onConfirm={() => deleting && del.mutate(deleting.id)} confirmLabel="Supprimer">
        La photo sera retirée définitivement de la galerie.
      </ConfirmDialog>
    </div>
  );
}
