import Link from "next/link";

export default function NotFound() {
  return (
    <div className="space-y-3">
      <h1 className="text-3xl font-extrabold">We could not find that</h1>
      <p>The shop or page may no longer be available.</p>
      <Link className="button inline-block" href="/">See shops</Link>
    </div>
  );
}
