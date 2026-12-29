"use client";
import Link from "next/link";
import { useRef } from "react";
import { useInspection } from "@/components/client";
import { ErrorBar, Photo, PhotoButton, Rating } from "@/components/ui";
import { byRoom } from "@/lib/compare";

export default function MoveIn() {
  const { inspection: s, ready, error, busy, act, uploadPhoto } = useInspection();
  const picker = useRef<HTMLInputElement>(null);

  const load = (file?: File) => {
    const started = s?.items.some((i) => i.out.rating !== null || i.out.notChecked);
    if (started && !confirm("Start over? This clears the move-out entries and labels. Move-in photos are kept.")) return;
    const form = new FormData();
    if (file) form.set("file", file);
    act("import", "/api/import", { method: "POST", body: form });
  };

  if (!ready) return <main className="page" />;
  const loading = busy === "import";
  const buttons = (
    <div className="row">
      <button className={s ? "btn quiet" : "btn"} disabled={loading} onClick={() => picker.current?.click()}>
        {loading ? "Loading" : s ? "Load another Excel file" : "Choose Excel file"}
      </button>
      <button className="btn quiet" disabled={loading} onClick={() => load()}>{s ? "Reload sample" : "Use the sample apartment"}</button>
      <input ref={picker} hidden type="file" accept=".xlsx" onChange={(e) => { const f = e.target.files?.[0]; if (f) load(f); e.target.value = ""; }} />
    </div>
  );

  if (!s)
    return (
      <main className="page start">
        <h1>What changed since move-in?</h1>
        <p>Load the move-in record, walk through with your phone, then review what got worse. You make the final call on every label.</p>
        {buttons}
        <ErrorBar text={error} />
      </main>
    );

  return (
    <main className="page">
      <div className="head">
        <div>
          <h1>{s.unit ? <><span className="lead">Apartment</span> <span className="num">{s.unit}</span></> : "Move-in record"}</h1>
          <p className="soft">{[s.building, s.moveInDate && `moved in ${s.moveInDate}`, s.moveOutDate && `moved out ${s.moveOutDate}`, `${s.items.length} items`].filter(Boolean).join(", ")}</p>
        </div>
        <Link className="btn" href="/walk">Start move-out</Link>
      </div>
      <ErrorBar text={error} />
      {byRoom(s.items).map(([room, items]) => (
        <section key={room} className="room">
          <h2>{room}</h2>
          <ul className="list">
            {items.map((i) => (
              <li key={i.id} className="inrow">
                <div className="grow">
                  <h3>{i.check}</h3>
                  <p className="soft">{[i.age, i.in.note].filter(Boolean).join(". ")}</p>
                </div>
                <Rating n={i.in.rating} />
                <div className="thumb">
                  {i.in.photo && <Photo name={i.in.photo} alt="Move-in photo" title={i.check} />}
                  <PhotoButton busy={busy === `photo-${i.id}-in`} onFile={(f) => uploadPhoto(i.id, "in", f)}>{i.in.photo ? "Replace" : "Add photo"}</PhotoButton>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <footer className="foot">{buttons}</footer>
    </main>
  );
}
