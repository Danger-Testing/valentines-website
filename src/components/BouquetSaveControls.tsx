import { readArrangement } from "@/lib/app-save-bouquet";
import { useState } from "react";
import { Heart, Pencil } from "lucide-react";
import type { AppSaveHandle, AppSaveSnapshot } from "@dangertesting/sdk";

export function BouquetSaveControls({ save, snapshot, onChange }: {
  save: AppSaveHandle;
  snapshot: AppSaveSnapshot;
  onChange: (snapshot: AppSaveSnapshot) => void;
}) {
  const { legacyLikes } = readArrangement(snapshot);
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
    <div className="bouquet-save-actions">
      <fieldset disabled={busy} aria-label="Bouquet actions">
        {legacyLikes && <span className="inline-flex items-center gap-1"><Heart size={16} fill="currentColor" />{legacyLikes} {legacyLikes === 1 ? "like" : "likes"}</span>}
        {snapshot.role === "owner" ? <>
          {snapshot.permissions.edit && <a href={`/?save=${encodeURIComponent(save.id)}&edit=1`}><Pencil />Edit bouquet</a>}

        </> : (<>
          <button type="button" onClick={() => void run(
            () => save.actions.perform("send-thanks"), "Thanks sent.",
          )}><Heart />Send thanks</button>
        </>)}
      </fieldset>
      {message && <p role="status" className="px-3 pb-3 text-sm">{message}</p>}
    </div>
  );
}
