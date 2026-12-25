import type { Metadata } from "next";
import { requireSuperAdmin } from "@/lib/auth";
import AdminManager from "../../components/adminmanager";

export const metadata: Metadata = { title: "Akun Admin" };

export default async function Page() {
  await requireSuperAdmin();
  return <AdminManager />;
}
