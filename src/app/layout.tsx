import type { Metadata } from "next";
import {Cormorant_Garamond, Jost} from "next/font/google";
import type { ReactNode } from "react";
import { previewRobots } from "@/lib/storefront-seo";
import "./globals.css";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"], weight: ["400", "500"], style: ["normal", "italic"],
  variable: "--sj-cormorant", display: "swap",
});
const jost = Jost({
  subsets: ["latin"], weight: ["400", "500", "600"],
  variable: "--sj-jost", display: "swap",
});

export const metadata: Metadata = {
  title: "Sanjora Atelier",
  robots: previewRobots,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en-IN" className={cormorant.variable + " " + jost.variable}><body>{children}</body></html>;
}
