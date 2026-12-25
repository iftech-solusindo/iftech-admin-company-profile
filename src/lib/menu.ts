import {
  Activity,
  Boxes,
  ChartColumn,
  CircleUser,
  DatabaseBackup,
  FileText,
  FolderKanban,
  History,
  LayoutDashboard,
  Mail,
  ShieldCheck,
  Trash2,
  Users,
  type LucideIcon,
} from "lucide-react";

interface MenuItem {
  name: string;
  href: string;
  icon: LucideIcon;
  superAdmin?: boolean;
}

export const menu: { label: string; items: MenuItem[] }[] = [
  {
    label: "Konten",
    items: [
      { name: "Dasbor", href: "/main", icon: LayoutDashboard },
      { name: "Proyek", href: "/main/projects", icon: FolderKanban },
      { name: "Blog", href: "/main/blog", icon: FileText },
      { name: "Teknologi", href: "/main/icons", icon: Boxes },
      { name: "Pesan Masuk", href: "/main/contact", icon: Mail },
      { name: "Statistik", href: "/main/stats", icon: ChartColumn },
      { name: "Tempat Sampah", href: "/main/trash", icon: Trash2 },
    ],
  },
  {
    label: "Sistem",
    items: [
      {
        name: "Server Supabase",
        href: "/main/monitor",
        icon: Activity,
        superAdmin: true,
      },
      {
        name: "Keamanan",
        href: "/main/security",
        icon: ShieldCheck,
        superAdmin: true,
      },
      {
        name: "Cadangan Data",
        href: "/main/backup",
        icon: DatabaseBackup,
        superAdmin: true,
      },
      {
        name: "Log Aktivitas",
        href: "/main/activity",
        icon: History,
        superAdmin: true,
      },
      {
        name: "Akun Admin",
        href: "/main/admins",
        icon: Users,
        superAdmin: true,
      },
      { name: "Akun Saya", href: "/main/account", icon: CircleUser },
    ],
  },
];

export function isCurrent(href: string, pathname: string) {
  return href === "/main" ? pathname === href : pathname.startsWith(href);
}
