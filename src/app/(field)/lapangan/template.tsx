import type { ReactNode } from "react";

/** Alur lapangan (enumerator): fade saja saat pindah rute, tanpa gerak naik atau animasi dekoratif (DESIGN.md § Motion). */
export default function Template({ children }: { children: ReactNode }) {
  return <div className="animate-fade-in h-full">{children}</div>;
}
