import Link from "next/link";

// Navigation only. Each page checks admin access itself.
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-6">
      <nav className="flex flex-wrap gap-5 font-semibold" aria-label="Admin">
        <Link href="/admin">Review</Link>
        <Link href="/admin/orders">Orders</Link>
        <Link href="/admin/shops">Shops</Link>
        <Link href="/admin/complaints">Complaints</Link>
        <Link href="/admin/products">Products</Link>
        <Link href="/admin/customers">Customers</Link>
        <Link href="/admin/reviews">Reviews</Link>
        <Link href="/admin/commissions">Commissions</Link>
        <Link href="/admin/setup">Setup</Link>
        <Link href="/admin/changes">Changes</Link>
      </nav>
      {children}
    </div>
  );
}
