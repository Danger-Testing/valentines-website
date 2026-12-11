import type { AppSaveHandle, AppSaveSnapshot } from "@dangertesting/sdk";
import { arrangementPayload, readArrangement, setArtwork } from "./app-save-bouquet";
import { bouquetRequestId, matchesArrangement, type BouquetDraft } from "./drafts";
import type { Player } from "./use-danger-player";

export class BouquetEditConflict extends Error {
  constructor() { super("Another editor changed this bouquet."); }
}

type SavedBouquet = { save: AppSaveHandle; snapshot: AppSaveSnapshot };

// One writer per open editor. Sharing joins the same queue as background edits.
export class BouquetAutosave {
  current: SavedBouquet | null = null;
  baseVersion?: number;
  private tail = Promise.resolve();
  private requestId?: string;
  private previewPending = false;

  whenIdle() {
    return this.tail;
  }

  write(player: Player, localId: string, draft: BouquetDraft, commit: (saved: SavedBouquet) => void, preparePreview = false) {
    const run = this.tail.then(async () => {
      if (!player.appSaves.supported) throw new Error("Cannot connect to Danger storage.");
      let current = this.current;
      const previous = current && readArrangement(current.snapshot);
      const bouquet = {
        custom_title: draft.customTitle || null, from_name: draft.fromName || null,
        to_name: draft.toName || null, note: draft.note || null,
        bg_color: draft.bgColor, image_url: `/${draft.flowerImage}.png`,
        items: draft.items, paths: previous?.paths ?? [],
      };
      const payload = arrangementPayload(bouquet);
      if (!current) {
        this.requestId ??= bouquetRequestId(localId);
        const save = await player.appSaves.create({ kind: "bouquet", ...payload, requestId: this.requestId });
        current = { save, snapshot: await save.read() };
        this.current = current;
        this.previewPending = true;
        commit(current);
      }
      if (!matchesArrangement(draft, readArrangement(current.snapshot))) {
        const expectedVersion = this.baseVersion ?? current.snapshot.version;
        let snapshot: AppSaveSnapshot;
        try {
          snapshot = await current.save.update({ ...payload, expectedVersion });
        } catch (error) {
          // A lost response can mean our write succeeded. Adopt only the requested content.
          snapshot = await current.save.read();
          if (!matchesArrangement(draft, readArrangement(snapshot))) {
            if (snapshot.version !== expectedVersion) throw new BouquetEditConflict();
            throw error;
          }
        }
        current = { save: current.save, snapshot };
        this.current = current;
        this.previewPending = true;
        commit(current);
      }
      if (current.snapshot.sharing.audience === "private") {
        const { sharing } = await current.save.setSharing({ audience: "unlisted", linkRole: "viewer" });
        // Sharing does not advance the content version used for optimistic edits.
        current = { ...current, snapshot: { ...current.snapshot, sharing } };
        this.current = current;
        commit(current);
      }
      this.baseVersion = current.snapshot.version;
      if (this.previewPending || preparePreview) {
        await setArtwork(current.save, bouquet);
        this.previewPending = false;
      }
      return current;
    });
    this.tail = run.then(() => {}, () => {});
    return run;
  }
}
