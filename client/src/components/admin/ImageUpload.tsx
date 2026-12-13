import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { api, ApiError } from "../../lib/api";

export async function uploadImage(file: File, folder: "services" | "gallery" | "brand") {
  const fd = new FormData();
  fd.append("file", file);
  const res = await api.post<{ url: string }>(`/admin/uploads?folder=${folder}`, fd);
  return res.url;
}

export function ImageUpload({ value, onChange, folder, className }: { value: string | null; onChange: (url: string | null) => void; folder: "services" | "gallery" | "brand"; className?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  async function pick(file?: File) {
    if (!file) return;
    if (file.size > 12 * 1024 * 1024) return toast.error("Image trop lourde (12 Mo max).");
    setBusy(true);
    try {
      onChange(await uploadImage(file, folder));
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Téléversement impossible.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={className}>
      <div
        className="group relative flex aspect-[4/5] cursor-pointer items-center justify-center overflow-hidden rounded-3xl border-2 border-dashed border-line bg-sand/40 transition hover:border-pink"
        onClick={() => ref.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          pick(e.dataTransfer.files[0]);
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === "Enter" && ref.current?.click()}
      >
        {value ? <img src={value} alt="" className="size-full object-cover" /> : null}
        <div className={`absolute inset-0 flex flex-col items-center justify-center gap-2 text-sm font-semibold ${value ? "bg-ink/50 text-white opacity-0 transition group-hover:opacity-100" : "text-mauve"}`}>
          {busy ? <Loader2 className="size-6 animate-spin" /> : <ImagePlus className="size-6" />}
          {busy ? "Téléversement…" : value ? "Changer la photo" : "Glisser ou choisir une photo"}
        </div>
      </div>
      <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" className="hidden" onChange={(e) => pick(e.target.files?.[0] ?? undefined)} />
      {value && (
        <button type="button" onClick={() => onChange(null)} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-danger hover:underline">
          <Trash2 className="size-3.5" /> Retirer la photo
        </button>
      )}
    </div>
  );
}
