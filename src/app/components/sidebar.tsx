"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LoaderCircle, LogOut } from "lucide-react";
import { isCurrent, menu } from "@/lib/menu";
import { sendJson, toastError } from "@/lib/request";
import { ROLES } from "@/lib/validation";
import { useSession } from "./adminlayout";
import Brand from "./brand";

export default function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { username, role, status } = useSession();
  const newMessages = status.data?.newMessages ?? 0;
  const pathname = usePathname();
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);

  async function logout() {
    setLeaving(true);
    try {
      await sendJson("/api/auth/logout", "POST", {});
      router.replace("/auth/login");
      router.refresh();
    } catch (error) {
      toastError("Gagal keluar", error);
      setLeaving(false);
    }
  }

  return (
    <div className="flex h-full flex-col">
      <Link
        href="/main"
        onClick={onNavigate}
        aria-label="IFTECH Solusindo, ke dasbor"
        className="flex h-14 shrink-0 items-center px-5 -outline-offset-2"
      >
        <Brand />
      </Link>

      <nav
        aria-label="Menu admin"
        className="flex-1 space-y-6 overflow-y-auto px-3 py-3"
      >
        {menu.map((group) => (
          <div key={group.label}>
            <p className="px-2.5 pb-1.5 text-xs text-body">{group.label}</p>
            <ul className="space-y-0.5">
              {group.items
                .filter((item) => !item.superAdmin || role === "SUPER_ADMIN")
                .map(({ name, href, icon: Icon }) => {
                  const active = isCurrent(href, pathname);
                  return (
                    <li key={href}>
                      <Link
                        href={href}
                        onClick={onNavigate}
                        aria-current={active ? "page" : undefined}
                        className={`flex min-h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium transition-colors duration-150 pointer-coarse:min-h-11 ${
                          active
                            ? "bg-brand/[0.13] text-ink"
                            : "text-body hover:bg-(--hover) hover:text-ink"
                        }`}
                      >
                        <Icon
                          aria-hidden="true"
                          size={17}
                          strokeWidth={1.9}
                          className={active ? "text-accent" : ""}
                        />
                        {name}
                        {href === "/main/contact" && newMessages > 0 && (
                          <span className="ml-auto min-w-5 rounded-full bg-brand px-1.5 text-center text-xs font-semibold leading-5 tabular-nums text-[#171717]">
                            {newMessages > 99 ? "99+" : newMessages}
                            <span className="sr-only"> pesan baru</span>
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="flex items-center gap-2.5 border-t border-line p-3 pl-5">
        <span
          aria-hidden="true"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand/15 text-sm font-semibold uppercase text-accent"
        >
          {username[0]}
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate text-sm font-medium">{username}</span>
          <span className="text-xs text-body">{ROLES[role]}</span>
        </span>
        <button
          type="button"
          onClick={logout}
          disabled={leaving}
          aria-label="Keluar"
          title="Keluar"
          className="icon-button"
        >
          {leaving ? (
            <LoaderCircle
              aria-hidden="true"
              size={17}
              className="animate-spin"
            />
          ) : (
            <LogOut aria-hidden="true" size={17} />
          )}
        </button>
      </div>
    </div>
  );
}
