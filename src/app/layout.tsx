import "@fontsource-variable/manrope";
import "@fontsource-variable/lora";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import { Shell } from "@/components/shell";

export const metadata: Metadata = { title: "Nukkora", description: "Shop from your neighbourhood stores." };
export const viewport: Viewport = { themeColor: "#1f3d2b", viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en-IN"><body><Shell>{children}</Shell></body></html>;
}
