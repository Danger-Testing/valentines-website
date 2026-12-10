"use client";
import { useEffect, useState } from "react";
import {
  connect,
  type DangerEmbed,
  type DangerStandalone,
} from "@dangertesting/sdk";
import { listingId, playerOrigin } from "./danger-bouquet";

export type Player = DangerEmbed | DangerStandalone;

export function useDangerPlayer() {
  const [player, setPlayer] = useState<Player | null>(null);
  const [savedStateId, setSavedStateId] = useState<string | null>(null);
  const [viewerId, setViewerId] = useState<number | null>(null);
  const [phase, setPhase] = useState<"opening" | "ready" | "failed">("opening");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const lifetime = new AbortController();
    async function open() {
      const embedded = window.parent !== window;
      const origin =
        embedded && document.referrer
          ? new URL(document.referrer).origin
          : undefined;
      // Resolve the hosting mode after hydration, before restoring an editor draft.
      await Promise.resolve();
      if (lifetime.signal.aborted) return;
      if (embedded && origin !== playerOrigin) {
        setPhase("failed");
        return;
      }
      setPhase("opening");
      try {
        const connection = await connect({
          appId: listingId,
          presence: false,
          parentOrigin: playerOrigin,
          signal: lifetime.signal,
        });
        if (lifetime.signal.aborted) {
          connection.close();
          return;
        }
        setPlayer(connection);
        connection.subscribe((state) => {
          setViewerId(state?.viewer?.id ?? null);
          if (state) {
            setSavedStateId(state.savedStateId ?? null);
            setPhase("ready");
          }
        });
      } catch {
        if (!lifetime.signal.aborted) setPhase("failed");
      }
    }
    void open();
    return () => lifetime.abort();
  }, [attempt]);
  return {
    player,
    savedStateId,
    viewerId,
    phase,
    retry: () => setAttempt((n) => n + 1),
  };
}
