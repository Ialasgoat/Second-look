import "@fontsource-variable/atkinson-hyperlegible-next";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Nav } from "@/components/ui";

export const metadata: Metadata = {
  title: "Second Look",
  description: "Compare an apartment at move-in and move-out",
  icons: { icon: "data:," },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#15262c" };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Nav />
        {children}
      </body>
    </html>
  );
}
