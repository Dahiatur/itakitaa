import type { Metadata, Viewport } from "next";
import "./globals.css";
import { fontVariables } from "./fonts";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { MobileNav } from "@/components/layout/MobileNav";
import { SiteChrome } from "@/components/layout/SiteChrome";
import { getAppUrl } from "@/lib/env";
import { isSampleContentEnabled } from "@/server/demo/sample-content";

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
  themeColor: "#FFFFFF",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={fontVariables}>
      <body className="flex min-h-screen flex-col pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0">
        <a
          href="#main"
          className="sr-only rounded-lg bg-white px-4 py-2 text-sm font-semibold text-brand focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50"
        >
          Skip to content
        </a>
        <SiteChrome>
        {isSampleContentEnabled() ? (
          <p className="bg-ink px-4 py-2 text-center text-small text-white">
            <span className="font-semibold text-highlighter">Preview:</span> the tutors, classes
            and reviews shown here are sample content for demonstration and can&apos;t be booked.
          </p>
        ) : null}
        <Header />
        </SiteChrome>
        <main id="main" className="flex-1">
          {children}
        </main>
        <SiteChrome>
          <Footer />
          <MobileNav />
        </SiteChrome>
      </body>
    </html>
  );
}
