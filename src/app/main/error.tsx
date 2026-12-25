"use client";

import { useEffect } from "react";
import StatusPage from "../components/statuspage";

export default function ErrorPage({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => console.error(error), [error]);

  return (
    <StatusPage
      title="Halaman gagal dimuat"
      actions={
        <button type="button" onClick={retry} className="button button-primary">
          Coba lagi
        </button>
      }
    >
      Server atau basis data sedang bermasalah.
      {error.digest && ` Kode untuk laporan: ${error.digest}.`}
    </StatusPage>
  );
}
