import {
  Map as MapIcon,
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
  /** Subset ditampilkan di bottom-bar mobile (MobileNav); Sidebar & drawer selalu render semua. */
  primary?: boolean;
  /**
   * Submenu. Hanya dirender Sidebar (desktop) dan drawer Header; MobileNav
   * memfilter `primary` sehingga bottom-bar tidak terpengaruh. Parent tetap
   * punya href sendiri dan tetap bisa diklik.
   */
  children?: NavItem[];
}

/** Satu sumber nav untuk Sidebar (desktop), MobileNav (bottom-bar), dan drawer Header mobile. */
export const navItems: NavItem[] = [
  {
    title: "Profil",
    href: "/profile",
    icon: User,
    roles: ["SUPERVISOR", "ENUMERATOR"], // Non-admin only
  },
  {
    title: "Users",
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

export { MapIcon };
