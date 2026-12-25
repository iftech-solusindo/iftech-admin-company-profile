import type { Metadata } from "next";
import MessageList from "../../components/messagelist";

export const metadata: Metadata = { title: "Pesan Masuk" };

export default function Page() {
  return <MessageList />;
}
