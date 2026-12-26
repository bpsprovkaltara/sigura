import { getServerSession } from "next-auth/next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { projects } from "@/application/composition/projects";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CreateProjectDialog } from "./CreateProjectDialog";
import { PageContainer } from "@/components/layout/PageContainer";
import { EmptyState } from "@/components/EmptyState";
import { ClipboardList } from "lucide-react";

const STATUS_VARIANT: Record<string, "default" | "secondary" | "outline"> = {
  ACTIVE: "default",
  DRAFT: "outline",
  CLOSED: "secondary",
  ARCHIVED: "secondary",
};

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
    <PageContainer width="data">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Kegiatan</h1>
          <p className="text-sm text-muted-foreground">
            Project pengumpulan data — tiap kegiatan punya kuesioner (Form) versioned sendiri.
          </p>
        </div>
        <CreateProjectDialog />
      </div>

      <form className="flex flex-wrap items-end gap-3" method="get">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="q" className="text-sm font-medium">
            Cari
          </label>
          <Input
            id="q"
            name="q"
            defaultValue={sp.q}
            placeholder="Cari nama kegiatan..."
            className="w-56"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="status" className="text-sm font-medium">
            Status
          </label>
          <Select name="status" defaultValue={sp.status || ALL_STATUS}>
            <SelectTrigger id="status" className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_STATUS}>Semua status</SelectItem>
              {Object.keys(STATUS_VARIANT).map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button type="submit" variant="outline">
          Filter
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
        <div className="grid gap-3 sm:grid-cols-2">
          {projectList.map((p) => (
            <Link key={p.id} href={`/kegiatan/${p.slug}`}>
              <Card className="h-full transition-[background-color,transform,scale] duration-fast ease-out hover:bg-accent/50 active:scale-[0.99]">
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-base">{p.name}</CardTitle>
                    <Badge variant={STATUS_VARIANT[p.status]}>{p.status}</Badge>
                  </div>
                </CardHeader>
                <CardContent className="text-sm text-muted-foreground">
                  {p._count.forms} form · {p._count.submissions} submission · dibuat oleh {p.createdBy.name}
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </PageContainer>
  );
}
