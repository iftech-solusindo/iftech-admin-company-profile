"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import type { RoleName } from "@/lib/validation";
import { Dialog } from "./dialog";
import Header from "./header";
import Sidebar from "./sidebar";
import { useApi } from "./useapi";

interface Session {
  username: string;
  role: RoleName;
  /** Database check, shared by the header and the message count. */
  status: ReturnType<typeof useStatus>;
}

function useStatus() {
  return useApi<{ latency: number; newMessages: number }>(
    "/api/health",
    60_000,
  );
}

const SessionContext = createContext<Session | null>(null);

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession needs AdminLayout");
  return session;
}

export default function AdminLayout({
  username,
  role,
  children,
}: {
  username: string;
  role: RoleName;
  children: ReactNode;
}) {
  const status = useStatus();
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  return (
    <SessionContext value={{ username, role, status }}>
      <div className="min-h-screen">
        <a
          href="#konten"
          className="button button-primary fixed left-4 top-4 z-50 -translate-y-24 focus:translate-y-0"
        >
          Langsung ke isi
        </a>

        <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-line bg-surface lg:block">
          <Sidebar />
        </aside>

        <Dialog
          open={menuOpen}
          onClose={closeMenu}
          title="Menu admin"
          variant="dialog-menu"
        >
          <div className="relative h-full">
            <button
              type="button"
              onClick={closeMenu}
              aria-label="Tutup menu"
              className="icon-button absolute right-2 top-2.5"
            >
              <X aria-hidden="true" size={20} />
            </button>
            <Sidebar onNavigate={closeMenu} />
          </div>
        </Dialog>

        <div className="lg:pl-60">
          <Header onOpenMenu={() => setMenuOpen(true)} />
          <main
            id="konten"
            className="mx-auto max-w-[1200px] px-4 py-7 sm:px-6 sm:py-8 lg:px-8"
          >
            {children}
          </main>
        </div>
      </div>
    </SessionContext>
  );
}
