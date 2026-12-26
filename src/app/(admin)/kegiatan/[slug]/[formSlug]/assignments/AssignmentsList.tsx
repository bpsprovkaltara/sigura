"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Trash2, Users } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { DataTableCard } from "@/components/patterns/data-table-card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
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
  const [confirmTarget, setConfirmTarget] = useState<Assignment | null>(null);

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

  async function onConfirmDelete() {
    if (!confirmTarget) return;
    const target = confirmTarget;
    setConfirmTarget(null);
    await onDelete(target.id);
  }

  return (
    <div className="flex flex-col gap-6">
      <Card variant="surface">
        <CardContent className="pt-6">
          <form onSubmit={onAdd} className="flex flex-wrap items-end gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="enumerator">Enumerator</Label>
              <Select value={userId} onValueChange={setUserId}>
                <SelectTrigger id="enumerator" className="w-64">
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
                className="w-56 font-mono"
              />
            </div>
            <Button type="submit" loading={pending}>
              {!pending && <Plus />}
              Tambah
            </Button>
          </form>
        </CardContent>
      </Card>

      {assignments.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Belum ada assignment"
          description="Tambahkan enumerator dan kode wilayah lewat form di atas."
        />
      ) : (
        <DataTableCard>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-6">Enumerator</TableHead>
                <TableHead>Wilayah</TableHead>
                <TableHead className="pr-6">
                  <span className="sr-only">Aksi</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {assignments.map((a) => (
                <TableRow key={a.id} className="animate-in fade-in-0 duration-base ease-out">
                  <TableCell className="pl-6">
                    <span className="block font-medium">{a.user.name}</span>
                    <span className="block text-xs text-muted-foreground">{a.user.email}</span>
                  </TableCell>
                  <TableCell className="font-mono text-xs">{a.areaCode}</TableCell>
                  <TableCell className="pr-6 text-right">
                    <Button
                      size="icon"
                      variant="ghost"
                      loading={deletingId === a.id}
                      onClick={() => setConfirmTarget(a)}
                      aria-label={`Hapus assignment ${a.user.name} di ${a.areaCode}`}
                    >
                      {deletingId !== a.id && <Trash2 />}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DataTableCard>
      )}

      <AlertDialog open={!!confirmTarget} onOpenChange={(open) => !open && setConfirmTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus assignment ini?</AlertDialogTitle>
            <AlertDialogDescription>
              {confirmTarget && (
                <>
                  <strong>{confirmTarget.user.name}</strong> tidak lagi bisa mengisi form ini di wilayah{" "}
                  <span className="font-mono">{confirmTarget.areaCode}</span>.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={onConfirmDelete} className={buttonVariants({ variant: "destructive" })}>
              Hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
