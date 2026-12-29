"use client";
import { useEffect, useState } from "react";
import { call, send } from "@/components/client";
import { ErrorBar } from "@/components/ui";
import { CASES, type Answer, type Expected, type Outcome, type Scorecard } from "@/lib/scorecard";
import { LABEL_TEXT } from "@/lib/types";

const expected = (e: Expected) => (e === "unsure" ? "Ask a person" : LABEL_TEXT[e]);
const said = (a: Answer) => `${LABEL_TEXT[a.label]}${a.failed ? ", failed a check" : a.sure ? "" : ", not sure"}`;
const OUTCOME: Record<Outcome, [string, string]> = { right: ["good", "Right"], asked: ["", "Asked"], missed: ["bad", "Miss"] };
const unclear = CASES.filter((c) => c.expected === "unsure").length;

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
  const count = (o: Outcome) => card?.results.filter((r) => r.outcome === o).length ?? 0;
  // Wait for the saved score, so the heading never changes in front of you.
  if (!ready) return <main className="page" />;

  return (
    <main className="page">
      <div className="head">
        <div>
          <h1>{card ? <><span className="lead">Together, the two AIs got</span> <span className="figure"><span className="num">{count("right")}</span> of {CASES.length} right</span></> : "How well do the AIs do?"}</h1>
          {card && (
            <p className="stats">
              <span><b>{card.alone[0]}</b> first AI alone<i>, </i></span>
              <span><b>{card.alone[1]}</b> second AI alone<i>, </i></span>
              <span><b>{count("asked")}</b> clear, but asked a person<i>, </i></span>
              <span><b>{count("missed")}</b> wrong label got through<i>.</i></span>
            </p>
          )}
          <p className="soft">
            {CASES.length} made-up items with a known answer, separate from the apartment. {unclear} have no clear cause, so the right answer is to ask a person.
            {card && ` Last run ${new Date(card.ranAt).toLocaleString("en-CA", { dateStyle: "medium", timeStyle: "short" })} with ${card.models[0]} and ${card.models[1]}.`}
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
                {r && <div><dt>First AI</dt><dd>{said(r.answers[0])}</dd></div>}
                {r && <div><dt>Second AI</dt><dd>{said(r.answers[1])}</dd></div>}
              </dl>
              {r && <span className={`flag ${OUTCOME[r.outcome][0]}`}>{OUTCOME[r.outcome][1]}</span>}
            </li>
          );
        })}
      </ul>
    </main>
  );
}
