"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, Menu, Moon, Sun } from "lucide-react";
import { formatNumber } from "@/lib/format";
import { isCurrent, menu } from "@/lib/menu";
import { toggleTheme } from "@/lib/theme";
import { useSession } from "./adminlayout";

function Breadcrumb() {
  const pathname = usePathname();
  const page = menu
    .flatMap((group) => group.items)
    .find((item) => isCurrent(item.href, pathname));
  const action = pathname.endsWith("/create")
    ? "Baru"
    : pathname.endsWith("/edit")
      ? "Ubah"
      : null;

  if (!page) return null;
  return (
    <nav aria-label="Lokasi halaman" className="min-w-0 text-sm">
      <ol className="flex items-center gap-1.5">
        <li className="text-body max-sm:hidden">Admin</li>
        <li className="text-body max-sm:hidden" aria-hidden="true">
          <ChevronRight size={14} />
        </li>
        <li className={action ? "text-body" : "font-medium"}>
          {action ? (
            <Link href={page.href} className="hover:text-ink hover:underline">
              {page.name}
            </Link>
          ) : (
            <span aria-current="page">{page.name}</span>
          )}
        </li>
        {action && (
          <>
            <li className="text-body" aria-hidden="true">
              <ChevronRight size={14} />
            </li>
            <li aria-current="page" className="font-medium">
              {action}
            </li>
          </>
        )}
      </ol>
    </nav>
  );
}

function ServerStatus() {
  const {
    role,
    status: { data, error },
  } = useSession();
  const color = error ? "bg-bad" : data ? "bg-good" : "animate-pulse bg-body";
  const content = (
    <>
      <span
        aria-hidden="true"
        className={`h-2 w-2 shrink-0 rounded-full ${color}`}
      />
      <span role="status" className="whitespace-nowrap tabular-nums">
        {error
          ? "Basis data bermasalah"
          : data
            ? `Terhubung, ${formatNumber(data.latency)} ms`
            : "Memeriksa…"}
      </span>
    </>
  );
  const className =
    "flex min-h-9 items-center gap-2 rounded-lg px-2.5 text-[13px] text-body";

  return role === "SUPER_ADMIN" ? (
    <Link
      href="/main/monitor"
      title={error || "Buka status server Supabase"}
      className={`${className} transition-colors duration-150 hover:bg-(--hover) hover:text-ink`}
    >
      {content}
    </Link>
  ) : (
    <span title={error || undefined} className={className}>
      {content}
    </span>
  );
}

export default function Header({ onOpenMenu }: { onOpenMenu: () => void }) {
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-line bg-surface px-3 sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={onOpenMenu}
        aria-label="Buka menu"
        className="icon-button lg:hidden"
      >
        <Menu aria-hidden="true" size={19} />
      </button>

      <Breadcrumb />

      <div className="ml-auto flex shrink-0 items-center gap-1">
        <ServerStatus />
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Ganti mode terang atau gelap"
          title="Mode terang / gelap"
          className="icon-button"
        >
          <Moon aria-hidden="true" size={17} className="dark:hidden" />
          <Sun aria-hidden="true" size={17} className="hidden dark:block" />
        </button>
      </div>
    </header>
  );
}
