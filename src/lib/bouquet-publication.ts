import type { AppSaveHandle } from "@dangertesting/sdk";
import type { PendingPublication } from "./danger-bouquet";
import type { Player } from "./use-danger-player";

const legacyKey = "linkbouquet:app-saves:publication:v1";
const receiptKey = (id: string) => `linkbouquet:publish:${id}`;

export function legacyPublication(): PendingPublication | null {
  try { return JSON.parse(localStorage.getItem(legacyKey) || "null"); }
  catch { return null; }
}

export function forgetPublication(id: string) {
  localStorage.removeItem(receiptKey(id));
  if (legacyPublication()?.slug === id) localStorage.removeItem(legacyKey);
}

export async function publishBouquet(player: Player, viewerId: number, save: AppSaveHandle) {
  return navigator.locks.request(receiptKey(save.id), async () => {
    const snapshot = await save.read();
    const url = player.shareUrl("save." + save.id);
    if (!snapshot.sharing.inGallery) {
      // Keep the receipt until both the post and the gallery update have succeeded.
      const legacy = legacyPublication();
      const legacyId = legacy?.slug === save.id && (!legacy.viewerId || legacy.viewerId === viewerId)
        ? legacy.clientMessageId : null;
      const key = receiptKey(save.id);
      const receipt = localStorage.getItem(key) || legacyId || crypto.randomUUID();
      localStorage.setItem(key, receipt);
      if (snapshot.permissions.claim) await save.claim();
      if (snapshot.sharing.audience !== "public") {
        await save.setSharing({ audience: "public", publicRole: "viewer" });
      }
      await player.postComment(url, receipt);
      await save.setSharing({ audience: "public", publicRole: "viewer", commentReceiptId: receipt });
    }
    forgetPublication(save.id);
    return url;
  });
}
