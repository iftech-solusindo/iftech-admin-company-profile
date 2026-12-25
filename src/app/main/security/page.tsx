import type { Metadata } from "next";
import { requireSuperAdmin } from "@/lib/auth";
import SecurityPanel from "../../components/securitypanel";

export const metadata: Metadata = { title: "Keamanan" };

export default async function Page() {
  await requireSuperAdmin();
  return <SecurityPanel />;
}
