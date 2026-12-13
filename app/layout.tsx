import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Hallway",
  description: "Group rates for one apartment building at a time.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
