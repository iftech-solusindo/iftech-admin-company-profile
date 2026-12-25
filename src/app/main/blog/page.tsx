import type { Metadata } from "next";
import BlogList from "../../components/bloglist";

export const metadata: Metadata = { title: "Blog" };

export default function Page() {
  return <BlogList />;
}
