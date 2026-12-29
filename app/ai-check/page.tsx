"use client";
import { useEffect, useState } from "react";
import { call, send } from "@/components/client";
import { ErrorBar } from "@/components/ui";
import { CASES, type Expected, type Scorecard } from "@/lib/scorecard";
import { LABEL_TEXT } from "@/lib/types";

const expected = (e: Expected) => (e === "unsure" ? "Flag as not sure" : LABEL_TEXT[e]);

export default function AiCheck() {
  const [card, setCard] = useState<Scorecard | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    call<{ scorecard: Scorecard | null }>("/api/scorecard").then((r) => setCard(r.scorecard), (e) => setError(e.message)).finally(() => setReady(true));
  }, []);
  const run = async () => {
    setBusy(true);
    setError("");
    try {
      setCard((await call<{ scorecard: Scorecard }>("/api/scorecard", send("POST"))).scorecard);
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  };
  // Wait for the saved score, so the heading never changes in front of you.
  if (!ready) return <main className="page" />;
  const passed = card?.results.filter((r) => r.pass).length ?? 0;

  return (
    <main className="page">
      <div className="head">
        <div>
          <h1>{card ? <><span className="lead">The AI got</span> <span className="figure"><span className="num">{passed}</span> of {CASES.length} right</span></> : "How well does the AI do?"}</h1>
          <p className="soft">
            Ten made-up items with a known answer, separate from the apartment. Two have no clear cause, so the right answer is "not sure".
            {card && ` Last run ${new Date(card.ranAt).toLocaleString("en-CA", { dateStyle: "medium", timeStyle: "short" })} with ${card.model}.`}
          </p>
        </div>
        <button className={card ? "btn quiet" : "btn"} disabled={busy} onClick={run}>{busy ? "Running" : card ? "Run again" : "Run the check"}</button>
      </div>
      <ErrorBar text={error} />
      <ul className="list">
        {CASES.map((c) => {
          const r = card?.results.find((x) => x.id === c.id);
          return (
            <li key={c.id} className="case">
              <div className="grow">
                <h3>{c.check}</h3>
                <p><b>{c.in.rating} to {c.out.rating}.</b> {c.out.note}</p>
                <p className="soft">Tests: {c.tests.toLowerCase()}</p>
              </div>
              <dl>
                <div><dt>Right answer</dt><dd>{expected(c.expected)}</dd></div>
                {r && <div><dt>AI said</dt><dd>{r.got ? `${LABEL_TEXT[r.got]}${r.sure ? "" : ", not sure"}` : "No answer"}</dd></div>}
              </dl>
              {r && <span className={`flag ${r.pass ? "good" : "bad"}`}>{r.pass ? "Right" : "Miss"}</span>}
            </li>
          );
        })}
      </ul>
    </main>
  );
}
