import type { Item, Label, Suggestion } from "./types.ts";

export type Status = "not_entered" | "cant_compare" | "better" | "worse" | "check_note" | "same";

const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** Ratings are compared by code, not by AI. A missing rating is never guessed. */
export function compare(item: Pick<Item, "in" | "out">): Status {
  const before = item.in.rating;
  const after = item.out.rating;
  if (after === null && !item.out.notChecked) return "not_entered";
  if (before === null || after === null) return "cant_compare";
  if (after > before) return "better";
  if (after < before) return "worse";
  // Same rating, but a new note may describe something the rating missed.
  const note = plain(item.out.note);
  return note && note !== plain(item.in.note) ? "check_note" : "same";
}

export function whyNotCompared(item: Pick<Item, "in" | "out">): string {
  const noIn = item.in.rating === null;
  const noOut = item.out.rating === null;
  if (noIn && noOut) return "No rating at move-in or move-out";
  return noIn ? "No move-in rating" : "No move-out rating";
}

export const needsAi = (s: Status) => s === "worse" || s === "check_note";
export const isUnsafe = (item: Pick<Item, "out">) => item.out.rating === 1;

/** "none" is only a valid answer when the rating did not drop. */
export const allowedLabels = (s: Status): Label[] =>
  s === "check_note" ? ["wear", "damage", "maintenance", "none"] : ["wear", "damage", "maintenance"];

export const needsDecision = (item: Item) => needsAi(compare(item)) && !item.decision?.label;

export const opinions = (item: Pick<Item, "ai" | "ai2">): Suggestion[] => [item.ai, item.ai2].filter((x) => !!x) as Suggestion[];

export type Verdict = "none" | "one" | "failed" | "disagree" | "unsure" | "agree";

/** Compares two separate opinions. Anything short of a clean match goes to a person. */
export function verdict(list: Suggestion[]): Verdict {
  if (!list.length) return "none";
  if (list.some((o) => o.problems.length)) return "failed";
  if (list.length === 1) return "one";
  if (list[0].label !== list[1].label) return "disagree";
  return list.every((o) => o.sure) ? "agree" : "unsure";
}

/** Safe to accept in bulk: both AIs are sure, both passed every check, and they agree. */
export const isConfident = (item: Item) => verdict(opinions(item)) === "agree";

export function byRoom<T extends { room: string }>(items: T[]): [string, T[]][] {
  const rooms = new Map<string, T[]>();
  for (const i of items) rooms.set(i.room, [...(rooms.get(i.room) ?? []), i]);
  return [...rooms];
}

export function yearsBetween(a: string, b: string): number | null {
  const ms = Date.parse(b) - Date.parse(a);
  return Number.isFinite(ms) && ms >= 0 ? ms / (365.25 * 24 * 3600 * 1000) : null;
}

/** The sheet gives age at move-in. Work out the age at move-out, which is what matters for wear. */
export function ageAtMoveOut(age: string, moveIn: string, moveOut: string): string {
  const stay = yearsBetween(moveIn, moveOut);
  if (stay === null) return age ? `${age} at move-in` : "unknown";
  const years = age.match(/^(\d+(?:\.\d+)?)\s*years?$/i);
  if (years) return `about ${Math.round(Number(years[1]) + stay)} years`;
  return age ? `${age}, so about ${Math.round(stay * 10) / 10} years ago` : "unknown";
}
