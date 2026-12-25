import type { Metadata } from "next";
import TechnologyManager from "../../components/techmanager";

export const metadata: Metadata = { title: "Teknologi" };

export default function Page() {
  return <TechnologyManager />;
}
