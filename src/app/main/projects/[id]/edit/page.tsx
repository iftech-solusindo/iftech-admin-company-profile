import type { Metadata } from "next";
import ProjectEditorPage from "../../../../components/projectform";

export const metadata: Metadata = { title: "Ubah proyek" };

export default async function Page({
  params,
}: PageProps<"/main/projects/[id]/edit">) {
  const { id } = await params;
  return <ProjectEditorPage id={id} />;
}
