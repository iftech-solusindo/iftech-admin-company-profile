import type { ReactNode } from "react";

export default function StatusPage({
  title,
  children,
  actions,
}: {
  title: string;
  children: ReactNode;
  actions: ReactNode;
}) {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-6 py-16 text-center">
      <h1 className="type-h1">{title}</h1>
      <p className="mt-3 max-w-[48ch] text-pretty leading-7 text-body">
        {children}
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-2">{actions}</div>
    </div>
  );
}
