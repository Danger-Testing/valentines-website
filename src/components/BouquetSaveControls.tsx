import { useState } from "react";
import { Bookmark, ChevronDown, Heart, LockKeyhole, LogIn, MessageCircle, Pencil, Settings2 } from "lucide-react";
import type { AppSaveHandle, AppSaveSnapshot } from "@dangertesting/sdk";
import { signInForBouquet, type Player } from "@/lib/use-danger-player";

const audienceLabels = {
  private: "Private",
  unlisted: "Anyone with the link",
  public: "Public",
} as const;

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
    <details className={inline ? "bouquet-sharing mt-4" : "bouquet-sharing bouquet-sharing-menu"}>
      <summary>
        <span className="font-medium">{inline ? "Sharing options" : snapshot.role === "owner" ? "My bouquet" : "Bouquet actions"}</span>
        {inline && <span className="ms-auto text-end text-xs text-black/60">{audienceLabels[snapshot.sharing.audience]}</span>}
        <ChevronDown className="sharing-caret" size={16} aria-hidden="true" />
      </summary>
      <fieldset disabled={busy} aria-label="Bouquet actions">
        {snapshot.role === "owner" ? <>
          {!inline && snapshot.permissions.edit && <a href={`/?save=${encodeURIComponent(save.id)}&edit=1`}><Pencil />Edit bouquet</a>}
          <button type="button" onClick={() => void run(() => save.manageSharing(), "")}><Settings2 />Manage sharing</button>
          {viewerId ? snapshot.permissions.claim && (
            <button type="button" onClick={() => void run(() => save.claim(), "Saved to your Danger account.")}><Bookmark />Save to my account</button>
          ) : <button type="button" onClick={() => void run(() => signInForBouquet(player, from), "Sign in, then choose Save to my account.")}><LogIn />Sign in to keep this bouquet</button>}
          {!inline && !snapshot.sharing.inGallery && <button type="button" onClick={onPublish}><MessageCircle />Publish to global chat</button>}
          {snapshot.sharing.audience !== "private" && <button className="sharing-private" type="button" onClick={() => void run(
            () => save.setSharing({ audience: "private" }),
            "Bouquet is private.",
          )}><LockKeyhole />Make private</button>}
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
