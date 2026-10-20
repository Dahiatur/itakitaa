import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { getAppUrl } from "@/lib/env";

export const metadata: Metadata = {
  metadataBase: new URL(getAppUrl()),
  title: {
    default: "itakitaa — find a student who gets it",
    template: "%s · itakitaa",
  },
  description:
    "1-on-1 peer tutoring from verified university students in Bangladesh. Same syllabus, same exam pressure, someone who actually gets it.",
  applicationName: "itakitaa",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#FFF8EF",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col">
        <Header />
        <main className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
