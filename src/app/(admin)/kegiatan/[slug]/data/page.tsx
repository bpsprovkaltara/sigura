import { redirect, notFound } from "next/navigation";
import { currentActorOrNull } from "@/application/composition/auth";
import { projects } from "@/application/composition/projects";
import { submissions } from "@/application/composition/submissions";
import { formatAnswer } from "@/modules/submissions/format-answer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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
import { Download, Inbox } from "lucide-react";
import { PageContainer } from "@/components/layout/PageContainer";
import { EmptyState } from "@/components/EmptyState";
import { Pagination } from "@/components/Pagination";
import { ProjectTabs } from "../ProjectTabs";

const PAGE_SIZE = 25;
const ALL_FORMS = "__all__";
const ALL_STATUS = "__all__";

const STATUS_OPTIONS = ["PENDING", "APPROVED", "REJECTED", "REVISION", "DRAFT"];
const STATUS_VARIANT: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
  PENDING: "outline",
  APPROVED: "default",
  REJECTED: "destructive",
  REVISION: "secondary",
  DRAFT: "secondary",
};

export default async function DataPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ status?: string; formId?: string; q?: string; page?: string }>;
}) {
  const actor = await currentActorOrNull();
  if (actor?.role !== "ADMIN") redirect("/login");

  const { slug } = await params;
  const sp = await searchParams;
  const project = await projects().getBySlug(slug);
  if (!project) notFound();

  const filters = {
    status: sp.status && sp.status !== ALL_STATUS ? sp.status : undefined,
    formId: sp.formId && sp.formId !== ALL_FORMS ? sp.formId : undefined,
    search: sp.q || undefined,
  };
  // Statistik dan tabel independen: dimuat paralel. Use case meng-clamp page dari query string;
  // Pagination memakai nilai efektif yang sama.
  const [stats, { rows, total, page }] = await Promise.all([
    submissions().stats(actor, project.id),
    submissions().list(actor, project.id, { ...filters, page: Number(sp.page), pageSize: PAGE_SIZE }),
  ]);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  // Ekspor memakai filter yang sama dengan tabel: sentinel "Semua ..." tidak ikut ke URL.
  const exportQuery = new URLSearchParams();
  if (filters.status) exportQuery.set("status", filters.status);
  if (filters.formId) exportQuery.set("formId", filters.formId);
  if (filters.search) exportQuery.set("q", filters.search);

  return (
    <PageContainer width="data" breadcrumbOverrides={{ [project.slug]: project.name }}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Data — {project.name}</h1>
          <p className="text-sm text-muted-foreground">{total} submission</p>
        </div>
        <div className="flex gap-2">
          <a href={`/api/kegiatan/${project.slug}/export?format=csv&${exportQuery.toString()}`}>
            <Button variant="outline">
              <Download className="size-4" />
              CSV
            </Button>
          </a>
          <a href={`/api/kegiatan/${project.slug}/export?format=geojson&${exportQuery.toString()}`}>
            <Button variant="outline">
              <Download className="size-4" />
              GeoJSON
            </Button>
          </a>
        </div>
      </div>

      <ProjectTabs projectSlug={project.slug} active="data" pendingCount={stats.byStatus.PENDING} />

      <form className="flex flex-wrap items-end gap-3" method="get">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="q" className="text-sm font-medium">
            Cari
          </label>
          <Input
            id="q"
            name="q"
            defaultValue={sp.q}
            placeholder="Cari jawaban..."
            className="w-56"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="formId" className="text-sm font-medium">
            Form
          </label>
          <Select name="formId" defaultValue={sp.formId || ALL_FORMS}>
            <SelectTrigger id="formId" className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_FORMS}>Semua form</SelectItem>
              {project.forms.map((f) => (
                <SelectItem key={f.id} value={f.id}>
                  {f.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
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
              {STATUS_OPTIONS.map((s) => (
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

      <Card className="gap-0 overflow-hidden py-0">
        <div className="overflow-x-auto">
        <Table className="min-w-[720px]">
          <TableHeader>
            <TableRow>
              <TableHead>Form</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Wilayah</TableHead>
              <TableHead>Tanggal</TableHead>
              <TableHead>Ringkasan</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="whitespace-nowrap">
                  {r.formName} <span className="text-muted-foreground">v{r.formVersion}</span>
                </TableCell>
                <TableCell>
                  <Badge variant={STATUS_VARIANT[r.status] ?? "outline"}>{r.status}</Badge>
                </TableCell>
                <TableCell className="whitespace-nowrap text-muted-foreground">{r.areaCode ?? "-"}</TableCell>
                <TableCell className="whitespace-nowrap text-muted-foreground">
                  {new Date(r.createdAt).toLocaleString("id-ID")}
                </TableCell>
                <TableCell className="max-w-xs truncate text-muted-foreground">
                  {Object.entries(r.data)
                    .filter(([k]) => !k.startsWith("_"))
                    .map(([, v]) => formatAnswer(v))
                    .join(" · ")}
                </TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={5}>
                  <EmptyState icon={Inbox} title="Tidak ada data" className="border-none" />
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        </div>
      </Card>

      <Pagination
        page={page}
        totalPages={totalPages}
        buildHref={(p) => `?${new URLSearchParams({ ...sp, page: String(p) } as Record<string, string>).toString()}`}
      />
    </PageContainer>
  );
}
