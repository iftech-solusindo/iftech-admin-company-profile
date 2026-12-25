import type { Metadata } from "next";
import { requireSuperAdmin } from "@/lib/auth";
import ActivityList from "../../components/activitylist";

export const metadata: Metadata = { title: "Log Aktivitas" };

export default async function Page() {
  await requireSuperAdmin();
  return <ActivityList />;
}
