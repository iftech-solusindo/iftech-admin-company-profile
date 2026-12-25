import type { Metadata } from "next";
import BlogEditorPage from "../../../../components/blogform";

export const metadata: Metadata = { title: "Ubah artikel" };

export default async function Page({
  params,
}: PageProps<"/main/blog/[id]/edit">) {
  const { id } = await params;
  return <BlogEditorPage id={id} />;
}
