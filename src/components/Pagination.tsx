import Link from "next/link";
import { Button } from "@/components/ui/button";

interface PaginationProps {
  page: number;
  totalPages: number;
  /** Bangun href halaman `p` — biasanya query-string builder page saat ini + override `page`. */
  buildHref: (page: number) => string;
}

/** Kontrol pagination server-driven (Prev/Next lewat Link, bukan client state) — dipakai
 *  list yang bisa panjang (submission, dst). Tidak render kalau cuma 1 halaman. */
export function Pagination({ page, totalPages, buildHref }: PaginationProps) {
  if (totalPages <= 1) return null;

  return (
    <div className="flex items-center justify-center gap-2">
      {page > 1 && (
        <Link href={buildHref(page - 1)}>
          <Button variant="outline" size="sm">
            Sebelumnya
          </Button>
        </Link>
      )}
      <span className="text-sm text-muted-foreground">
        Halaman {page} / {totalPages}
      </span>
      {page < totalPages && (
        <Link href={buildHref(page + 1)}>
          <Button variant="outline" size="sm">
            Berikutnya
          </Button>
        </Link>
      )}
    </div>
  );
}
