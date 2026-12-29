export type Label = "wear" | "damage" | "maintenance" | "none";

export const LABEL_TEXT: Record<Label, string> = {
  wear: "Normal wear",
  damage: "Damage",
  maintenance: "Maintenance",
  none: "No new problem",
};

export const RATING_TEXT: Record<number, string> = {
  5: "Excellent",
  4: "Good",
  3: "Fair",
  2: "Poor",
  1: "Unsafe",
};

export type MoveIn = { rating: number | null; note: string; photo: string | null };
export type MoveOut = { rating: number | null; notChecked: boolean; note: string; photo: string | null };

export type Suggestion = {
  label: Label;
  reason: string;
  quote: string;
  sure: boolean;
  nextStep: string;
  /** Problems our own checks found in the AI's answer. Empty means it passed. */
  problems: string[];
  /** True when the first answer failed a check and the AI had to try again. */
  retried: boolean;
  model: string;
};

/** What the property manager decided. The report uses this, never the raw suggestion. */
export type Decision = { label: Label | null; note: string };

export type Item = {
  id: number;
  room: string;
  check: string;
  age: string;
  in: MoveIn;
  out: MoveOut;
  /** Two AI models label each item separately. Neither sees the other's answer. */
  ai: Suggestion | null;
  ai2?: Suggestion | null;
  decision: Decision | null;
};

export type SheetMoveOut = { id: number; rating: number | null; note: string };

export type Inspection = {
  unit: string;
  building: string;
  moveInDate: string;
  moveOutDate: string;
  items: Item[];
  /** Rows from the Move-out tab, kept so the unwalked rooms can be filled in for a demo. */
  sheetMoveOut: SheetMoveOut[];
};
