import type { Metadata, Viewport } from "next";
import { Geist_Mono, Orbitron, Sora } from "next/font/google";

import { Backdrop } from "@/components/layout/Backdrop";

import "./globals.css";

// Sora: clean, geometric body text. Orbitron: futuristic display font (logo, big numbers).
const sora = Sora({
  variable: "--font-sora",
  subsets: ["latin"],
});

const orbitron = Orbitron({
  variable: "--font-orbitron",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Quittie",
    template: "%s · Quittie",
  },
  description: "Split the bill. Stay quitt.",
};

export const viewport: Viewport = {
  themeColor: "#020b24",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${sora.variable} ${orbitron.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col font-sans">
        <Backdrop />
        {children}
      </body>
    </html>
  );
}
