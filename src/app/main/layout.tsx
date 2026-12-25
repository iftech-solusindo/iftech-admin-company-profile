import { after } from "next/server";
import { redirect } from "next/navigation";
import { getAdmin } from "@/lib/auth";
import { runDailyMaintenance } from "@/lib/maintenance";
import AdminLayout from "../components/adminlayout";

export default async function MainLayout({ children }: LayoutProps<"/main">) {
  const admin = await getAdmin();
  if (!admin) redirect("/auth/login");

  after(runDailyMaintenance);
  return (
    <AdminLayout username={admin.username} role={admin.role}>
      {children}
    </AdminLayout>
  );
}
