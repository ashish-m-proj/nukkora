import "@fontsource-variable/manrope";
import "./globals.css";
import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Nukkora", description: "Shop from your neighbourhood stores." };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN"><body>
      <header className="border-b-4 border-marigold bg-white">
        <nav className="mx-auto flex max-w-5xl justify-between p-4">
          <Link href="/" className="text-xl font-extrabold text-brand">Nukkora</Link>
          <div className="flex gap-5">
            <Link href="/cart" className="font-semibold">Cart</Link>
            <Link href="/account" className="font-semibold">Account</Link>
          </div>
        </nav>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-10">{children}</main>
    </body></html>
  );
}
