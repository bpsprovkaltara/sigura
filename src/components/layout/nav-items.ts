import {
  LayoutDashboard,
  Users,
  User,
  Globe2,
  Layers,
  ClipboardList,
  FileSpreadsheet,
  Shapes,
  Tent,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  title: string;
  href: string;
  icon: LucideIcon;
  roles: string[];
  /** Tampil juga di bilah bawah ponsel (MobileNav); sidebar selalu memuat semua. */
  primary?: boolean;
  /** Submenu sidebar. Induknya membuka submenu, bukan tautan, jadi halaman induk ada di anak pertama. */
  children?: NavItem[];
}

/** Satu sumber nav untuk AppFrame (sidebar, laci ponsel) dan MobileNav (bilah bawah). */
export const navItems: NavItem[] = [
  {
    title: "Profil",
    href: "/profile",
    icon: User,
    roles: ["SUPERVISOR", "ENUMERATOR"], // Non-admin only
  },
  {
    title: "Pengguna",
    href: "/users",
    icon: Users,
    roles: ["ADMIN"],
    primary: true,
  },
  {
    title: "Peta Tematik",
    href: "/peta-tematik",
    icon: Layers,
    roles: ["ADMIN", "SUPERVISOR"],
    primary: true,
  },
  {
    title: "Master Wilkerstat",
    href: "/wilkerstat",
    icon: Globe2,
    roles: ["ADMIN"],
    children: [
      { title: "Ringkasan", href: "/wilkerstat", icon: LayoutDashboard, roles: ["ADMIN"] },
      { title: "Master File Desa", href: "/wilkerstat/mfd", icon: FileSpreadsheet, roles: ["ADMIN"] },
      { title: "Master Sub SLS", href: "/wilkerstat/msubsls", icon: FileSpreadsheet, roles: ["ADMIN"] },
      { title: "Master BS 2020", href: "/wilkerstat/mbs-bs2020", icon: FileSpreadsheet, roles: ["ADMIN"] },
      { title: "Master BS 2010", href: "/wilkerstat/mbs-bs2010", icon: FileSpreadsheet, roles: ["ADMIN"] },
      { title: "Hirarki Sub SLS", href: "/wilkerstat/hirarki-sls", icon: FileSpreadsheet, roles: ["ADMIN"] },
      { title: "Polygon", href: "/wilkerstat/polygon", icon: Shapes, roles: ["ADMIN"] },
      { title: "Snapshot Area", href: "/wilkerstat/master", icon: Layers, roles: ["ADMIN"] },
    ],
  },
  {
    title: "Kegiatan",
    href: "/kegiatan",
    icon: ClipboardList,
    roles: ["ADMIN"],
    primary: true,
  },
  {
    title: "Lapangan",
    href: "/lapangan",
    icon: Tent,
    roles: ["ADMIN", "SUPERVISOR", "ENUMERATOR"],
    primary: true,
  },
];
