"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { createForm } from "@/modules/forms/actions";

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function CreateFormDialog({ projectId, projectSlug }: { projectId: string; projectSlug: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [selfSubmission, setSelfSubmission] = useState(true);
  const [enumerator, setEnumerator] = useState(false);
  const [enforceArea, setEnforceArea] = useState(false);
  const [geotagPhoto, setGeotagPhoto] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    const res = await createForm({
      projectId,
      name,
      slug,
      location: "required",
      photosMin: 0,
      photosMax: 3,
      enumerator,
      selfSubmission,
      enforceArea,
      geotagPhoto,
    });
    setPending(false);

    if (!res.success) {
      toast.error(res.error);
      return;
    }
    toast.success("Form dibuat — lanjut susun field");
    setOpen(false);
    setName("");
    setSlug("");
    setSlugTouched(false);
    router.push(`/kegiatan/${projectSlug}/${res.form.slug}/builder`);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus className="size-4" />
          Form Baru
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Form Baru</DialogTitle>
          </DialogHeader>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="fname">Nama Form</Label>
            <Input
              id="fname"
              value={name}
              required
              onChange={(e) => {
                setName(e.target.value);
                if (!slugTouched) setSlug(slugify(e.target.value));
              }}
              placeholder="Kuesioner Utama"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="fslug">Slug (URL)</Label>
            <Input
              id="fslug"
              value={slug}
              required
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(slugify(e.target.value));
              }}
              placeholder="kuesioner-utama"
            />
          </div>

          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <Checkbox id="self" checked={selfSubmission} onCheckedChange={(v) => setSelfSubmission(!!v)} />
              <Label htmlFor="self" className="font-normal">
                Bisa diisi publik (self-submission)
              </Label>
            </div>
            <div className="flex items-center gap-2">
              <Checkbox id="enum" checked={enumerator} onCheckedChange={(v) => setEnumerator(!!v)} />
              <Label htmlFor="enum" className="font-normal">
                Bisa diisi enumerator (lapangan, perlu Assignment)
              </Label>
            </div>
            {enumerator && (
              <div className="ml-6 flex flex-col gap-3 border-l pl-4">
                <div className="flex items-center gap-2">
                  <Checkbox id="enforceArea" checked={enforceArea} onCheckedChange={(v) => setEnforceArea(!!v)} />
                  <Label htmlFor="enforceArea" className="font-normal">
                    Validasi wilayah ketat (tolak titik di luar area assignment)
                  </Label>
                </div>
                <div className="flex items-center gap-2">
                  <Checkbox id="geotagPhoto" checked={geotagPhoto} onCheckedChange={(v) => setGeotagPhoto(!!v)} />
                  <Label htmlFor="geotagPhoto" className="font-normal">
                    Foto wajib geotag (butuh GPS aktif)
                  </Label>
                </div>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button type="submit" disabled={pending}>
              {pending && <Loader2 className="size-4 animate-spin" />}
              Buat & Susun Field
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
