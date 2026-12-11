import { useState } from "react";
import type { AppSaveHandle, AppSaveSnapshot } from "@dangertesting/sdk";
import { signInForBouquet, type Player } from "@/lib/use-danger-player";

export function BouquetSaveControls({ save, snapshot, player, viewerId, from, inline, legacyProof, onPublish, onChange }: {
  save: AppSaveHandle;
  snapshot: AppSaveSnapshot;
  player: Player;
  viewerId: number | null;
  from: string;
  inline?: boolean;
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
  return (
    <details className={inline ? "mt-3 border-t border-black/10 pt-3 text-sm text-black" : "fixed top-3 right-3 z-[65] max-w-[85vw] rounded-xl bg-white p-3 text-sm text-black shadow"}>
      <summary className="cursor-pointer">{inline ? "Sharing options" : snapshot.role === "owner" ? "My bouquet" : "Bouquet actions"}</summary>
      <fieldset disabled={busy} className="mt-2 grid gap-2 text-left">
        {snapshot.role === "owner" ? <>
          {!inline && snapshot.permissions.edit && <a href={`/?save=${encodeURIComponent(save.id)}&edit=1`}>Edit bouquet</a>}
          <button type="button" onClick={() => void run(() => save.manageSharing(), "")}>Manage sharing</button>
          {viewerId ? snapshot.permissions.claim && (
            <button type="button" onClick={() => void run(() => save.claim(), "Saved to your Danger account.")}>Save to my account</button>
          ) : <button type="button" onClick={() => void run(() => signInForBouquet(player, from), "Sign in, then choose Save to my account.")}>Sign in to keep this bouquet</button>}
          {!snapshot.sharing.inGallery && <button type="button" onClick={onPublish}>Publish to global chat</button>}
          {snapshot.sharing.audience !== "private" && <button type="button" onClick={() => void run(
            () => save.setSharing({ audience: "private" }),
            "Bouquet is private.",
          )}>Make private</button>}
        </> : (<>
          {legacyProof && (viewerId ? <button type="button" onClick={() => void run(
            () => save.claim({ proof: legacyProof }), "Attached to your Danger account.",
          )}>Claim this bouquet</button> : <button type="button" onClick={() => void run(
            () => signInForBouquet(player, from), "Sign in, then choose Claim this bouquet.",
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
