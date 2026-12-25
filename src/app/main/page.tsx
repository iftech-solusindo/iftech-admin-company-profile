import type { Metadata } from "next";
import Dashboard from "../components/dashboard";

export const metadata: Metadata = { title: "Dasbor" };

export default function Page() {
  return <Dashboard />;
}
