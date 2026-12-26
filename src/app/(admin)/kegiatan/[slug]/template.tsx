import type { ReactNode } from "react";

/** Fade konten saat pindah tab/halaman dalam satu kegiatan (fade saja agar tidak menumpuk gerak dengan template induk). */
export default function Template({ children }: { children: ReactNode }) {
  return <div className="animate-fade-in h-full">{children}</div>;
}
