import type { Metadata } from "next";
import type { ReactNode } from "react";
import { previewRobots } from "@/lib/storefront-seo";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sanjora Atelier",
  robots: previewRobots,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en-IN"><body>{children}</body></html>;
}
