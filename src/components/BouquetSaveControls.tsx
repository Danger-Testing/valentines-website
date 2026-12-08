"use client";
import { useState } from "react";
import type { AppSaveHandle, AppSaveSnapshot } from "@dangertesting/sdk";
import type { Player } from "@/lib/use-danger-player";

export function BouquetSaveControls({ save, snapshot, player, viewerId, publishing, legacyProof, onPublish, onChange }: {
  save: AppSaveHandle;
  snapshot: AppSaveSnapshot;
  player: Player;
  viewerId: number | null;
  publishing: boolean;
  legacyProof?: string;
  onPublish: () => void;
  onChange: (snapshot: AppSaveSnapshot) => void;
}) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function run(action: () => Promise<unknown>, success: string) {
    setBusy(true);
    setMessage("");
    try {
      await action();
      onChange(await save.read());
      setMessage(success);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The change could not be saved.");
    } finally {
      setBusy(false);
    }
  }
  if (publishing) return null;
  return (
    <details className="fixed top-3 right-3 z-[65] max-w-[85vw] rounded-xl bg-white p-3 text-sm text-black shadow">
      <summary className="cursor-pointer">{snapshot.role === "owner" ? "My bouquet" : "Bouquet actions"}</summary>
      <fieldset disabled={busy} className="mt-2 grid gap-2 text-left">
        {snapshot.role === "owner" ? <>
          <button type="button" onClick={() => void run(() => save.manageSharing(), "")}>Manage sharing</button>
          {viewerId ? <>
            {snapshot.permissions.claim && (
              <button type="button" onClick={() => void run(() => save.claim(), "Saved to your Danger account.")}>Save to my account</button>
            )}
            {snapshot.sharing.audience === "public" && (
              <button type="button" onClick={() => void run(
                () => save.setSharing({ audience: "public", showOnProfile: !snapshot.sharing.showOnProfile }),
                snapshot.sharing.showOnProfile ? "Removed from profile." : "Added to profile.",
              )}>{snapshot.sharing.showOnProfile ? "Remove from profile" : "Show on my profile"}</button>
            )}
          </> : <button type="button" onClick={() => void run(() => player.signIn(), "Sign in, then choose Save to my account.")}>Sign in to keep this bouquet</button>}
          {!snapshot.sharing.inGallery && <button type="button" onClick={onPublish}>Publish to gallery</button>}
          {snapshot.sharing.audience !== "private" && <button type="button" onClick={() => void run(
            () => save.setSharing({ audience: "private", showOnProfile: false, exposePreview: false }),
            "Bouquet is private.",
          )}>Make private</button>}
        </> : (<>
          {legacyProof && (viewerId ? <button type="button" onClick={() => void run(
            () => save.claim({ proof: legacyProof }), "Attached to your Danger account.",
          )}>Claim this bouquet</button> : <button type="button" onClick={() => void run(
            () => player.signIn(), "Sign in, then choose Claim this bouquet.",
          )}>Sign in to claim your bouquet</button>)}
          <button type="button" onClick={() => void run(
            () => save.actions.perform("send-thanks"), "Thanks sent.",
          )}>Send thanks</button>
        </>)}
      </fieldset>
      {message && <p role="status" className="mt-2">{message}</p>}
    </details>
  );
}
