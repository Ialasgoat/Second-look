"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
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

type Shot = { name: string | null; alt: string };

/** Tapping a photo opens it large. Pass the matching shots in `beside` to compare them together. */
export function Photo({ name, alt, title, beside }: Shot & { title: string; beside?: Shot[] }) {
  const [open, setOpen] = useState(false);
  if (!name) return <div className="photo empty">No {alt.toLowerCase()}</div>;
  return (
    <>
      <button type="button" className="zoom" aria-label={`Enlarge ${alt.toLowerCase()}, ${title}`} onClick={() => setOpen(true)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="photo" src={`/api/photo/${name}`} alt={alt} />
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9.5 2.5h4v4M13.5 2.5 9 7M6.5 13.5h-4v-4M2.5 13.5 7 9" /></svg>
      </button>
      {open && <Viewer title={title} shots={beside ?? [{ name, alt }]} onClose={() => setOpen(false)} />}
    </>
  );
}

function Viewer({ title, shots, onClose }: { title: string; shots: Shot[]; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!box.current?.open) box.current?.showModal(); }, []);
  const shown = shots.filter((p) => p.name);
  return (
    <dialog ref={box} className="viewer" aria-label={`Photos of ${title}`} onClose={onClose} onClick={(e) => e.target === e.currentTarget && box.current?.close()}>
      <div className="viewer-top"><strong>{title}</strong><button type="button" onClick={() => box.current?.close()}>Close</button></div>
      <div className={`viewer-shots${shown.length > 1 ? " two" : ""}`}>
        {shown.map((p) => (
          // eslint-disable-next-line @next/next/no-img-element
          <figure key={p.alt}><img src={`/api/photo/${p.name}`} alt={p.alt} /><figcaption>{p.alt}</figcaption></figure>
        ))}
      </div>
    </dialog>
  );
}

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
