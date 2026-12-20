import { useEffect, useState } from "react";
import { connect } from "@appstar/sdk";
import { listingId, devPlayerOrigin } from "./appstar-bouquet";

export type Player = Awaited<ReturnType<typeof connect>>;
type Identity = Player["auth"]["current"];

export async function signInForBouquet(player: Player, from: string, email?: string) {
  const displayName = from.trim().slice(0, 100);
  if (player.auth.current?.kind === "guest" && displayName !== (player.auth.current.displayName ?? "")) {
    await player.auth.updateGuest({ displayName });
  }
  return player.auth.signIn({ email });
}

export function useAppstarPlayer() {
  const [player, setPlayer] = useState<Player | null>(null);
  const [savedStateId, setSavedStateId] = useState<string | null>(null);
  const [viewer, setViewer] = useState<Identity | null>(null);
  const [phase, setPhase] = useState<"opening" | "ready" | "failed">("opening");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const lifetime = new AbortController();
    let close: (() => void) | undefined;
    setPhase("opening");
    void connect({ appId: listingId, ...(devPlayerOrigin && { parentOrigin: devPlayerOrigin }), signal: lifetime.signal }).then(connection => {
      if (lifetime.signal.aborted) {
        connection.close();
        return;
      }
      setPlayer(connection);
      setViewer(connection.auth.current);
      setSavedStateId(connection.selection.current.savedStateId ?? null);
      const stopAuth = connection.auth.subscribe(setViewer);
      const stopSelection = connection.selection.subscribe(selection => setSavedStateId(selection.savedStateId ?? null));
      close = () => { stopAuth(); stopSelection(); connection.close(); };
      setPhase("ready");
    }).catch(() => { if (!lifetime.signal.aborted) setPhase("failed"); });
    return () => { close?.(); lifetime.abort(); };
  }, [attempt]);
  return {
    client: player, savedStateId,
    viewerId: viewer?.kind === "account" ? viewer.id : null,
    viewerName: viewer?.displayName?.trim() || (viewer?.kind === "account" ? viewer.handle : "") || "",
    phase, retry: () => setAttempt(n => n + 1),
  };
}
