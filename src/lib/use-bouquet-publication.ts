"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { PendingPublication } from "./danger-bouquet";
import { appSavesEnabled } from "./app-saves-mode";
import type { Player } from "./use-danger-player";

const storageKey = appSavesEnabled ? "linkbouquet:app-saves:publication:v1" : "linkbouquet:pending-publication:v1";

export function useBouquetPublication(
  player: Player | null,
  viewerId: number | null,
) {
  const [pending, setPending] = useState<PendingPublication | null>(null);
  const [publishedSlug, setPublishedSlug] = useState<string | null>(null);
  const [error, setError] = useState("");
  const busy = useRef(false);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) setPending(JSON.parse(raw));
    } catch {
      /* The editor remains usable when storage is disabled. */
    }
  }, []);
  const remember = useCallback((value: PendingPublication) => {
    // Persist the intent before posting. Abandon publication if retries cannot be recovered.
    const raw = localStorage.getItem(storageKey);
    if (raw && JSON.parse(raw).slug !== value.slug) {
      setPending(JSON.parse(raw));
      setError("Finish publishing your previous bouquet first.");
      return;
    }
    localStorage.setItem(storageKey, JSON.stringify(value));
    setPending(value);
    setError("");
  }, []);
  const publish = useCallback(async () => {
    if (!player || !viewerId || !pending || busy.current) return;
    if (pending.viewerId && pending.viewerId !== viewerId) {
      setError(
        "Sign in with the account that started publishing this bouquet.",
      );
      return;
    }
    busy.current = true;
    try {
      await navigator.locks.request(storageKey, async () => {
        const current = localStorage.getItem(storageKey);
        if (!current) {
          setPublishedSlug(pending.slug);
          setPending(null);
          return;
        }
        const saved = JSON.parse(current) as PendingPublication;
        if (saved.slug !== pending.slug) {
          setPending(saved);
          return;
        }
        if (saved.viewerId && saved.viewerId !== viewerId) {
          setPending(saved);
          setError(
            "Sign in with the account that started publishing this bouquet.",
          );
          return;
        }
        if (appSavesEnabled) {
          const save = await player.appSaves.open(saved.slug);
          const intent = { ...saved, viewerId };
          localStorage.setItem(storageKey, JSON.stringify(intent));
          setPending(intent);
          const snapshot = await save.read();
          if (snapshot.permissions.claim) await save.claim();
          if (snapshot.sharing.audience !== "public") {
            // Confirm the audience before posting a link in the global discussion.
            await save.setSharing({ audience: "public", publicRole: "viewer" });
          }
          await player.postComment(intent.url, intent.clientMessageId);
          await save.setSharing({ audience: "public", publicRole: "viewer",
            commentReceiptId: intent.clientMessageId });
          setPublishedSlug(intent.slug);
          localStorage.removeItem(storageKey);
          setPending(null);
          setError("");
          return;
        }
        const ready = await fetch("/api/bouquets/publish", {
          method: "HEAD",
          cache: "no-store",
        });
        if (!ready.ok) throw new Error();
        const intent = { ...saved, viewerId };
        localStorage.setItem(storageKey, JSON.stringify(intent));
        if (!pending.viewerId) setPending(intent);
        await player.postComment(intent.url, intent.clientMessageId);
        const response = await fetch("/api/bouquets/publish", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            slug: intent.slug,
            secret: intent.secret,
            clientMessageId: intent.clientMessageId,
            viewerId,
            playerOrigin: new URL(intent.url).origin,
          }),
        });
        if (!response.ok) throw new Error();
        localStorage.removeItem("linkbouquet:owner:" + intent.slug);
        setPublishedSlug(intent.slug);
        localStorage.removeItem(storageKey);
        setPending(null);
        setError("");
      });
    } catch {
      setError("Your bouquet is saved. Retry to finish publishing it.");
    } finally {
      busy.current = false;
    }
  }, [player, viewerId, pending]);
  useEffect(() => {
    if (!appSavesEnabled && !error) void publish();
  }, [publish, error]);
  async function keepUnlisted() {
    if (!pending || (!appSavesEnabled && viewerId)) return;
    await navigator.locks.request(storageKey, () => {
      const raw = localStorage.getItem(storageKey);
      const current: PendingPublication | null = raw && JSON.parse(raw);
      if (current?.slug === pending.slug && (!current.viewerId || (appSavesEnabled && current.viewerId === viewerId))) {
        localStorage.removeItem(storageKey);
        setPending(null);
        setError("");
      }
    });
  }
  return { pending, remember, error, publishedSlug, retry: publish, keepUnlisted };
}
