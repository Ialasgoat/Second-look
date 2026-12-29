"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { call, send } from "@/components/client";
import { ErrorBar } from "@/components/ui";

export default function Report() {
  const frame = useRef<HTMLIFrameElement>(null);
  const [data, setData] = useState<{ html: string; waiting: number } | null>(null);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [height, setHeight] = useState(900);

  useEffect(() => {
    call<{ html: string; waiting: number }>("/api/report").then(setData, (e) => setError(e.message));
  }, []);
  useEffect(() => {
    const fit = () => setHeight(frame.current?.contentDocument?.documentElement.scrollHeight ?? 900);
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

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
                <button className="btn" onClick={() => frame.current?.contentWindow?.print()}>Print or save PDF</button></div></>
          )}
        </div>
      )}
      <ErrorBar text={error} />
      {data && (
        <iframe ref={frame} className="report" title="Finished report" srcDoc={data.html} style={{ height }}
          onLoad={(e) => setHeight(e.currentTarget.contentDocument?.documentElement.scrollHeight ?? 900)} />
      )}
    </main>
  );
}
