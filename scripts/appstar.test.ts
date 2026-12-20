import { afterEach, expect, mock, test } from "bun:test";
import type { AppSaveHandle, AppstarClient } from "@appstar/sdk";
import { signInForBouquet } from "../src/lib/use-appstar-player";
import { openBouquet } from "../src/lib/app-save-bouquet";
import { hasPendingChat, publishBouquet } from "../src/lib/bouquet-publication";

test("guest attribution is saved before starting sign-in, without editing an account", async () => {
  const steps: unknown[] = [];
  const auth = {
    current: { kind: "guest" },
    updateGuest: async (input: unknown) => { steps.push(input); },
    signIn: async (input: unknown) => { steps.push(input); },
  };
  const player = { auth } as unknown as AppstarClient;
  await signInForBouquet(player, "  Ada ", "ada@example.org");
  auth.current.kind = "account";
  await signInForBouquet(player, "Different name");
  expect(steps).toEqual([{ displayName: "Ada" }, { email: "ada@example.org" }, { email: undefined }]);
});

test("player selections and standalone links open the same existing save", async () => {
  const save = { id: "abc", read: async () => ({
    kind: "bouquet", title: "Earlier title", data: { items: [], note: "Keep me" },
  }) };
  const open = mock(async () => save);
  const openCurrent = mock(async () => save);
  const player = { saves: { open, openCurrent } } as unknown as AppstarClient;
  const selected = await openBouquet(player, "abc", true);
  const linked = await openBouquet(player, "abc", false);
  expect(openCurrent).toHaveBeenCalledTimes(1);
  expect(open).toHaveBeenCalledWith("abc");
  expect(linked.save.id).toBe(selected.save.id);
  expect(selected.data).toMatchObject({ custom_title: "Earlier title", note: "Keep me" });
});

const storage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
const locks = Object.getOwnPropertyDescriptor(navigator, "locks");
afterEach(() => {
  if (storage) Object.defineProperty(globalThis, "localStorage", storage);
  else Reflect.deleteProperty(globalThis, "localStorage");
  if (locks) Object.defineProperty(navigator, "locks", locks);
  else Reflect.deleteProperty(navigator, "locks");
});

function chat() {
  const receipts = new Map<string, string>();
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: (key: string) => receipts.get(key) ?? null,
    setItem: (key: string, value: string) => receipts.set(key, value),
    removeItem: (key: string) => receipts.delete(key),
  } });
  Object.defineProperty(navigator, "locks", { configurable: true, value: {
    request: (_: string, run: () => Promise<void>) => run(),
  } });
  const sharing = { showOnProfile: false };
  const publishToProfile = mock(async () => { sharing.showOnProfile = true; });
  const url = "https://appstar.so/apps/example?s=abc";
  const save = { id: "abc", read: async () => ({ sharing }), publishToProfile,
    shareLink: async () => url } as unknown as AppSaveHandle;
  const post = mock(async (card: { save: string; clientMessageId: string }) => { expect(card.save).toBe(save.id); });
  const list = mock(async () => ({ items: [{ actorId: "7", text: url }] }));
  const player = { comments: { post, list } } as unknown as AppstarClient;
  return { player, save, sharing, publishToProfile, post, receipts };
}

test("a lost chat response retries the same card exactly once without republishing", async () => {
  const { player, save, publishToProfile, post } = chat();
  post.mockRejectedValueOnce(new Error("timeout"));
  await expect(publishBouquet(player, save, 7)).rejects.toThrow("timeout");
  expect(hasPendingChat(save.id)).toBe(true);
  await publishBouquet(player, save, 7);
  await publishBouquet(player, save, 7);
  expect(publishToProfile).toHaveBeenCalledTimes(1);
  expect(post).toHaveBeenCalledTimes(2);
  const card = post.mock.calls[0][0];
  expect(card.save).toBe(save.id);
  expect(card.clientMessageId).toMatch(/^[0-9a-f-]{36}$/);
  expect(post.mock.calls[1][0]).toEqual(card);
  expect(hasPendingChat(save.id)).toBe(false);
});

test("legacy unfinished receipts still recognize a previously delivered card", async () => {
  const { player, save, sharing, post, receipts } = chat();
  sharing.showOnProfile = true;
  receipts.set("linkbouquet:pending-chat:abc", "posting");
  await publishBouquet(player, save, 7);
  expect(post).not.toHaveBeenCalled();
  expect(receipts.size).toBe(0);
});
