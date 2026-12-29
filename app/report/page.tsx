"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { call, send } from "@/components/client";
import { ErrorBar } from "@/components/ui";
import { foldable } from "./fold";

export default function Report() {
  const frame = useRef<HTMLIFrameElement>(null);
  const [data, setData] = useState<{ html: string; waiting: number } | null>(null);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [height, setHeight] = useState(900);

  useEffect(() => {
    call<{ html: string; waiting: number }>("/api/report").then((r) => setData({ ...r, html: foldable(r.html) }), (e) => setError(e.message));
  }, []);
  const watch = useRef<ResizeObserver | null>(null);
  useEffect(() => () => watch.current?.disconnect(), []);

  const loaded = (el: HTMLIFrameElement) => {
    const page = el.contentDocument?.querySelector("main");
    if (!page) return;
    // Follow the report's height as sections open and close, and when the screen turns.
    const fit = () => setHeight(Math.ceil(page.getBoundingClientRect().height));
    fit();
    watch.current?.disconnect();
    watch.current = new ResizeObserver(fit);
    watch.current.observe(page);
    el.dataset.loaded = "";
  };

  /** Paper can't unfold, so print every section and then put them back. */
  const print = () => {
    const win = frame.current?.contentWindow;
    if (!win) return;
    const shut = [...win.document.querySelectorAll("details")].filter((d) => !d.open);
    shut.forEach((d) => { d.open = true; });
    win.addEventListener("afterprint", () => shut.forEach((d) => { d.open = false; }), { once: true });
    win.print();
  };

  const save = async () => {
    setError("");
    try {
      setSaved((await call<{ saved: string }>("/api/report", send("POST"))).saved);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <main className="page plain">
      {data && (
        <div className="panel">
          {data.waiting > 0 ? (
            <><p>This is a draft. <b className="count">{data.waiting}</b> item{data.waiting > 1 ? "s aren't" : " isn't"} finished.</p><Link className="btn" href="/review">Finish the review</Link></>
          ) : (
            <><p>{saved ? `Saved to ${saved}` : "Every label was chosen by a person."}</p>
              <div className="row"><button className="btn quiet" onClick={save}>Save web page</button>
                <button className="btn" onClick={print}>Print or save PDF</button></div></>
          )}
        </div>
      )}
      <ErrorBar text={error} />
      {data && (
        <iframe ref={frame} className="report" title="Finished report" srcDoc={data.html} style={{ height }}
          onLoad={(e) => loaded(e.currentTarget)} />
      )}
    </main>
  );
}
