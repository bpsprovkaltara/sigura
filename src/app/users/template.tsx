import type { ReactNode } from "react";

/** Animasi masuk konten halaman pengguna (fade + naik 8px, 200ms). */
export default function Template({ children }: { children: ReactNode }) {
  return <div className="animate-page-in h-full">{children}</div>;
}
