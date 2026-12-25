import type { Metadata } from "next";
import AccountPanel from "../../components/accountpanel";

export const metadata: Metadata = { title: "Akun Saya" };

export default function Page() {
  return <AccountPanel />;
}
