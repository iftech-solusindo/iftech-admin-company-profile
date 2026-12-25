import type { Metadata } from "next";
import ProjectEditorPage from "../../../components/projectform";

export const metadata: Metadata = { title: "Tambah proyek" };

export default function Page() {
  return <ProjectEditorPage />;
}
