import type { Metadata } from "next";
import { requireSuperAdmin } from "@/lib/auth";
import MonitorPanel from "../../components/monitorpanel";

export const metadata: Metadata = { title: "Server Supabase" };

export default async function Page() {
  await requireSuperAdmin();
  return <MonitorPanel />;
}
