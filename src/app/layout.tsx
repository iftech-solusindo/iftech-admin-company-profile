import type { Metadata } from "next";
import { Libre_Franklin } from "next/font/google";
import {
  CircleCheck,
  CircleX,
  Info,
  LoaderCircle,
  TriangleAlert,
} from "lucide-react";
import { Toaster } from "sonner";
import { themeScript } from "@/lib/theme";
import InlineScript from "./components/inlinescript";
import "./globals.css";

const franklin = Libre_Franklin({
  variable: "--font-franklin",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Admin IFTECH", template: "%s | Admin IFTECH" },
  description: "Panel admin website IFTECH Solusindo.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      suppressHydrationWarning
      className={`${franklin.variable} h-full antialiased`}
    >
      <head>
        <InlineScript html={themeScript} />
      </head>
      <body className="min-h-full">
        {children}
        <Toaster
          position="top-right"
          closeButton
          duration={5000}
          offset={16}
          mobileOffset={12}
          style={{ fontFamily: "inherit" }}
          containerAriaLabel="Pemberitahuan"
          icons={{
            success: <CircleCheck size={19} className="text-good" />,
            error: <CircleX size={19} className="text-bad" />,
            warning: <TriangleAlert size={19} className="text-warn" />,
            info: <Info size={19} className="text-accent" />,
            loading: <LoaderCircle size={19} className="animate-spin" />,
          }}
          toastOptions={{
            closeButtonAriaLabel: "Tutup pemberitahuan",
            classNames: {
              toast: "rounded-lg! items-start! gap-3!",
              title: "text-sm! font-semibold!",
              description: "mt-0.5! text-sm! leading-5! text-body!",
              actionButton: "rounded-md! bg-brand! text-[#171717]!",
            },
          }}
        />
      </body>
    </html>
  );
}
