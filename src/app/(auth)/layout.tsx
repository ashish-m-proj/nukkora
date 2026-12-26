export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="card mx-auto grid max-w-4xl overflow-hidden md:grid-cols-2">
      <div className="relative min-h-36 bg-brand text-paper">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/art/hero.jpg" alt="" className="absolute inset-0 h-full w-full object-cover opacity-50" />
        <div className="relative flex h-full flex-col justify-end p-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="" className="mb-3 hidden h-16 w-16 rounded-xl bg-white p-1 md:block" />
          <p className="font-serif text-2xl font-bold">Shop local. Grow together.</p>
        </div>
      </div>
      <div className="p-6 md:p-10">{children}</div>
    </div>
  );
}
