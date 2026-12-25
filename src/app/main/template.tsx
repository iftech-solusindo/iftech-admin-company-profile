import type { ReactNode } from "react";

// A template remounts on navigation, which replays the page transition.
export default function MainTemplate({ children }: { children: ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
