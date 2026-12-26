import type { ReactNode } from "react";

/** Fade konten saat pindah antara daftar dan detail kegiatan (fade saja agar tidak menumpuk gerak dengan template induk). */
export default function Template({ children }: { children: ReactNode }) {
  return <div className="animate-fade-in h-full">{children}</div>;
}
