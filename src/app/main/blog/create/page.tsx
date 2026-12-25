import type { Metadata } from "next";
import BlogEditorPage from "../../../components/blogform";

export const metadata: Metadata = { title: "Tulis artikel" };

export default function Page() {
  return <BlogEditorPage />;
}
