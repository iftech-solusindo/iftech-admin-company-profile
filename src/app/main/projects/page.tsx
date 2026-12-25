import type { Metadata } from "next";
import ProjectList from "../../components/projectlist";

export const metadata: Metadata = { title: "Proyek" };

export default function Page() {
  return <ProjectList />;
}
