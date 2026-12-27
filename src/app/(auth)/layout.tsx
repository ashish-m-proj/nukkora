export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto grid max-w-5xl overflow-hidden rounded-2xl border border-brand/15 bg-paper md:min-h-[34rem] md:grid-cols-[1.1fr_1fr]">
      <div className="relative min-h-32 bg-brand text-paper">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/art/hero.jpg" alt="" className="absolute inset-0 h-full w-full object-cover opacity-40" />
        <div className="relative flex h-full flex-col justify-end gap-2 p-6 md:p-10">
          <p className="font-serif text-2xl font-bold md:text-4xl">Shop local. Grow together.</p>
          <p className="hidden text-cream md:block">Order from the shops in your own neighbourhood.</p>
        </div>
      </div>
      <div className="flex flex-col justify-center p-6 md:p-10">{children}</div>
    </div>
  );
}
