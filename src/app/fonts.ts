import { Anek_Bangla, Anek_Latin, Hind_Siliguri } from "next/font/google";

/*
  Type for the "senior's notes" design system (see DESIGN.md).

  - Anek Latin + Anek Bangla: display (headings, prices, logo). One family drawn
    for both scripts, with a width axis so headlines can go a little narrow on
    a 360px phone instead of dropping a size.
  - Hind Siliguri: body text in both scripts.

  Only the Latin files are preloaded. Bengali files are still declared (by
  unicode-range) and download only when a page actually shows Bangla text.
*/

export const anekLatin = Anek_Latin({
  subsets: ["latin"],
  axes: ["wdth"],
  display: "swap",
  variable: "--font-anek-latin",
});

export const anekBangla = Anek_Bangla({
  subsets: ["bengali"],
  axes: ["wdth"],
  display: "swap",
  preload: false,
  variable: "--font-anek-bangla",
});

export const hindSiliguri = Hind_Siliguri({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
  variable: "--font-hind-siliguri",
});

export const fontVariables = [
  anekLatin.variable,
  anekBangla.variable,
  hindSiliguri.variable,
].join(" ");
