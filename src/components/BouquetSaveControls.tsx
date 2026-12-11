import { useState } from "react";
import { Bookmark, ChevronDown, Heart, LogIn, Pencil } from "lucide-react";
import type { AppSaveHandle, AppSaveSnapshot } from "@dangertesting/sdk";
import { signInForBouquet, type Player } from "@/lib/use-danger-player";

export function BouquetSaveControls({ save, snapshot, player, viewerId, from, legacyProof, onChange }: {
  save: AppSaveHandle;
  snapshot: AppSaveSnapshot;
  player: Player;
  viewerId: number | null;
  from: string;
  legacyProof?: string;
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
    <details className="bouquet-sharing bouquet-sharing-menu">
      <summary>
        <span className="font-medium">{snapshot.role === "owner" ? "My bouquet" : "Bouquet actions"}</span>
        <ChevronDown className="sharing-caret" size={16} aria-hidden="true" />
      </summary>
      <fieldset disabled={busy} aria-label="Bouquet actions">
        {snapshot.role === "owner" ? <>
          {snapshot.permissions.edit && <a href={`/?save=${encodeURIComponent(save.id)}&edit=1`}><Pencil />Edit bouquet</a>}
          {viewerId ? snapshot.permissions.claim && (
            <button type="button" onClick={() => void run(() => save.claim(), "Saved to your Danger account.")}><Bookmark />Save to my account</button>
          ) : <button type="button" onClick={() => void run(() => signInForBouquet(player, from), "Sign in, then choose Save to my account.")}><LogIn />Sign in to keep this bouquet</button>}
        </> : (<>
          {legacyProof && (viewerId ? <button type="button" onClick={() => void run(
            () => save.claim({ proof: legacyProof }), "Attached to your Danger account.",
          )}><Bookmark />Claim this bouquet</button> : <button type="button" onClick={() => void run(
            () => signInForBouquet(player, from), "Sign in, then choose Claim this bouquet.",
          )}><LogIn />Sign in to claim your bouquet</button>)}
          <button type="button" onClick={() => void run(
            () => save.actions.perform("send-thanks"), "Thanks sent.",
          )}><Heart />Send thanks</button>
        </>)}
      </fieldset>
      {message && <p role="status" className="px-3 pb-3 text-sm">{message}</p>}
    </details>
  );
}
