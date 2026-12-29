"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { RATING_TEXT } from "@/lib/types";

const STEPS = [
  ["/", "Move-in"],
  ["/walk", "Move-out"],
  ["/review", "Review"],
  ["/report", "Report"],
  ["/ai-check", "AI check"],
] as const;

export function Nav() {
  const path = usePathname();
  return (
    <nav className="nav" aria-label="Steps">
      <strong>Second Look</strong>
      <div>
        {STEPS.map(([href, name]) => (
          <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>{name}</Link>
        ))}
      </div>
    </nav>
  );
}

export const ErrorBar = ({ text }: { text: string }) => (text ? <p className="error" role="alert">{text}</p> : null);

export const Rating = ({ n, empty = "Not rated" }: { n: number | null; empty?: string }) =>
  n === null ? <span className="rating none">{empty}</span> : <span className={`rating r${n}`}><b>{n}</b> {RATING_TEXT[n]}</span>;

export const Photo = ({ name, alt }: { name: string | null; alt: string }) =>
  // eslint-disable-next-line @next/next/no-img-element
  name ? <img className="photo" src={`/api/photo/${name}`} alt={alt} /> : <div className="photo empty">No {alt.toLowerCase()}</div>;

export function PhotoButton({ children, busy, onFile }: { children: ReactNode; busy: boolean; onFile: (f: File) => void }) {
  return (
    <label className={`btn quiet file${busy ? " busy" : ""}`}>
      {busy ? "Saving photo" : children}
      <input
        type="file"
        accept="image/*"
        disabled={busy}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
          e.target.value = "";
        }}
      />
    </label>
  );
}

export const NoRecord = () => (
  <main className="page">
    <h1>No move-in record yet</h1>
    <p>Load one first, then come back here.</p>
    <Link className="btn" href="/">Load a move-in record</Link>
  </main>
);
