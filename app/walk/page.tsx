"use client";
import Link from "next/link";
import { useEffect, useLayoutEffect, useState } from "react";
import { send, useInspection, useSavedText } from "@/components/client";
import { ErrorBar, NoRecord, Photo, PhotoButton, Rating, smoothly } from "@/components/ui";
import { byRoom, compare } from "@/lib/compare";
import { RATING_TEXT, type Item } from "@/lib/types";

/** The room is kept in the address, so Back returns to the room list. */
const roomInAddress = () => new URLSearchParams(location.search).get("room");

const isDone = (i: Item) => compare(i) !== "not_entered";

export default function Walk() {
  const { inspection: s, ready, error, busy, act, uploadPhoto } = useInspection();
  const [room, setRoom] = useState<string | null>(null);
  useLayoutEffect(() => { window.scrollTo(0, 0); }, [room]);
  const enter = (r: string | null) => smoothly(() => {
    window.history.pushState(null, "", r ? `/walk?room=${encodeURIComponent(r)}` : "/walk");
    setRoom(r);
  });
  useEffect(() => {
    const read = () => { if (location.pathname === "/walk") setRoom(roomInAddress()); };
    read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, []);

  if (!ready) return <main className="phone" />;
  if (!s) return <NoRecord />;
  const rooms = byRoom(s.items);
  const done = s.items.filter(isDone).length;

  if (room === null || !rooms.some(([r]) => r === room))
    return (
      <main className="phone">
        <div className="head">
          <div>
            <h1 className="lead">Move-out</h1>
            <p className="soft">{s.unit && `Apartment ${s.unit}. `}<span className="figure"><span className="num">{done}</span> of {s.items.length} items done.</span></p>
            <progress value={done} max={s.items.length} aria-label="Items done" />
          </div>
        </div>
        <ErrorBar text={error} />
        <ul className="rooms">
          {rooms.map(([r, items]) => {
            const n = items.filter(isDone).length;
            return (
              <li key={r}>
                <button onClick={() => enter(r)}>
                  <span>{r}</span>
                  <span className={n === items.length ? "ok" : "soft"}>{n === items.length ? "Done" : `${n} of ${items.length}`}</span>
                </button>
              </li>
            );
          })}
        </ul>
        {done === s.items.length ? (
          <Link className="btn wide" href="/review">Review what changed</Link>
        ) : (
          s.sheetMoveOut.length > 0 && (
            <div className="demo">
              <button className="btn quiet wide" disabled={busy === "fill"} onClick={() => act("fill", "/api/fill", send("POST"))}>
                Fill the rest from the Excel file
              </button>
              <p className="soft">For demos. Only fills items you haven't entered.</p>
            </div>
          )
        )}
      </main>
    );

  const at = rooms.findIndex(([r]) => r === room);
  const next = rooms[at + 1]?.[0] ?? null;
  return (
    <main className="phone">
      <button className="back" onClick={() => enter(null)}>All rooms</button>
      <h1>{room}</h1>
      {rooms[at][1].map((i) => (
        <Entry
          key={i.id}
          item={i}
          photoBusy={busy === `photo-${i.id}-out`}
          save={(out) => act(`item-${i.id}`, `/api/items/${i.id}`, send("PATCH", { out }))}
          onFile={(f) => uploadPhoto(i.id, "out", f)}
        />
      ))}
      <div className="bottom">
        <ErrorBar text={error} />
        <button className="btn wide" onClick={() => enter(next)}>{next ? `Next: ${next}` : "Finish"}</button>
      </div>
    </main>
  );
}

function Entry({ item: i, save, onFile, photoBusy }: {
  item: Item;
  save: (out: { rating?: number | null; notChecked?: boolean; note?: string }) => Promise<boolean>;
  onFile: (f: File) => void;
  photoBusy: boolean;
}) {
  const box = useSavedText(i.out.note, (note) => save({ note }));
  const note = box.value;
  const shots = [{ name: i.in.photo, alt: "Move-in photo" }, { name: i.out.photo, alt: "Move-out photo" }];
  return (
    <section className={`entry${isDone(i) ? " done" : ""}`} aria-label={i.check}>
      <h2>{i.check}</h2>
      <p className="was">At move-in: <Rating n={i.in.rating} />{i.in.note && <span> {i.in.note}</span>}</p>

      <div className="scale" role="group" aria-label={`${i.check} rating now`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} className={`r${n}`} aria-pressed={i.out.rating === n} onClick={() => save({ rating: n, note })}>
            <b>{n}</b>{RATING_TEXT[n]}
          </button>
        ))}
      </div>
      <button className="skip" aria-pressed={i.out.notChecked} onClick={() => save({ notChecked: !i.out.notChecked, note })}>Couldn't check it</button>

      <label className="field">
        {i.out.notChecked ? "Why not?" : "What do you see now?"}
        <textarea rows={2} maxLength={500} {...box} />
      </label>

      <div className="pair">
        <figure><Photo name={i.in.photo} alt="Move-in photo" title={i.check} beside={shots} /><figcaption>Move-in</figcaption></figure>
        <figure><Photo name={i.out.photo} alt="Move-out photo" title={i.check} beside={shots} /><figcaption>Now</figcaption></figure>
      </div>
      {i.in.photo && !i.out.photo && <p className="soft">Stand in the same spot as the move-in photo.</p>}
      <PhotoButton busy={photoBusy} onFile={onFile}>{i.out.photo ? "Retake photo" : "Add photo"}</PhotoButton>
    </section>
  );
}
