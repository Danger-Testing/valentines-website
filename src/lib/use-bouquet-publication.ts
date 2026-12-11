import { useCallback, useEffect, useRef, useState } from "react";
import type { PendingPublication } from "./danger-bouquet";
import type { Player } from "./use-danger-player";

const storageKey = "linkbouquet:app-saves:publication:v1";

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
      });
    } catch {
      setError("Your bouquet is saved. Retry to finish publishing it.");
    } finally {
      busy.current = false;
    }
  }, [player, viewerId, pending]);
  async function keepUnlisted() {
    if (!pending) return;
    await navigator.locks.request(storageKey, () => {
      const raw = localStorage.getItem(storageKey);
      const current: PendingPublication | null = raw && JSON.parse(raw);
      if (current?.slug === pending.slug && (!current.viewerId || current.viewerId === viewerId)) {
        localStorage.removeItem(storageKey);
        setPending(null);
        setError("");
      }
    });
  }
  function forgetDeleted(slug: string) {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw && JSON.parse(raw).slug === slug) localStorage.removeItem(storageKey);
    } catch { /* Storage can be unavailable. */ }
    setPending(current => current?.slug === slug ? null : current);
  }
  return { pending, remember, forgetDeleted, error, publishedSlug, retry: publish, keepUnlisted };
}
