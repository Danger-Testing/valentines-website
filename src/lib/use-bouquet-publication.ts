"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { PendingPublication } from "./danger-bouquet";
import type { Player } from "./use-danger-player";

const storageKey = "linkbouquet:pending-publication:v1";

export function useBouquetPublication(player: Player | null, viewerId: number | null) {
  const [pending, setPending] = useState<PendingPublication | null>(null);
  const [publishedSlug, setPublishedSlug] = useState<string | null>(null);
  const [error, setError] = useState("");
  const busy = useRef(false);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) setPending(JSON.parse(raw));
    } catch { /* The editor remains usable when storage is disabled. */ }
  }, []);
  const remember = useCallback((value: PendingPublication) => {
    // Persist the intent before posting. Abandon publication if retries cannot be recovered.
    localStorage.setItem(storageKey, JSON.stringify(value));
    setPending(value);
    setError("");
  }, []);
  const publish = useCallback(async () => {
    if (!player || !viewerId || !pending || busy.current) return;
    if (pending.viewerId && pending.viewerId !== viewerId) {
      setError("Sign in with the account that started publishing this bouquet."); return;
    }
    busy.current = true;
    try {
      const intent = { ...pending, viewerId };
      localStorage.setItem(storageKey, JSON.stringify(intent));
      if (!pending.viewerId) setPending(intent);
      await player.postComment(intent.url, intent.clientMessageId);
      const response = await fetch("/api/bouquets/publish", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ slug: intent.slug, secret: intent.secret, clientMessageId: intent.clientMessageId, viewerId, playerOrigin: new URL(intent.url).origin }),
      });
      if (!response.ok) throw new Error();
      localStorage.removeItem("linkbouquet:owner:" + intent.slug);
      setPublishedSlug(intent.slug);
      localStorage.removeItem(storageKey);
      setPending(null);
      setError("");
    } catch {
      setError("Your bouquet is saved. Retry to finish publishing it.");
    } finally { busy.current = false; }
  }, [player, viewerId, pending]);
  useEffect(() => { if (!error) void publish(); }, [publish, error]);
  return { pending, remember, error, publishedSlug, retry: publish };
}
