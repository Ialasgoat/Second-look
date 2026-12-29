"use client";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { send, useInspection } from "@/components/client";
import { ErrorBar, NoRecord, Photo, Rating } from "@/components/ui";
import { ageAtMoveOut, allowedLabels, compare, isConfident, isUnsafe, needsAi, needsDecision, opinions, verdict, whyNotCompared } from "@/lib/compare";
import { LABEL_TEXT, type Inspection, type Item, type Label, type Suggestion } from "@/lib/types";

export default function Review() {
  const { inspection: s, ai, ready, error, busy, act } = useInspection();
  const [last, setLast] = useState<Change | null>(null);
  if (!ready) return <main className="page" />;
  if (!s) return <NoRecord />;

  const of = (...st: string[]) => s.items.filter((i) => st.includes(compare(i)));
  const missing = of("not_entered");
  const worse = of("worse");
  const noted = of("check_note");
  const toLabel = [...worse, ...noted];
  const unasked = toLabel.filter((i) => !opinions(i).length);
  const half = toLabel.filter((i) => opinions(i).length === 1);
  const agreed = toLabel.filter(isConfident);
  const open = s.items.filter(needsDecision);
  const easy = open.filter(isConfident);
  const changedByPerson = toLabel.filter(overruled);
  const save = (i: Item, decision: { label: Label | null; note?: string }) =>
    act(`decide-${i.id}`, `/api/items/${i.id}`, send("PATCH", { decision }));
  const decide = async (i: Item, label: Label | null, note?: string) => {
    const from = i.decision?.label ?? null;
    if ((await save(i, { label, note })) && label !== from) setLast({ id: i.id, from, to: label, undone: false });
  };
  // Hide the message if the label has since changed some other way, such as on the phone.
  const changed = last && s.items.find((i) => i.id === last.id && (i.decision?.label ?? null) === (last.undone ? last.from : last.to));
  const undo = async () => {
    if (!last || !changed) return;
    // Only the label goes back. With no note sent, the server keeps whatever was typed last.
    if (await save(changed, { label: last.from })) setLast({ ...last, undone: true });
  };

  // Items the AIs didn't settle come first.
  const attention = (i: Item) => (opinions(i).length && !isConfident(i) ? 0 : 1);
  const cards = (list: Item[]) =>
    [...list].sort((a, b) => attention(a) - attention(b) || a.id - b.id).map((i) => <Card key={i.id} item={i} s={s} decide={decide} />);

  return (
    <main className="page">
      <div className="head">
        <div>
          <h1 className="lead">What changed</h1>
          <p className="stats">
            <span className="main"><b className="num">{worse.length}</b> got worse<i>, </i></span>
            <span><b>{of("better").length}</b> got better<i>, </i></span>
            <span><b>{of("cant_compare").length}</b> can't be compared<i>, </i></span>
            <span><b>{of("same", "check_note").length}</b> kept the same rating</span>
            {missing.length > 0 && <span><i>, </i><b>{missing.length}</b> not entered yet</span>}<i>.</i>
          </p>
        </div>
        {open.length === 0 && missing.length === 0 && <Link className="btn" href="/report">Open the report</Link>}
      </div>

      {missing.length > 0 && <p className="notice"><b className="count">{missing.length}</b> item{missing.length > 1 ? "s" : ""} still need a move-out entry. <Link href="/walk">Finish the move-out</Link></p>}

      {unasked.length > 0 && (
        <div className="panel">
          <p>{ai ? <><b className="count">{unasked.length}</b> item{unasked.length > 1 ? "s are" : " is"} ready for two AIs to look at separately. Nothing is final until you choose.</> : "The AI isn't connected. Add a key to .env.local and restart, or choose the labels yourself."}</p>
          {ai && <button className="btn" disabled={busy === "label"} onClick={() => act("label", "/api/label", send("POST"))}>{busy === "label" ? "Reading the notes" : "Suggest labels"}</button>}
        </div>
      )}
      {ai && unasked.length === 0 && half.length > 0 && (
        <div className="panel">
          <p><b className="count">{half.length}</b> item{half.length > 1 ? "s have" : " has"} only one AI opinion.</p>
          <button className="btn quiet" disabled={busy === "label"} onClick={() => act("label", "/api/label", send("POST"))}>{busy === "label" ? "Reading the notes" : "Get second opinions"}</button>
        </div>
      )}
      <ErrorBar text={error} />
      {unasked.length === 0 && half.length < toLabel.length && (
        <p className="soft tally">
          {agreed.length === toLabel.length
            ? `Both AIs agreed on all ${toLabel.length} items.`
            : `The AIs agreed on ${agreed.length} of ${toLabel.length} items. The other ${toLabel.length - agreed.length === 1 ? "1 needs" : `${toLabel.length - agreed.length} need`} a person.`}
        </p>
      )}
      {unasked.length === 0 && open.length > 0 && (
        <div className="panel">
          <p><b className="count">{open.length}</b> item{open.length > 1 ? "s need" : " needs"} your decision.</p>
          {easy.length > 0 && <button className="btn" disabled={busy === "accept"} onClick={() => act("accept", "/api/accept", send("POST"))}>Accept the {easy.length} they agree on</button>}
        </div>
      )}
      {changedByPerson.length > 0 && <p className="soft">You overruled the AI on {changedByPerson.length} item{changedByPerson.length > 1 ? "s" : ""}.</p>}

      {noted.length > 0 && <Bubble title="Same rating, but the note is new" items={noted}><p className="soft">Comparing ratings alone would miss these.</p>{cards(noted)}</Bubble>}
      {worse.length > 0 && <Bubble title="Got worse" items={worse}>{cards(worse)}</Bubble>}
      {of("cant_compare").length > 0 && (
        <Bubble title="Can't be compared" items={of("cant_compare")}>
          <p className="soft">A rating is missing, so there's no label. The notes are kept for you to follow up.</p>
          {of("cant_compare").map((i) => (
            <article className="card" key={i.id}>
              <CardHead item={i} /><p className="flag">{whyNotCompared(i)}</p><Notes item={i} s={s} />
              <NoteField item={i} save={(n) => decide(i, null, n)} />
            </article>
          ))}
        </Bubble>
      )}
      {of("better").length > 0 && <Bubble title="Got better" items={of("better")}>{of("better").map((i) => <article className="card" key={i.id}><CardHead item={i} /><Notes item={i} s={s} /></article>)}</Bubble>}
      {of("same").length > 0 && <Bubble title="No change" items={of("same")}><p className="rest">{of("same").map((i) => `${i.check} (${i.room.toLowerCase()})`).join(", ")}</p></Bubble>}
      <Undo item={changed || null} last={last} undo={undo} close={() => setLast(null)} />
    </main>
  );
}

/** Bubbles left open stay open when you come back from another page. */
const opened = new Set<string>();

/** A section as one bubble: what's inside at a glance, and the cards once opened. */
function Bubble({ title, items, children }: { title: string; items: Item[]; children: ReactNode }) {
  const [open, setOpen] = useState(() => opened.has(title));
  const id = useId();
  const toggle = () => {
    if (open) opened.delete(title);
    else opened.add(title);
    setOpen(!open);
  };
  const names = [...new Set(items.map((i) => i.check.split(",")[0]))];
  const unsafe = items.filter(isUnsafe).length;
  const waiting = items.filter(needsDecision).length;
  const labels = (Object.keys(LABEL_TEXT) as Label[])
    .map((l) => [l, items.filter((i) => needsAi(compare(i)) && i.decision?.label === l).length] as const)
    .filter(([, n]) => n > 0);
  return (
    <section className="bubble-box" data-open={open || undefined}>
      <div className="bubble-top">
        <h2><button aria-expanded={open} aria-controls={id} aria-describedby={`${id}-about`} onClick={toggle}>{title}</button></h2>
        <div id={`${id}-about`}>
          <p className="soft">{names.slice(0, 3).join(", ")}{names.length > 3 && ", and more"}</p>
          <p className="pills">
            <span className="flag plain">{items.length} item{items.length === 1 ? "" : "s"}</span>{" "}
            {unsafe > 0 && <><span className="flag bad">{unsafe} unsafe</span>{" "}</>}
            {waiting > 0 && <><span className="flag">{waiting} to decide</span>{" "}</>}
            {labels.map(([l, n]) => <span key={l}><span className={`flag tint ${l}`}>{n} {LABEL_TEXT[l].toLowerCase()}</span>{" "}</span>)}
          </p>
        </div>
      </div>
      <div className="bubble-body" id={id} inert={!open}><div><div className="bubble-in">{children}</div></div></div>
    </section>
  );
}

type Change = { id: number; from: Label | null; to: Label | null; undone: boolean };

function Undo({ item, last, undo, close }: { item: Item | null; last: Change | null; undo: () => void; close: () => void }) {
  const closer = useRef<HTMLButtonElement>(null);
  const undone = !!item && !!last?.undone;
  // The Undo button goes away once used, so move the keyboard on to Close.
  useEffect(() => { if (undone) closer.current?.focus(); }, [undone]);
  const label = last && (last.undone ? last.from : last.to);
  return (
    <div className="undo" role="status">
      {item && last && (
        <div>
          <p><b>{item.check}</b> {last.undone ? (label ? `is back to ${LABEL_TEXT[label].toLowerCase()}.` : "has no label again.") : `${last.from ? "changed" : "set"} to ${label ? LABEL_TEXT[label].toLowerCase() : "no label"}.`}</p>
          {!last.undone && <button onClick={undo}>Undo</button>}
          <button ref={closer} onClick={close}>Close</button>
        </div>
      )}
    </div>
  );
}

const CardHead = ({ item: i }: { item: Item }) => (
  <header>
    <div><h3>{i.check}</h3><span className="soft">{i.room}</span></div>
    <div className="move">
      {isUnsafe(i) && <span className="flag bad">Unsafe</span>}
      <Rating n={i.in.rating} /><span aria-label="to" className="to" /><Rating n={i.out.rating} empty={i.out.notChecked ? "Not checked" : "Not rated"} />
    </div>
  </header>
);

/** Underlines the exact words the AI relied on, inside the manager's own note. */
function Evidence({ note, quote }: { note: string; quote?: string }) {
  const at = quote ? note.toLowerCase().indexOf(quote.toLowerCase()) : -1;
  if (!quote || at < 0) return <>{note}</>;
  return <>{note.slice(0, at)}<mark>{note.slice(at, at + quote.length)}</mark>{note.slice(at + quote.length)}</>;
}

const Notes = ({ item: i, s }: { item: Item; s: Inspection }) => (
  <>
    <dl className="notes">
      <div><dt>Move-in</dt><dd>{i.in.note || "No note"}</dd></div>
      <div><dt>Move-out</dt><dd>{i.out.note ? <Evidence note={i.out.note} quote={opinions(i).find((o) => !o.problems.length)?.quote} /> : "No note"}</dd></div>
      {/* A better rating often means a replacement, so the old age would mislead. */}
      {compare(i) !== "better" && <div><dt>Age at move-out</dt><dd>{ageAtMoveOut(i.age, s.moveInDate, s.moveOutDate)}</dd></div>}
    </dl>
    {(i.in.photo || i.out.photo) && <Pair item={i} />}
  </>
);

function Pair({ item: i }: { item: Item }) {
  const shots = [{ name: i.in.photo, alt: "Move-in photo" }, { name: i.out.photo, alt: "Move-out photo" }];
  return <div className="pair">{shots.map((p) => <Photo key={p.alt} {...p} title={i.check} beside={shots} />)}</div>;
}

function NoteField({ item: i, save }: { item: Item; save: (note: string) => void }) {
  const [text, setText] = useState(i.decision?.note ?? "");
  useEffect(() => setText(i.decision?.note ?? ""), [i.decision?.note]);
  return (
    <label className="field">Your note for the report (optional)
      <input value={text} maxLength={500} onChange={(e) => setText(e.target.value)} onBlur={() => text.trim() !== (i.decision?.note ?? "") && save(text)} />
    </label>
  );
}

/** The person chose something neither AI suggested. */
const overruled = (i: Item) => !!i.decision?.label && opinions(i).length > 0 && opinions(i).every((o) => o.label !== i.decision!.label);

const says = (o: Suggestion) => LABEL_TEXT[o.label].toLowerCase();

function Opinion({ o, name }: { o: Suggestion; name: string }) {
  return (
    <div className="opinion">
      <p className="who">{name}</p>
      {o.problems.length ? (
        <p><span className="flag bad">Failed a check</span> {o.problems.join(". ")}.</p>
      ) : (
        <>
          <p><b className={`says ${o.label}`}>{LABEL_TEXT[o.label]}</b>{!o.sure && <span className="flag">Not sure</span>}</p>
          <p>{o.reason}</p>
        </>
      )}
    </div>
  );
}

const HEADLINE = {
  agree: ["good", "Both AIs agree", ""],
  disagree: ["", "The AIs disagree", "You decide."],
  unsure: ["", "Same answer, but not sure", "You decide."],
  failed: ["bad", "Failed a check", "Decide this one yourself."],
  one: ["", "Only one AI answered", "Check this one yourself."],
} as const;

function Card({ item: i, s, decide }: { item: Item; s: Inspection; decide: (i: Item, l: Label | null, note?: string) => void }) {
  const chosen = i.decision?.label ?? null;
  const hasPhotos = !!(i.in.photo || i.out.photo);
  const list = opinions(i);
  const v = verdict(list);
  const step = list.find((o) => !o.problems.length && o.nextStep)?.nextStep;
  const after = !list.length || v === "failed" ? "You chose this label."
    : overruled(i) ? `You overruled the AI, which said ${[...new Set(list.map(says))].join(" or ")}.`
    : v === "disagree" ? "The AIs disagreed, and you settled it."
    : v === "one" ? "You agreed with the AI." : "You agreed with both AIs.";
  const suggestion = v !== "none" && (
    <div className={`ai ${v}`}>
      <p><span className={`flag ${HEADLINE[v][0]}`}>{HEADLINE[v][1]}</span> {v === "agree" ? <><b>{LABEL_TEXT[list[0].label]}.</b> {list[0].reason}</> : HEADLINE[v][2]}</p>
      {v !== "agree" && <div className="opinions">{i.ai && <Opinion o={i.ai} name="First AI" />}{i.ai2 && <Opinion o={i.ai2} name="Second AI" />}</div>}
      {v === "agree" && step && <p className="soft">Next step: {step}</p>}
    </div>
  );
  return (
    <article className={`card${chosen ? " decided" : ""}`}>
      <div className="facts">
        <CardHead item={i} />
        <Notes item={i} s={s} />
        {!hasPhotos && suggestion}
      </div>
      <div className="verdict">
        {hasPhotos && suggestion}
        <div className="choose" role="group" aria-label={`Label for ${i.check}`}>
          {allowedLabels(compare(i)).filter(() => needsAi(compare(i))).map((l) => (
            <button key={l} className={l} aria-pressed={chosen === l} onClick={() => decide(i, l)}>{LABEL_TEXT[l]}</button>
          ))}
        </div>
        {chosen && <p className="soft">{after}</p>}
        {chosen && <NoteField item={i} save={(n) => decide(i, chosen, n)} />}
      </div>
    </article>
  );
}
