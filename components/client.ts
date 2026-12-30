"use client";
import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import type { Inspection } from "@/lib/types";

type Ai = { name: string; model: string } | null;

/** Saves still on their way. A new page waits for these, so it never loads the old text. */
const saving = new Set<Promise<unknown>>();

export function call<T>(url: string, init?: RequestInit): Promise<T> {
  const run = request<T>(url, init);
  if (init?.method === "PATCH") {
    saving.add(run);
    run.catch(() => {}).finally(() => saving.delete(run));
  }
  return run;
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch {
    throw new Error("Can't reach the app. Check that it's still running on the laptop.");
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? "Something went wrong. Try again.");
  return json as T;
}

export const send = (method: string, body?: unknown): RequestInit => ({
  method,
  headers: { "content-type": "application/json" },
  body: body === undefined ? undefined : JSON.stringify(body),
  keepalive: method === "PATCH", // finish saving even if the page is closing
});

export function useInspection() {
  const [inspection, setInspection] = useState<Inspection | null>(null);
  const [ai, setAi] = useState<Ai>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  const refresh = useCallback(async () => {
    try {
      await Promise.allSettled([...saving]);
      const r = await call<{ inspection: Inspection | null; ai: Ai }>("/api/state");
      setInspection(r.inspection);
      setAi(r.ai);
    } catch (e) {
      setError((e as Error).message);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    refresh();
    // Pick up changes made on the phone when coming back to the laptop.
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [refresh]);

  /** Runs one action, shows its name while busy, and stores the updated inspection. */
  const act = useCallback(async (name: string, url: string, init: RequestInit): Promise<boolean> => {
    setBusy(name);
    setError("");
    try {
      const r = await call<{ inspection?: Inspection; error?: string | null }>(url, init);
      if (r.inspection) setInspection(r.inspection);
      if (r.error) setError(r.error);
      return !r.error;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy("");
    }
  }, []);

  const uploadPhoto = useCallback(
    async (id: number, side: "in" | "out", file: File) => {
      const form = new FormData();
      form.set("id", String(id));
      form.set("side", side);
      try {
        form.set("file", await toJpeg(file), "photo.jpg");
      } catch {
        setError("That photo couldn't be opened. Try a JPEG or PNG.");
        return false;
      }
      return act(`photo-${id}-${side}`, "/api/photo", { method: "POST", body: form });
    },
    [act],
  );

  return { inspection, ai, ready, error, busy, act, uploadPhoto, setError };
}

/** Text that saves when you leave the box, go to another screen, or close the page. */
export function useSavedText(saved: string, save: (text: string) => unknown) {
  const [text, setText] = useState(saved);
  const live = useRef({ text, saved, save });
  live.current = { text, saved, save };
  const sent = useRef<string | null>(null);

  useEffect(() => {
    setText(saved);
    sent.current = null;
  }, [saved]);

  const flush = useCallback(async () => {
    const { saved, save } = live.current;
    const now = live.current.text.trim();
    if (now === saved || now === sent.current) return;
    sent.current = now;
    if ((await save(now)) === false) sent.current = null; // didn't save, so the next try can send it again
  }, []);

  useEffect(() => {
    const hidden = () => { if (document.hidden) flush(); };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", hidden);
      flush();
    };
  }, [flush]);

  return { value: text, onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setText(e.target.value), onBlur: flush };
}

/** Shrinks the photo and redraws it, which also leaves camera metadata behind. */
async function toJpeg(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error())), "image/jpeg", 0.85));
  } finally {
    URL.revokeObjectURL(url);
  }
}
