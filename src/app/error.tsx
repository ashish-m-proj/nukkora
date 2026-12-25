"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (<div className="space-y-4"><p>This page could not load. Check your connection and try again.</p>
    <button className="button" onClick={reset}>Try again</button></div>);
}
