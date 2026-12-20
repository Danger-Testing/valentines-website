import { useEffect, useRef, useState } from "react";
import { bouquetSaveId, draftStorageKey, readDraft } from "@/lib/drafts";
import { getBouquetTitle } from "@/lib/bouquet-title";
import type { Player } from "@/lib/use-appstar-player";

export type BouquetEntry = { kind: "save" | "local"; id: string; title: string };

async function inspect(entry: BouquetEntry, player: Player, viewer: number | null) {
  const id = entry.kind === "save" ? entry.id : bouquetSaveId(entry.id, viewer);
  if (!id) {
    const draft = readDraft(draftStorageKey(entry.id));
    if (!draft) throw new Error("This bouquet is no longer on this device.");
    return { title: getBouquetTitle(draft.fromName, draft.toName, draft.customTitle),
      notice: "This will permanently delete the bouquet from this device.", save: null };
  }
  const save = await player.saves.open(id);
  const snapshot = await save.read();
  if (snapshot.role !== "owner") throw new Error("Only the owner can delete this bouquet.");
  let notice = "This will permanently delete your private bouquet.";
  if (snapshot.sharing.showOnProfile) {
    notice = "This bouquet is published in the gallery. Deleting it removes it from the gallery and stops shared links from opening it.";
  } else if (snapshot.sharing.audience === "public") {
    notice = "This bouquet is public. Deleting it means people can no longer open it, including from shared links.";
  } else if (snapshot.sharing.audience === "unlisted") {
    notice = "This bouquet is shared by link. Deleting it means anyone with the link will lose access.";
  }
  return { title: snapshot.title, notice, save };
}

type Confirmation = Awaited<ReturnType<typeof inspect>>;

export function DeleteBouquetDialog({ entry, player, viewer, onCancel, onDeleted }: {
  entry: BouquetEntry; player: Player; viewer: number | null;
  onCancel: () => void; onDeleted: (entry: BouquetEntry) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [detail, setDetail] = useState<Confirmation | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    let closed = false;
    inspect(entry, player, viewer).then(value => {
      if (!closed) setDetail(value);
    }).catch(error => { if (!closed) setError(error.message || "Could not check this bouquet."); });
    return () => { closed = true; element.close(); };
  }, [entry, player, viewer]);

  async function remove() {
    if (!detail || busy) return;
    setBusy(true);
    setError("");
    try {
      const latest = await inspect(entry, player, viewer);
      if (latest.save?.id !== detail.save?.id || latest.notice !== detail.notice || latest.title !== detail.title) {
        setDetail(latest);
        setError("The bouquet changed. Review it before deleting.");
        return;
      }
      if (latest.save) await latest.save.delete();
      else localStorage.removeItem(draftStorageKey(entry.id));
      onDeleted(latest.save ? { kind: "save", id: latest.save.id, title: latest.title } : entry);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not delete the bouquet. Please try again.");
    } finally { setBusy(false); }
  }
  return <dialog ref={dialog} aria-labelledby="delete-bouquet-title" aria-describedby="delete-bouquet-notice"
    onKeyDown={event => event.stopPropagation()} onPaste={event => event.stopPropagation()}
    onCancel={event => { event.preventDefault(); if (!busy) onCancel(); }}
    className="fixed inset-0 m-auto w-[min(24rem,calc(100%-2rem))] rounded-2xl bg-white p-6 text-start text-base text-black backdrop:bg-black/20 backdrop:backdrop-blur-sm">
    <h2 id="delete-bouquet-title" className="text-xl font-medium wrap-anywhere">Delete “{detail?.title ?? entry.title}”?</h2>
    <p id="delete-bouquet-notice" className="mt-3 text-base text-black/70">{detail?.notice ?? (error ? "" : "Checking sharing settings…")}</p>
    {error && <p role="alert" className="mt-2 text-sm text-red-800">{error}</p>}
    <div className="mt-5 flex gap-3">
      <button type="button" autoFocus disabled={busy} onClick={onCancel} className="min-h-11 flex-1 rounded-lg bg-black/5">Cancel</button>
      <button type="button" disabled={!detail || busy} onClick={() => void remove()}
        className="min-h-11 flex-1 rounded-lg bg-[#B81D42] text-white disabled:opacity-50">{busy ? "Deleting…" : "Delete bouquet"}</button>
    </div>
  </dialog>;
}
