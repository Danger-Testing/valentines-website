import { theme } from "@/lib/theme";
import type { PendingPublication } from "./danger-bouquet";
import type { AppSaveHandle } from "@dangertesting/sdk";
import type { Player } from "./use-danger-player";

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
// If a post response is lost, check the chat before offering another copy.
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
    const url = await save.shareLink();
    if (pending === "posting") {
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
    localStorage.setItem(key, "posting");
    await player.comments.post({ save: save.id });
    localStorage.removeItem(key);
  });
}
