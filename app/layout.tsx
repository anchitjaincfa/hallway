import type { Metadata } from "next";
import { Fraunces, Public_Sans } from "next/font/google";
import { AppShell } from "@/components/AppShell";
import "./globals.css";

const publicSans = Public_Sans({ subsets: ["latin"], variable: "--font-public-sans", display: "swap" });
const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Hallway: group rates for your building", template: "%s · Hallway" },
  description:
    "Neighbors in one apartment building join a local vendor's offer. Once enough units are in, the price drops for everyone. If the goal misses, nobody is charged.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${publicSans.variable} ${fraunces.variable}`}>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
