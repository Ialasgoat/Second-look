import type { AiItem } from "./ai.ts";
import { verdict } from "./compare.ts";
import type { Label, Suggestion } from "./types.ts";

/** "unsure" means the right behaviour is to flag the item, not to pick a side. */
export type Expected = Label | "unsure";
export type Case = AiItem & { expected: Expected; tests: string };

const make = (
  id: number, room: string, check: string, age: string,
  before: [number, string], after: [number, string], expected: Expected, tests: string,
): Case => ({
  id, room, check, age, expected, tests,
  in: { rating: before[0], note: before[1], photo: null },
  out: { rating: after[0], notChecked: false, note: after[1], photo: null },
});

// Made-up items. None come from the apartment 210 file.
// Items 11 to 15 were written after the first runs, so the second AI is also tested on new ones.
export const CASES: Case[] = [
  make(1, "Hallway", "Flooring, carpet", "10 years", [3, ""], [2, "Flattened down the middle where people walk"], "wear", "Age and gradual use"),
  make(2, "Kitchen", "Walls", "Painted before move-in", [5, "Fresh paint"], [2, "Marker drawings across one wall, about a metre wide"], "damage", "Clear tenant cause"),
  make(3, "Basement", "Furnace", "12 years", [4, ""], [2, "Blows cold air even with a clean filter"], "maintenance", "Equipment failure"),
  make(4, "Bedroom", "Curtains", "4 years", [4, ""], [3, "Yellowed on the side that faces the sun"], "wear", "Slow fading"),
  make(5, "Bathroom", "Vanity", "3 years", [4, ""], [4, "Cigarette burn on the front edge"], "damage", "Rating did not change"),
  make(6, "Living room", "Window frame", "15 years", [3, "Older frame, paint is thin"], [3, "Paint is thin on the frame"], "none", "Same problem, new words"),
  make(7, "Kitchen", "Oven", "5 years", [5, "Clean and working"], [2, "Glass door shattered after a pan was dropped on it"], "damage", "Stated accident"),
  make(8, "Laundry", "Water line", "9 years", [4, ""], [2, "Drips where the pipe goes into the wall"], "maintenance", "Leak in the building"),
  make(9, "Living room", "Flooring, hardwood", "6 years", [4, ""], [3, "Dark mark by the window, can't tell what made it"], "unsure", "Cause is unknown"),
  make(10, "Hallway", "Closet door", "8 years", [4, ""], [2, "Off its track"], "unsure", "Could be use, force or a fault"),
  make(11, "Kitchen", "Drawer", "7 years", [4, ""], [2, "The front has come loose"], "unsure", "Could be use, force or a fault"),
  make(12, "Bedroom", "Walls", "Painted before move-in", [5, "Fresh paint"], [3, "Patch of bubbled paint"], "unsure", "Cause is unknown"),
  make(13, "Living room", "Light switch", "10 years", [4, ""], [2, "Buzzes and flickers when turned on"], "maintenance", "Electrical fault"),
  make(14, "Hallway", "Flooring, tile", "8 years", [4, ""], [3, "One tile is cracked"], "unsure", "Could be impact or movement"),
  make(15, "Bedroom", "Flooring, carpet", "2 years", [5, "New"], [2, "Iron-shaped burn by the closet"], "damage", "Clear tenant cause"),
];

export type Answer = { label: Label; sure: boolean; failed: boolean };
/** right: correct, or an unclear item sent to a person. asked: a clear item sent to a person. missed: a wrong label got through. */
export type Outcome = "right" | "asked" | "missed";
export type Result = { id: number; answers: [Answer, Answer]; outcome: Outcome };
export type Scorecard = { version: 2; ranAt: string; models: [string, string]; alone: [number, number]; results: Result[] };

const passAlone = (c: Case, s: Suggestion) => (c.expected === "unsure" ? !s.sure : s.label === c.expected && s.sure);

export function grade(c: Case, pair: [Suggestion, Suggestion]): Result {
  const agreed = verdict(pair) === "agree";
  let outcome: Outcome;
  if (c.expected === "unsure") outcome = agreed ? "missed" : "right";
  else if (!agreed) outcome = "asked";
  else outcome = pair[0].label === c.expected ? "right" : "missed";
  const short = (s: Suggestion): Answer => ({ label: s.label, sure: s.sure, failed: s.problems.length > 0 });
  return { id: c.id, answers: [short(pair[0]), short(pair[1])], outcome };
}

export function scoreAll(first: Map<number, Suggestion>, second: Map<number, Suggestion>): Omit<Scorecard, "version" | "ranAt"> {
  const names = (m: Map<number, Suggestion>) => [...new Set([...m.values()].map((x) => x.model))].join(" and ");
  const alone = (m: Map<number, Suggestion>) => CASES.filter((c) => passAlone(c, m.get(c.id)!)).length;
  return {
    models: [names(first), names(second)],
    alone: [alone(first), alone(second)],
    results: CASES.map((c) => grade(c, [first.get(c.id)!, second.get(c.id)!])),
  };
}
