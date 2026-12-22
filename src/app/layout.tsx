import type { Metadata, Viewport } from "next";
import "./globals.css";
import { fontVariables } from "./fonts";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { MobileNav } from "@/components/layout/MobileNav";
import { PublicChrome } from "@/components/layout/PublicChrome";
import { getAppUrl } from "@/lib/env";
import { AnnouncementBar } from "@/components/layout/AnnouncementBar";
import { themeCss } from "@/lib/theme";
import { getPlatformSettings } from "@/server/settings-cache";
import { IllustrationColorsProvider } from "@/components/kit/IllustrationColors";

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

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const settings = await getPlatformSettings();
  const { design } = settings;
  // Values are validated hex codes and fixed radii, never free text (D060).
  const theme = themeCss(design);

  return (
    <html lang="en" className={fontVariables}>
      {theme ? (
        <head>
          <style id="site-theme" dangerouslySetInnerHTML={{ __html: theme }} />
        </head>
      ) : null}
      <body className="flex min-h-screen flex-col">
        <a
          href="#main"
          className="sr-only rounded-lg bg-white px-4 py-2 text-sm font-semibold text-brand focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50"
        >
          Skip to content
        </a>
        <PublicChrome>
          {design.announcementOn && design.announcementText ? (
            <AnnouncementBar
              text={design.announcementText}
              link={design.announcementLink}
              tone={design.announcementTone}
            />
          ) : null}
          {settings.sampleContent ? (
            <p className="bg-ink px-4 py-2 text-center text-small text-white">
              <span className="font-semibold text-highlighter">Preview:</span> the tutors, classes
              and reviews shown here are sample content for demonstration and can&apos;t be booked.
            </p>
          ) : null}
          <Header />
        </PublicChrome>
        <main id="main" className="flex-1">
          <IllustrationColorsProvider
            value={{ brand: design.brandColor, highlight: design.highlightColor }}
          >
            {children}
          </IllustrationColorsProvider>
        </main>
        <PublicChrome>
          <Footer />
          <MobileNav />
          {/* Room for the phone bottom bar, so it never covers the page end. */}
          <div aria-hidden className="h-[calc(4.5rem+env(safe-area-inset-bottom))] shrink-0 md:hidden" />
        </PublicChrome>
      </body>
    </html>
  );
}
