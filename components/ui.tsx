"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { RATING_TEXT } from "@/lib/types";

const STEPS = [
  ["/", "Move-in"],
  ["/walk", "Move-out"],
  ["/review", "Review"],
  ["/report", "Report"],
  ["/ai-check", "AI check"],
] as const;

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
let turn = 0;

/** A lifeless copy of what's on screen, laid exactly over it. */
function copyOfPage(main: HTMLElement) {
  const at = main.getBoundingClientRect();
  const copy = main.cloneNode(true) as HTMLElement;
  // Drop what's off screen, so the copy stays light on long pages.
  const real = main.querySelectorAll<HTMLElement>(".card, .list li, .entry, .room");
  const fake = copy.querySelectorAll<HTMLElement>(".card, .list li, .entry, .room");
  real.forEach((el, i) => {
    const r = el.getBoundingClientRect();
    if (r.bottom > -100 && r.top < innerHeight + 100) return;
    fake[i].style.height = `${r.height}px`;
    fake[i].replaceChildren();
  });
  // Copies lose typed text and embedded pages, so carry those across.
  const typed = copy.querySelectorAll("textarea");
  main.querySelectorAll("textarea").forEach((t, i) => { if (typed[i]) typed[i].value = t.value; });
  const frame = main.querySelector<HTMLIFrameElement>("iframe");
  const page = frame?.contentDocument;
  if (frame && page) {
    const box = document.createElement("div");
    box.className = frame.className;
    box.style.cssText = `height:${frame.offsetHeight}px;overflow:hidden`;
    box.attachShadow({ mode: "open" }).append(...[...page.querySelectorAll("style"), page.body].map((n) => document.importNode(n, true)));
    copy.querySelector("iframe")?.replaceWith(box);
  }
  copy.style.cssText = `position:absolute;top:${at.top}px;left:${at.left}px;width:${at.width}px;margin:0`;
  const ghost = document.createElement("div");
  ghost.className = "ghost";
  ghost.inert = true;
  ghost.setAttribute("aria-hidden", "true");
  ghost.append(copy);
  return ghost;
}

/**
 * Makes a change with one soft fade. A copy of the old view covers the page until `ready` says the new
 * one is complete, then dissolves, so nothing flashes, resizes or slides.
 */
export async function smoothly(change: () => void, ready: () => boolean = () => true) {
  const main = document.querySelector<HTMLElement>("main");
  if (still() || !main) return change();
  const mine = ++turn;
  const old = [...document.querySelectorAll(".ghost")];
  // On a quick second tap the page may still be empty. Keep the copy that's already up.
  if (main.childElementCount || !old.length) {
    document.body.append(copyOfPage(main));
    old.forEach((g) => g.remove());
  } else old.forEach((g) => g.getAnimations().forEach((x) => x.cancel()));
  change();

  const wait = async (ok: () => boolean, ms: number) => {
    const end = performance.now() + ms;
    while (!ok() && mine === turn && performance.now() < end) await new Promise(requestAnimationFrame);
  };
  const seen = (i: HTMLImageElement) => i.complete || i.getBoundingClientRect().top > innerHeight;
  await new Promise(requestAnimationFrame);
  await wait(ready, 3000);
  await wait(() => [...document.querySelectorAll<HTMLImageElement>("main:not(.ghost main) img")].every(seen), 250);
  // Let the new page paint once underneath before the copy starts to clear.
  await new Promise(requestAnimationFrame);
  if (mine !== turn) return;
  for (const g of document.querySelectorAll(".ghost"))
    g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, easing: "cubic-bezier(.4, 0, .2, 1)", fill: "forwards" }).finished.then(() => g.remove(), () => {});
}

/** Tabs with a glass bubble. Tap a tab and it flows across, or press and drag it along and let go. */
export function Nav() {
  const path = usePathname();
  const router = useRouter();
  const track = useRef<HTMLDivElement>(null);
  const bubble = useRef<HTMLSpanElement>(null);
  const press = useRef<{ id: number; x: number; dragging: boolean } | null>(null);
  const justDragged = useRef(false);
  // The tab being headed to, so the bubble moves at once instead of waiting for the page.
  const [aim, setAim] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const on = over ?? aim ?? path;

  const links = () => [...(track.current?.querySelectorAll("a") ?? [])];
  const settle = useCallback((href: string, glide: boolean) => {
    const el = bubble.current, box = track.current;
    const link = [...(box?.querySelectorAll("a") ?? [])].find((l) => l.getAttribute("href") === href);
    if (!el || !box) return;
    if (!link) { delete el.dataset.ready; return; }
    const left = link.offsetLeft, right = box.clientWidth - left - link.offsetWidth;
    const from = parseFloat(el.style.left);
    const moved = Number.isFinite(from) && Math.abs(from - left) > 1;
    // Already there or on its way: leave the glide alone, or it would snap into place.
    if (Number.isFinite(from) && !moved && el.dataset.way !== "drag" && Math.abs(parseFloat(el.style.right) - right) < 1) return;
    const dropped = el.dataset.way === "drag";
    el.dataset.way = !glide || (!moved && !dropped) ? "none" : left > from ? "right" : "left";
    el.style.left = `${left}px`;
    el.style.right = `${right}px`;
    el.dataset.ready = "";
    if (glide && moved && !dropped && !still())
      el.animate([{ scale: "1 1" }, { scale: "1.02 1.12" }, { scale: "1 1" }], { duration: 520, easing: "ease-in-out" });
  }, []);

  const go = useCallback((href: string) => smoothly(
    () => { setOver(null); setAim(href); router.push(href); },
    () => {
      const main = document.querySelector("main");
      const report = main?.querySelector<HTMLElement>("iframe.report");
      return location.pathname === href && !!main?.childElementCount && (!report || "loaded" in report.dataset);
    },
  ), [router]);

  useEffect(() => {
    // Every link between pages gets the same fade, including the buttons inside pages.
    const click = (e: MouseEvent) => {
      const link = (e.target as Element).closest?.("a");
      if (justDragged.current) {
        justDragged.current = false;
        if (track.current?.contains(e.target as Node)) { e.preventDefault(); e.stopPropagation(); return; }
      }
      const href = link?.getAttribute("href");
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !STEPS.some(([h]) => h === href)) return;
      e.preventDefault();
      if (href !== location.pathname) go(href!);
    };
    window.addEventListener("click", click, true);
    return () => window.removeEventListener("click", click, true);
  }, [go]);

  useEffect(() => setAim(null), [path]);
  useLayoutEffect(() => { if (!press.current?.dragging) settle(aim ?? path, true); }, [aim, path, settle]);
  useEffect(() => {
    // Tab widths change when the font loads or the screen turns.
    const seen = new ResizeObserver(() => { if (!press.current?.dragging) settle(aim ?? path, false); });
    if (track.current) seen.observe(track.current);
    links().forEach((l) => seen.observe(l));
    return () => seen.disconnect();
  }, [aim, path, settle]);

  const nearest = (x: number) => {
    const gap = (l: Element) => { const r = l.getBoundingClientRect(); return Math.abs(x - r.left - r.width / 2); };
    return links().sort((p, q) => gap(p) - gap(q))[0]?.getAttribute("href") ?? null;
  };
  const down = (e: PointerEvent<HTMLDivElement>) => {
    justDragged.current = false;
    if (e.button === 0 && e.isPrimary) press.current = { id: e.pointerId, x: e.clientX, dragging: false };
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const p = press.current, el = bubble.current, box = track.current;
    if (!p || p.id !== e.pointerId || !el || !box) return;
    if (!p.dragging) {
      if (Math.abs(e.clientX - p.x) < 8) return;
      p.dragging = true;
      box.setPointerCapture(p.id);
      el.dataset.way = "drag";
    }
    const r = box.getBoundingClientRect();
    const href = nearest(e.clientX);
    const width = links().find((l) => l.getAttribute("href") === href)?.offsetWidth ?? 80;
    const left = Math.max(4, Math.min(r.width - width - 4, e.clientX - r.left - width / 2));
    el.style.left = `${left}px`;
    el.style.right = `${r.width - left - width}px`;
    setOver(href);
  };
  const up = (e: PointerEvent<HTMLDivElement>) => {
    const p = press.current;
    press.current = null;
    if (!p?.dragging) return;
    justDragged.current = true;
    const href = e.type === "pointerup" ? nearest(e.clientX) : null;
    settle(href ?? path, true);
    if (href && href !== path) go(href);
    else setOver(null);
  };

  return (
    <nav className="nav" aria-label="Steps">
      <strong>Second Look</strong>
      <div ref={track} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <span ref={bubble} className="bubble" aria-hidden="true" />
        {STEPS.map(([href, name]) => (
          <Link key={href} href={href} draggable={false} className={on === href ? "on" : undefined} aria-current={path === href ? "page" : undefined}>{name}</Link>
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
