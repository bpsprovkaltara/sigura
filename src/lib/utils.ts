import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Nav item aktif kalau pathname persis sama atau nested di bawahnya
 *  (mis. `/kegiatan` aktif juga saat di `/kegiatan/123/builder`).
 *  Satu sumber logika dipakai Sidebar, Header drawer, dan MobileNav supaya
 *  status "halaman aktif" konsisten di semua permukaan nav. */
export function isActiveRoute(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`)
}
