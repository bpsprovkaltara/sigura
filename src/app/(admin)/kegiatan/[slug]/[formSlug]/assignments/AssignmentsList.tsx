"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createAssignment, deleteAssignment } from "@/modules/forms/actions";

interface Enumerator {
  id: string;
  name: string;
  email: string;
}

interface Assignment {
  id: string;
  areaCode: string;
  user: { id: string; name: string; email: string };
}

export function AssignmentsList({
  formId,
  enumerators,
  assignments,
}: {
  formId: string;
  enumerators: Enumerator[];
  assignments: Assignment[];
}) {
  const router = useRouter();
  const [userId, setUserId] = useState("");
  const [areaCode, setAreaCode] = useState("");
  const [pending, setPending] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function onAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!userId || !areaCode.trim()) {
      toast.error("Pilih enumerator dan isi kode wilayah");
      return;
    }
    setPending(true);
    const res = await createAssignment({ formId, userId, areaCode: areaCode.trim() });
    setPending(false);

    if (!res.success) {
      toast.error(res.error);
      return;
    }
    toast.success("Assignment ditambahkan");
    setAreaCode("");
    router.refresh();
  }

  async function onDelete(id: string) {
    setDeletingId(id);
    const res = await deleteAssignment(id);
    setDeletingId(null);

    if (!res.success) {
      toast.error(res.error);
      return;
    }
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardContent className="pt-6">
          <form onSubmit={onAdd} className="flex flex-wrap items-end gap-3">
            <div className="flex flex-col gap-1.5">
              <Label>Enumerator</Label>
              <Select value={userId} onValueChange={setUserId}>
                <SelectTrigger className="w-56">
                  <SelectValue placeholder="Pilih enumerator" />
                </SelectTrigger>
                <SelectContent>
                  {enumerators.map((e) => (
                    <SelectItem key={e.id} value={e.id}>
                      {e.name} ({e.email})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="areaCode">Kode wilayah (SLS)</Label>
              <Input
                id="areaCode"
                value={areaCode}
                onChange={(e) => setAreaCode(e.target.value)}
                placeholder="65010300020004"
                className="w-56"
              />
            </div>
            <Button type="submit" disabled={pending}>
              {pending && <Loader2 className="size-4 animate-spin" />}
              <Plus className="size-4" />
              Tambah
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-2">
        {assignments.map((a) => (
          <div key={a.id} className="flex items-center justify-between rounded-md border p-3">
            <div className="text-sm">
              <span className="font-medium">{a.user.name}</span>{" "}
              <span className="text-muted-foreground">({a.user.email})</span> — wilayah{" "}
              <span className="font-mono">{a.areaCode}</span>
            </div>
            <Button
              size="icon"
              variant="ghost"
              disabled={deletingId === a.id}
              onClick={() => onDelete(a.id)}
            >
              {deletingId === a.id ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Trash2 className="size-4 text-destructive" />
              )}
            </Button>
          </div>
        ))}
        {assignments.length === 0 && (
          <p className="text-sm text-muted-foreground">Belum ada assignment.</p>
        )}
      </div>
    </div>
  );
}
