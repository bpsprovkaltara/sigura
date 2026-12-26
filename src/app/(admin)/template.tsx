import type { ReactNode } from "react";

/** Animasi masuk konten saat pindah rute (fade + naik 8px, 200ms). Sidebar/header di root layout tidak ikut beranimasi. */
export default function Template({ children }: { children: ReactNode }) {
  return <div className="animate-page-in h-full">{children}</div>;
}
