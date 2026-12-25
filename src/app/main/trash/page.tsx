import type { Metadata } from "next";
import TrashList from "../../components/trashlist";

export const metadata: Metadata = { title: "Tempat Sampah" };

export default function Page() {
  return <TrashList />;
}
