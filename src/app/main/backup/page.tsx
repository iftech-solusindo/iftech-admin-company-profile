import type { Metadata } from "next";
import { requireSuperAdmin } from "@/lib/auth";
import BackupPanel from "../../components/backuppanel";

export const metadata: Metadata = { title: "Cadangan Data" };

export default async function Page() {
  await requireSuperAdmin();
  return <BackupPanel />;
}
