import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { currentActorOrNull } from "@/application/composition/auth";
import { projects } from "@/application/composition/projects";
import { submissions } from "@/application/composition/submissions";
import { formatAnswer } from "@/modules/submissions/format-answer";
import { Button } from "@/components/ui/button";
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
import { StatusLabel } from "@/components/StatusLabel";
import { DataTableCard } from "@/components/patterns/data-table-card";
import { Label } from "@/components/ui/label";
import { TablePagination } from "@/components/ui/table-pagination";
import { STATUS } from "@/lib/labels";
import { ProjectTabs } from "../ProjectTabs";

const PAGE_SIZE = 25;
const ALL_FORMS = "__all__";
const ALL_STATUS = "__all__";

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

  // Ekspor memakai filter yang sama dengan tabel: sentinel "Semua ..." tidak ikut ke URL.
  const exportQuery = new URLSearchParams();
  if (filters.status) exportQuery.set("status", filters.status);
  if (filters.formId) exportQuery.set("formId", filters.formId);
  if (filters.search) exportQuery.set("q", filters.search);

  return (
    <PageContainer
      title={`Data ${project.name}`}
      description={`${total.toLocaleString("id-ID")} submission`}
      breadcrumbOverrides={{ [project.slug]: project.name }}
      action={
        <div className="flex gap-2">
          {(["csv", "geojson"] as const).map((format) => (
            <Button key={format} variant="outline" asChild>
              <a href={`/api/kegiatan/${project.slug}/export?format=${format}&${exportQuery.toString()}`}>
                <Download />
                {format === "csv" ? "CSV" : "GeoJSON"}
              </a>
            </Button>
          ))}
        </div>
      }
    >
      <ProjectTabs projectSlug={project.slug} active="data" pendingCount={stats.byStatus.PENDING} />

      <form className="flex flex-wrap items-end gap-3" method="get">
        <div className="flex w-full flex-col gap-1.5 sm:w-64">
          <Label htmlFor="q">Cari</Label>
          <Input id="q" name="q" type="search" defaultValue={sp.q} placeholder="Isi jawaban" />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="formId">Form</Label>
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
          <Label htmlFor="status">Status</Label>
          <Select name="status" defaultValue={sp.status || ALL_STATUS}>
            <SelectTrigger id="status" className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_STATUS}>Semua status</SelectItem>
              {Object.entries(STATUS.submission).map(([value, { label }]) => (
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

      {rows.length === 0 ? (
        <EmptyState icon={Inbox} title="Tidak ada data" />
      ) : (
        <DataTableCard
          footer={
            <TablePagination
              page={page}
              pageSize={PAGE_SIZE}
              total={total}
              hrefForPage={(p) => `?${new URLSearchParams({ ...sp, page: String(p) } as Record<string, string>).toString()}`}
              renderLink={({ href = "#", className, children, "aria-label": label, "aria-current": current }) => (
                <Link href={href} className={className} aria-label={label} aria-current={current}>
                  {children}
                </Link>
              )}
              className="w-full pt-0"
            />
          }
        >
          <Table className="min-w-[720px]">
            <TableHeader>
              <TableRow>
                <TableHead className="pl-6">Form</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Wilayah</TableHead>
                <TableHead>Tanggal</TableHead>
                <TableHead className="pr-6">Ringkasan</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="whitespace-nowrap pl-6">
                    {r.formName} <span className="font-mono text-xs text-muted-foreground">v{r.formVersion}</span>
                  </TableCell>
                  <TableCell>
                    <StatusLabel kind="submission" status={r.status} />
                  </TableCell>
                  <TableCell className="whitespace-nowrap font-mono text-xs">{r.areaCode ?? "-"}</TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground">
                    {new Date(r.createdAt).toLocaleString("id-ID")}
                  </TableCell>
                  <TableCell className="max-w-xs truncate pr-6 text-muted-foreground">
                    {Object.entries(r.data)
                      .filter(([k]) => !k.startsWith("_"))
                      .map(([, v]) => formatAnswer(v))
                      .join(" · ")}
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
