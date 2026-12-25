import Link from "next/link";
export default function Home() {
  return (
    <section className="max-w-xl space-y-5">
      <h1 className="text-4xl font-extrabold">Your neighbourhood shops, online.</h1>
      <p>Nukkora is getting ready in Patna. You can create your account now.</p>
      <Link href="/signup" className="button inline-block">Create account</Link>
    </section>
  );
}
