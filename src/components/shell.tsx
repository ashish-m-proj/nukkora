"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "@/features/auth/actions";

const icons = {
  home: "M3 11 12 3l9 8M5 10v10h5v-6h4v6h5V10", cart: "M3 4h2l2 11h11l2-8H6M9 20h.01M17 20h.01",
  orders: "M7 4h10v17H7zM10 2h4v4h-4zM10 11h4M10 15h4", heart: "M12 20 4 12a5 5 0 0 1 8-6 5 5 0 0 1 8 6z",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21c1-8 15-8 16 0", box: "M3 8l9-5 9 5v9l-9 5-9-5zM3 8l9 5 9-5M12 13v9",
  bell: "M6 16V10a6 6 0 0 1 12 0v6l2 2H4zM10 21h4", store: "M4 10v10h16V10M3 10l2-6h14l2 6zM9 20v-6h6v6",
};

function Logo({ wide = "" }: { wide?: string }) {
  return (
    <Link href="/" className="flex items-center gap-2 font-serif text-2xl font-bold">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.png" alt="" className="h-10 w-10 rounded-lg bg-white p-1" />
      <span className={wide}>Nukkora</span>
    </Link>
  );
}

type Item = [string, string, keyof typeof icons];
type Group = [string, Item[]];

// Shop pages get shop navigation, admin pages admin navigation, everything else customer navigation.
export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const shop = path.match(/^\/merchant\/([0-9a-f-]{36})/)?.[1];
  const admin = path.startsWith("/admin") && path !== "/admin/mfa";
  const panel = admin || !!shop;
  const groups: Group[] = admin ? [
    ["Overview", [["/admin", "Dashboard", "home"]]],
    ["Operations", [["/admin/orders", "Orders", "orders"], ["/admin/complaints", "Complaints", "bell"], ["/admin/changes", "Change requests", "orders"]]],
    ["Marketplace", [["/admin/shops", "Shops", "store"], ["/admin/products", "Products", "box"], ["/admin/customers", "Customers", "user"], ["/admin/reviews", "Reviews", "heart"]]],
    ["Platform", [["/admin/commissions", "Commissions", "cart"], ["/admin/setup", "Service areas", "box"]]],
  ] : shop ? [
    ["Your shop", [[`/merchant/${shop}`, "Overview", "store"], [`/merchant/${shop}/orders`, "Orders", "orders"], [`/merchant/${shop}/products`, "Products", "box"]]],
    ["Manage", [[`/merchant/${shop}/settings`, "Settings", "user"], ["/notifications", "Alerts", "bell"], ["/", "Marketplace", "home"]]],
  ] : [["", [["/", "Home", "home"], ["/cart", "Cart", "cart"], ["/orders", "Orders", "orders"], ["/saved", "Saved", "heart"], ["/account", "Account", "user"]]]];
  const items = groups.flatMap(([, list]) => list);

  const link = ([href, label, icon]: Item, style: string, on: string, text = "") => (
    <Link key={href} href={href} title={label} aria-current={path === href ? "page" : undefined} className={`${style} ${path === href ? on : ""}`}>
      <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icons[icon]} /></svg>
      <span className={text}>{label}</span>
    </Link>
  );
  const menu = "absolute right-0 top-full z-30 mt-2 w-60 rounded-xl border border-brand/15 bg-paper p-2 text-sm text-brand shadow-lg";

  return (
    <div className={`min-h-screen ${panel ? "md:pl-16 lg:pl-60" : ""}`}>
      {panel && (
        <aside className="fixed inset-y-0 left-0 z-20 hidden w-16 flex-col gap-5 overflow-y-auto bg-brand p-2 text-paper md:flex lg:w-60 lg:p-4">
          <Logo wide="sr-only lg:not-sr-only" />
          <nav aria-label="Main" className="flex flex-col gap-4">
            {groups.map(([title, list]) => (
              <div key={title} className="flex flex-col gap-0.5">
                <p className="hidden px-3 text-xs text-cream/70 lg:block">{title}</p>
                {list.map((i) => link(i, "flex items-center justify-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold hover:bg-white/10 lg:justify-start", "bg-white/15", "sr-only lg:not-sr-only"))}
              </div>
            ))}
          </nav>
        </aside>
      )}
      <header className={`sticky top-0 z-10 flex items-center gap-3 border-b border-brand/10 bg-paper px-4 py-2.5 text-brand md:px-8 ${panel ? "" : "justify-center md:justify-start"}`}>
        {panel ? (
          <>
            <p className="min-w-0 truncate font-serif text-lg font-bold">{items.find(([href]) => href === path)?.[1] ?? "Nukkora"}<span className="ml-2 font-sans text-xs font-normal text-ink/60">{admin ? "Admin" : "Shop workspace"}</span></p>
            <Link href="/notifications" aria-label="Notifications" className="ml-auto rounded-lg p-2 hover:bg-cream"><svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d={icons.bell} /></svg></Link>
            <details key={`p${path}`} className="relative">
              <summary aria-label="Account menu" className="list-none cursor-pointer rounded-lg p-2 hover:bg-cream"><svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d={icons.user} /></svg></summary>
              <div className={menu}>
                <Link href="/account" className="block rounded-lg p-2.5 hover:bg-cream">Your account</Link>
                <Link href="/" className="block rounded-lg p-2.5 hover:bg-cream">View marketplace</Link>
                <form action={signOut}><button className="w-full rounded-lg p-2.5 text-left text-danger hover:bg-cream">Log out</button></form>
              </div>
            </details>
            <details key={`m${path}`} className="relative md:hidden">
              <summary className="list-none cursor-pointer rounded-lg border border-brand/25 px-3 py-1.5 text-sm font-bold">Menu</summary>
              <nav aria-label="All pages" className={`${menu} max-h-[70vh] overflow-y-auto`}>{items.map((i) => link(i, "flex items-center gap-3 rounded-lg p-2.5 font-semibold", "bg-cream"))}</nav>
            </details>
          </>
        ) : (
          <>
            <Logo />
            <form action="/" role="search" className="ml-4 hidden max-w-md flex-1 md:block"><input className="field w-full !py-2 text-sm" type="search" name="q" minLength={2} maxLength={60} aria-label="Search" placeholder="Search groceries, vegetables, stationery…" /></form>
            <nav aria-label="Main" className="ml-auto hidden gap-5 md:flex">{items.map((i) => link(i, "flex items-center gap-2 text-sm font-semibold", "underline underline-offset-8", "sr-only lg:not-sr-only"))}</nav>
          </>
        )}
      </header>
      <main className="mx-auto max-w-7xl px-4 pb-28 pt-4 md:px-8 md:py-8">{children}{!panel && <p className="mt-10 text-center text-sm"><Link href="/help" className="underline">Help, refunds and privacy</Link></p>}</main>
      <nav aria-label="Primary" className="fixed inset-x-0 bottom-0 z-10 flex border-t border-ink/10 bg-paper pb-[env(safe-area-inset-bottom)] md:hidden">
        {(admin ? [items[0], items[1], items[4], items[2]] : items.slice(0, shop ? 4 : 5)).map((i) => link(i, "flex flex-1 flex-col items-center gap-1 border-t-2 border-transparent py-2 text-xs font-semibold text-ink/60", "!border-brand !text-brand"))}
      </nav>
    </div>
  );
}
