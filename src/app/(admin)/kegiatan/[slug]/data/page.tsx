import { getServerSession } from "next-auth/next";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { getProjectBySlug } from "@/modules/projects/queries";
import { listSubmissions } from "@/modules/submissions/queries";
import { formatAnswer } from "@/modules/submissions/format-answer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Download } from "lucide-react";

const PAGE_SIZE = 25;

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
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "ADMIN") redirect("/login");

  const { slug } = await params;
  const sp = await searchParams;
  const project = await getProjectBySlug(slug);
  if (!project) notFound();

  const page = Math.max(1, Number(sp.page) || 1);
  const { rows, total } = await listSubmissions(project.id, {
    status: sp.status || undefined,
    formId: sp.formId || undefined,
    search: sp.q || undefined,
    page,
    pageSize: PAGE_SIZE,
  });
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const exportQuery = new URLSearchParams();
  if (sp.status) exportQuery.set("status", sp.status);
  if (sp.formId) exportQuery.set("formId", sp.formId);
  if (sp.q) exportQuery.set("q", sp.q);

  return (
    <div className="container mx-auto flex max-w-6xl flex-col gap-6 p-4">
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

      <form className="flex flex-wrap items-end gap-3" method="get">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="q" className="text-sm font-medium">
            Cari
          </label>
          <input
            id="q"
            name="q"
            defaultValue={sp.q}
            placeholder="Cari jawaban..."
            className="h-9 w-56 rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="formId" className="text-sm font-medium">
            Form
          </label>
          <select
            id="formId"
            name="formId"
            defaultValue={sp.formId}
            className="h-9 rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none"
          >
            <option value="">Semua form</option>
            {project.forms.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="status" className="text-sm font-medium">
            Status
          </label>
          <select
            id="status"
            name="status"
            defaultValue={sp.status}
            className="h-9 rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none"
          >
            <option value="">Semua status</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit" variant="outline">
          Filter
        </Button>
      </form>

      <div className="overflow-x-auto rounded-md border">
        <table className="w-full text-sm">
          <thead className="border-b bg-muted/50">
            <tr>
              <th className="p-3 text-left font-medium">Form</th>
              <th className="p-3 text-left font-medium">Status</th>
              <th className="p-3 text-left font-medium">Wilayah</th>
              <th className="p-3 text-left font-medium">Tanggal</th>
              <th className="p-3 text-left font-medium">Ringkasan</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b last:border-0">
                <td className="p-3 whitespace-nowrap">
                  {r.formName} <span className="text-muted-foreground">v{r.formVersion}</span>
                </td>
                <td className="p-3">
                  <Badge variant={STATUS_VARIANT[r.status] ?? "outline"}>{r.status}</Badge>
                </td>
                <td className="p-3 whitespace-nowrap text-muted-foreground">{r.areaCode ?? "-"}</td>
                <td className="p-3 whitespace-nowrap text-muted-foreground">
                  {new Date(r.createdAt).toLocaleString("id-ID")}
                </td>
                <td className="max-w-xs truncate p-3 text-muted-foreground">
                  {Object.entries(r.data)
                    .filter(([k]) => !k.startsWith("_"))
                    .map(([, v]) => formatAnswer(v))
                    .join(" · ")}
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="p-6 text-center text-muted-foreground">
                  Tidak ada data.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          {page > 1 && (
            <Link
              href={`?${new URLSearchParams({ ...sp, page: String(page - 1) } as Record<string, string>).toString()}`}
            >
              <Button variant="outline" size="sm">
                Sebelumnya
              </Button>
            </Link>
          )}
          <span className="text-sm text-muted-foreground">
            Halaman {page} / {totalPages}
          </span>
          {page < totalPages && (
            <Link
              href={`?${new URLSearchParams({ ...sp, page: String(page + 1) } as Record<string, string>).toString()}`}
            >
              <Button variant="outline" size="sm">
                Berikutnya
              </Button>
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
