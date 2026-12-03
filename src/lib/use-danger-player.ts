"use client";
import { useEffect, useState } from "react";
import {
  connect,
  type DangerEmbed,
  type DangerStandalone,
} from "@dangertesting/sdk";
import { listingId, playerOrigins } from "./danger-bouquet";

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
      if (
        embedded &&
        (window.name.startsWith("appdrop-world:") ||
          !playerOrigins.includes(origin ?? ""))
      ) {
        setPhase("ready");
        return;
      }
      const parentOrigin =
        origin ||
        process.env.NEXT_PUBLIC_DANGER_PLAYER_ORIGIN ||
        playerOrigins[0];
      setPhase(embedded ? "opening" : "ready");
      try {
        const connection = await connect({
          appId: listingId,
          presence: false,
          parentOrigin,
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
        if (!lifetime.signal.aborted && embedded) setPhase("failed");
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
