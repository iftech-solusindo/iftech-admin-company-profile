import type { Metadata } from "next";
import StatsPanel from "../../components/statspanel";

export const metadata: Metadata = { title: "Statistik" };

export default function Page() {
  return <StatsPanel />;
}
