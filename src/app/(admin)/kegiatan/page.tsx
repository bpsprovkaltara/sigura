import { getServerSession } from "next-auth/next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ClipboardList } from "lucide-react";
import { authOptions } from "@/lib/auth";
import { projects } from "@/application/composition/projects";
import { EmptyState } from "@/components/EmptyState";
import { StatusLabel } from "@/components/StatusLabel";
import { PageContainer } from "@/components/layout/PageContainer";
import { DataTableCard } from "@/components/patterns/data-table-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { STATUS } from "@/lib/labels";
import { CreateProjectDialog } from "./CreateProjectDialog";

const ALL_STATUS = "__all__";

export default async function KegiatanPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "ADMIN") redirect("/login");

  const sp = await searchParams;
  const projectList = await projects().list({ search: sp.q, status: sp.status === ALL_STATUS ? undefined : sp.status });
  const isFiltering = !!(sp.q || sp.status);

  return (
    <PageContainer
      title="Kegiatan"
      description="Setiap kegiatan pengumpulan data memiliki form berversi sendiri."
      action={<CreateProjectDialog />}
    >
      <form className="flex flex-wrap items-end gap-3" method="get">
        <div className="flex w-full flex-col gap-1.5 sm:w-64">
          <Label htmlFor="q">Cari</Label>
          <Input id="q" name="q" type="search" defaultValue={sp.q} placeholder="Nama kegiatan" />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="status">Status</Label>
          <Select name="status" defaultValue={sp.status || ALL_STATUS}>
            <SelectTrigger id="status" className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_STATUS}>Semua status</SelectItem>
              {Object.entries(STATUS.kegiatan).map(([value, { label }]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button type="submit" variant="outline">
          Terapkan
        </Button>
      </form>

      {projectList.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title={isFiltering ? "Tidak ada kegiatan yang cocok" : "Belum ada kegiatan"}
          description={
            isFiltering
              ? "Coba ubah kata kunci atau filter status."
              : "Buat kegiatan pertama untuk mulai mengumpulkan data."
          }
        />
      ) : (
        <DataTableCard>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-6">Kegiatan</TableHead>
                <TableHead className="hidden text-right md:table-cell">Form</TableHead>
                <TableHead className="hidden text-right md:table-cell">Submission</TableHead>
                <TableHead className="hidden md:table-cell md:pl-8">Dibuat oleh</TableHead>
                <TableHead className="pr-6">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {projectList.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="pl-6">
                    <Link href={`/kegiatan/${p.slug}`} className="font-medium underline-offset-4 hover:underline">
                      {p.name}
                    </Link>
                  </TableCell>
                  <TableCell className="numeric hidden md:table-cell">{p._count.forms.toLocaleString("id-ID")}</TableCell>
                  <TableCell className="numeric hidden md:table-cell">
                    {p._count.submissions.toLocaleString("id-ID")}
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground md:table-cell md:pl-8">{p.createdBy.name}</TableCell>
                  <TableCell className="pr-6">
                    <StatusLabel kind="kegiatan" status={p.status} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DataTableCard>
      )}
    </PageContainer>
  );
}
