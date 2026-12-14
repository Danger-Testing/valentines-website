import type { AppSaveHandle, AppSaveSnapshot } from "@dangertesting/sdk";
import { arrangementPayload, readArrangement, setArtwork } from "./app-save-bouquet";
import { flowerUrl, bouquetRequestId, matchesArrangement, type BouquetDraft } from "./drafts";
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
      if (!player.saves.supported) throw new Error("Cannot connect to Danger storage.");
      let current = this.current;
      const previous = current && readArrangement(current.snapshot);
      const bouquet = {
        custom_title: draft.customTitle || null, from_name: draft.fromName || null,
        to_name: draft.toName || null, note: draft.note || null,
        bg_color: draft.bgColor, image_url: flowerUrl(draft.flowerImage),
        show_links: draft.showLinks,
        legacyLikes: previous?.legacyLikes,
        items: draft.items, paths: previous?.paths ?? [],
      };
      const payload = arrangementPayload(bouquet);
      if (!current) {
        this.requestId ??= bouquetRequestId(localId);
        const save = await player.saves.create({ kind: "bouquet", ...payload, requestId: this.requestId });
        current = { save, snapshot: await save.read() };
        this.current = current;
        this.previewPending = true;
        commit(current);
      }
      if (!matchesArrangement(draft, readArrangement(current.snapshot))) {
        const expectedVersion = this.baseVersion ?? current.snapshot.version;
        const result = await current.save.update({ ...payload, expectedVersion });
        let snapshot: AppSaveSnapshot;
        if (result.status === "success") {
          snapshot = result.state;
        } else if (result.error.code === "conflict") {
          snapshot = result.error.state;
          if (!matchesArrangement(draft, readArrangement(snapshot))) throw new BouquetEditConflict();
        } else {
          throw new Error("Could not save this bouquet (" + result.error.code + ").");
        }
        current = { save: current.save, snapshot };
        this.current = current;
        this.previewPending = true;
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
