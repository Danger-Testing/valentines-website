import { useEffect, useState } from "react";
import {
  connect,
  type DangerEmbed,
  type DangerStandalone,
} from "@dangertesting/sdk";
import { listingId, playerOrigin } from "./danger-bouquet";

export type Player = DangerEmbed | DangerStandalone;

// Older published SDKs ignore this optional hint and still complete sign-in.
export function signInForBouquet(player: Player, from: string) {
  const signIn: (options?: { suggestedDisplayName: string }) => Promise<null> = player.signIn;
  return signIn({ suggestedDisplayName: from.trim().slice(0, 100) });
}

export function useDangerPlayer() {
  const [player, setPlayer] = useState<Player | null>(null);
  const [savedStateId, setSavedStateId] = useState<string | null>(null);
  const [viewer, setViewer] = useState<NonNullable<Player["state"]>["viewer"]>(null);
  const [phase, setPhase] = useState<"opening" | "ready" | "failed">("opening");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const lifetime = new AbortController();
    async function open() {
      // Internal frame navigations can have an empty or same-app referrer.
      // The SDK verifies the parent window and its configured origin during the handshake.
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
          setViewer(state?.viewer ?? null);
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
    viewerId: viewer?.id ?? null,
    viewerName: viewer?.display?.trim() || viewer?.handle || "",
    phase,
    retry: () => setAttempt((n) => n + 1),
  };
}
