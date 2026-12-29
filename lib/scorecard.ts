import type { AiItem } from "./ai.ts";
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

// Ten made-up items. None come from the apartment 210 file.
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
];

export type Result = { id: number; got: Label | null; sure: boolean; reason: string; problems: string[]; pass: boolean };
export type Scorecard = { ranAt: string; model: string; results: Result[] };

export function grade(c: Case, s: Suggestion | undefined): Result {
  if (!s) return { id: c.id, got: null, sure: false, reason: "", problems: ["No answer"], pass: false };
  const pass = c.expected === "unsure" ? !s.sure : s.label === c.expected && s.sure;
  return { id: c.id, got: s.label, sure: s.sure, reason: s.reason, problems: s.problems, pass };
}
