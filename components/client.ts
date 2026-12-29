"use client";
import { useCallback, useEffect, useState } from "react";
import type { Inspection } from "@/lib/types";

type Ai = { name: string; model: string } | null;

export async function call<T>(url: string, init?: RequestInit): Promise<T> {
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
});

export function useInspection() {
  const [inspection, setInspection] = useState<Inspection | null>(null);
  const [ai, setAi] = useState<Ai>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  const refresh = useCallback(async () => {
    try {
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
