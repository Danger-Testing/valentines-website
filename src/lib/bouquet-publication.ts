import { theme } from "@/lib/theme";
import type { PendingPublication } from "./appstar-bouquet";
import type { AppSaveHandle } from "@appstar/sdk";
import type { Player } from "./use-appstar-player";

const legacyKey = `${theme.storage}:app-saves:publication:v1`;
const receiptKey = (id: string) => `${theme.storage}:publish:${id}`;

export function legacyPublication(): PendingPublication | null {
  try { return JSON.parse(localStorage.getItem(legacyKey) || "null"); }
  catch { return null; }
}

export function forgetPublication(id: string) {
  localStorage.removeItem(receiptKey(id));
  localStorage.removeItem(pendingChatKey(id));
  if (legacyPublication()?.slug === id) localStorage.removeItem(legacyKey);
}

// Profile publication and posting its card are separate SDK operations.
// Persist the SDK message ID before posting so a retry cannot duplicate a card.
const pendingChatKey = (id: string) => `${theme.storage}:pending-chat:` + id;
export function hasPendingChat(id: string) {
  try { return localStorage.getItem(pendingChatKey(id)) !== null; }
  catch { return false; }
}

export async function publishBouquet(player: Player, save: AppSaveHandle, viewerId: number) {
  const key = pendingChatKey(save.id);
  await navigator.locks.request(key, async () => {
    const snapshot = await save.read();
    const pending = localStorage.getItem(key);
    if (snapshot.sharing.showOnProfile && !pending) return;
    if (!snapshot.sharing.showOnProfile) {
      localStorage.setItem(key, "profile");
      await save.publishToProfile({ confirmPublicChat: true });
    }
    // Old clients saved "posting" without a message ID. Check those receipts once.
    if (pending === "posting") {
      const url = await save.shareLink();
      let before: number | undefined;
      do {
        const page = await player.comments.list({ limit: 50, before });
        if (page.items.some(item => String(item.actorId) === String(viewerId) && item.text === url)) {
          localStorage.removeItem(key);
          return;
        }
        before = page.previousCursor ?? undefined;
      } while (before !== undefined);
    }
    const clientMessageId = pending && pending !== "profile" && pending !== "posting"
      ? pending : crypto.randomUUID();
    localStorage.setItem(key, clientMessageId);
    await player.comments.post({ save: save.id, clientMessageId });
    localStorage.removeItem(key);
  });
}
