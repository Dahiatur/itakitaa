import type { Metadata } from "next";
import { Big_Shoulders } from "next/font/google";
import "./flyer.css";

const bigShoulders = Big_Shoulders({
  subsets: ["latin"],
  axes: ["opsz"],
  display: "swap",
  variable: "--font-big-shoulders",
});

export const metadata: Metadata = {
  title: "Demo redesign",
  robots: { index: false, follow: false },
};

export default function DemoLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <div className={`fw ${bigShoulders.variable}`}>{children}</div>;
}
