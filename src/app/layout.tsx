import type { Metadata, Viewport } from "next";
import { Amiri, Anek_Malayalam } from "next/font/google";
import { CAPTURE_INSTALL } from "@/lib/install";
import { ServiceWorker } from "@/components/pwa";
import "./globals.css";

const body = Anek_Malayalam({ variable: "--font-body", subsets: ["malayalam", "latin"] });
const amiri = Amiri({ variable: "--font-amiri", subsets: ["arabic"], weight: "400", preload: false });

export const metadata: Metadata = {
  title: "40 ദിവസം നിസ്കാര ചലഞ്ച്",
  description: "അഞ്ച് നേരത്തെ നിസ്കാരം 40 ദിവസം മുടങ്ങാതെ",
  applicationName: "നിസ്കാരം 40",
  appleWebApp: { capable: true, title: "നിസ്കാരം 40", statusBarStyle: "default" },
  formatDetection: { telephone: false },
  robots: { index: false, follow: false },
  icons: { icon: "/icon-192.png", apple: "/apple-icon.png" },
};
export const viewport: Viewport = { themeColor: "#07402f", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ml" className={`${body.variable} ${amiri.variable}`}>
      <body className="min-h-dvh antialiased">
        <script dangerouslySetInnerHTML={{ __html: CAPTURE_INSTALL }} />
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
