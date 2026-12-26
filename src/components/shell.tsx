"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const icons = {
  home: "M3 11 12 3l9 8M5 10v10h5v-6h4v6h5V10", cart: "M3 4h2l2 11h11l2-8H6M9 20h.01M17 20h.01",
  orders: "M7 4h10v17H7zM10 2h4v4h-4zM10 11h4M10 15h4", heart: "M12 20 4 12a5 5 0 0 1 8-6 5 5 0 0 1 8 6z",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21c1-8 15-8 16 0", box: "M3 8l9-5 9 5v9l-9 5-9-5zM3 8l9 5 9-5M12 13v9",
  bell: "M6 16V10a6 6 0 0 1 12 0v6l2 2H4zM10 21h4", store: "M4 10v10h16V10M3 10l2-6h14l2 6zM9 20v-6h6v6",
};

function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2 font-serif text-2xl font-bold">
      <svg viewBox="0 0 24 24" className="h-8 w-8" aria-hidden="true">
        <path d="M4 8h16l-1 13H5z" fill="currentColor" />
        <path d="M8 9V7a4 4 0 0 1 8 0v2" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="m9 14 2 2 4-5" fill="none" stroke="#e8a93b" strokeWidth="2" />
      </svg>
      Nukkora
    </Link>
  );
}

// Shop pages get shop navigation; everything else gets customer navigation.
export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const shop = path.match(/^\/merchant\/([0-9a-f-]{36})/)?.[1];
  const items: [string, string, keyof typeof icons][] = shop
    ? [[`/merchant/${shop}`, "My shop", "store"], [`/merchant/${shop}/orders`, "Orders", "orders"],
       [`/merchant/${shop}/products`, "Products", "box"], ["/notifications", "Alerts", "bell"], ["/", "Home", "home"]]
    : [["/", "Home", "home"], ["/cart", "Cart", "cart"], ["/orders", "Orders", "orders"],
       ["/saved", "Saved", "heart"], ["/account", "Account", "user"]];

  const links = (style: string, active: string) => items.map(([href, label, icon]) => (
    <Link key={href} href={href} aria-current={path === href ? "page" : undefined} className={`${style} ${path === href ? active : ""}`}>
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={icons[icon]} />
      </svg>
      {label}
    </Link>
  ));

  return (
    <div className="min-h-screen md:pl-56">
      <aside className="fixed inset-y-0 left-0 hidden w-56 flex-col gap-8 bg-brand p-4 text-paper md:flex">
        <Logo />
        <nav aria-label="Main" className="flex flex-col gap-1">{links("flex items-center gap-3 rounded-xl px-3 py-2.5 font-semibold", "bg-white/15")}</nav>
        <p className="mt-auto font-serif italic text-cream">Shop local. Grow together.</p>
      </aside>
      <header className="flex justify-center p-4 text-brand md:hidden"><Logo /></header>
      <main className="mx-auto max-w-5xl px-4 pb-28 pt-2 md:px-8 md:py-10">{children}</main>
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 grid grid-cols-5 border-t border-ink/10 bg-paper pb-[env(safe-area-inset-bottom)] md:hidden">
        {links("flex flex-col items-center gap-1 py-2 text-xs font-semibold text-ink/60", "!text-brand")}
      </nav>
    </div>
  );
}
