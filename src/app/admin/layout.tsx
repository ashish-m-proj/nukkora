import Link from "next/link";

const links = [["/admin", "Review"], ["/admin/orders", "Orders"], ["/admin/shops", "Shops"], ["/admin/complaints", "Complaints"], ["/admin/products", "Products"], ["/admin/customers", "Customers"], ["/admin/reviews", "Reviews"], ["/admin/commissions", "Commissions"], ["/admin/setup", "Setup"], ["/admin/changes", "Changes"]];

// Navigation only. Each page checks admin access itself.
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-6">
      <header className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="" className="h-10 w-10 rounded-lg bg-white" />
        <p className="font-serif text-xl font-bold text-brand">Nukkora Admin</p>
      </header>
      <nav aria-label="Admin" className="flex gap-2 overflow-x-auto rounded-xl bg-brand p-2 text-sm font-semibold text-paper">
        {links.map(([href, label]) => <Link key={href} href={href} className="shrink-0 rounded-lg px-3 py-2 hover:bg-white/15">{label}</Link>)}
      </nav>
      {children}
    </div>
  );
}
