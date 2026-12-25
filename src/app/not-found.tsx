import Link from "next/link";
import StatusPage from "./components/statuspage";

export default function NotFound() {
  return (
    <StatusPage
      title="Halaman tidak ditemukan"
      actions={
        <Link href="/main" className="button button-primary">
          Ke dasbor
        </Link>
      }
    >
      Alamatnya mungkin salah ketik, atau halamannya sudah dipindahkan.
    </StatusPage>
  );
}
