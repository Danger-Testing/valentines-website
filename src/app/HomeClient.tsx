import { useScene } from "@/app/use-scene";
import { theme } from "@/lib/theme";
import { BouquetDelivery, BouquetShareHeader } from "@/components/BouquetDelivery";
import type { AppSaveHandle, AppSaveSnapshot } from "@appstar/sdk";
import { openBouquet, readArrangement } from "@/lib/app-save-bouquet";
import { BouquetAutosave, BouquetEditConflict } from "@/lib/bouquet-autosave";
import { getBouquetTitle } from "@/lib/bouquet-title";
import type { BouquetEntry } from "@/components/DeleteBouquetDialog";
import { BouquetLibrary } from "@/components/BouquetLibrary";
import { BouquetSaveControls } from "@/components/BouquetSaveControls";
import { useState, useRef, useCallback, useEffect, useEffectEvent, useMemo } from "react";
import { Check, Copy, Share2, Eye, X, Flower2, Plus, Undo2 } from "lucide-react";
import type { MediaItem, MediaType } from "@/lib/bouquet";
import {
  DEFAULT_FLOWER_IMAGE,
  DEFAULT_BOUQUET_NOTE,
  editableBouquetNote,
  readDraft,
  localDraftId,
  bouquetSaveId,
  rememberBouquetSave,
  forgetBouquetSave,
  lastLocalDraftId,
  rememberLocalDraft,
  draftStorageKey,
  matchesArrangement, FLOWER_OPTIONS, flowerSelection, flowerUrl,
  isEmptyDraft,
  writeDraft,
  type BouquetDraft,
} from "@/lib/drafts";
import { useAppstarPlayer, signInForBouquet } from "@/lib/use-appstar-player";
import { forgetPublication, hasPendingChat, legacyPublication, publishBouquet } from "@/lib/bouquet-publication";
import { useDialogViewport } from "@/lib/use-dialog-viewport";
import { PointerDrag } from "@/lib/pointer-gestures";
import {
  InstagramEmbed,
  YouTubeEmbed,
  SpotifyEmbed,
  TwitterEmbed,
  SubstackEmbed,
  LetterboxdEmbed,
  LinkEmbed,
} from "@/components/embeds";
import { AddLinkDrawer } from "@/components/AddLinkDrawer";
import { createId } from "@/lib/utils";

const AUTOSAVE_DELAY_MS = 750;

function BouquetTitleInput({ generated, custom, onChange }: {
  generated: string; custom: string; onChange: (value: string) => void;
}) {
  const [cleared, setCleared] = useState(false);
  return <input aria-label={theme.itemName + " title"} maxLength={200} className="bouquet-field bouquet-control-surface"
    value={custom || (cleared ? "" : generated)}
    onChange={(event) => {
      const value = event.target.value;
      setCleared(value === "");
      onChange(value);
    }}
    onBlur={() => {
      setCleared(false);
      if (custom !== custom.trim()) onChange(custom.trim());
    }} />;
}

export function LoadingFallback() {
  return (
    <div className="bouquet-loading min-h-screen bg-white flex flex-col items-center justify-center gap-4">
      <div className="w-12 h-12 border-4 border-gray-200 border-t-black rounded-full animate-spin"></div>
      <p className="text-black font-medium">Loading...</p>
    </div>
  );
}

// A player reload recreates its iframe at the app root. Keep the current edit
// route in this tab, scoped to the connected viewer.
function rememberEditor(viewerId: number | null, saveId?: string | null) {
  const key = `${theme.storage}:editor:${viewerId ?? "guest"}`;
  try {
    if (saveId === undefined) return sessionStorage.getItem(key);
    if (saveId) sessionStorage.setItem(key, saveId);
    else sessionStorage.removeItem(key);
  } catch { /* Explicit editor URLs still work without session storage. */ }
  return null;
}

const intentKey = `${theme.storage}:sign-in-return`;
function readShareIntent(): { id: string; action: string } | null {
  try {
    const intent = JSON.parse(sessionStorage.getItem(intentKey) || "null");
    return intent && typeof intent.id === "string" && ["keep", "publish"].includes(intent.action) ? intent : null;
  } catch { return null; }
}

export default function HomeClient() {
  const appstar = useAppstarPlayer();
  if (appstar.phase === "opening") return <LoadingFallback />;
  if (appstar.phase === "failed") return <div role="alert" className="bg-white p-6">Couldn’t connect to Appstar. <button onClick={appstar.retry}>Try again</button></div>;
  return <ConnectedHome appstar={appstar} />;
}

function ConnectedHome({ appstar }: { appstar: ReturnType<typeof useAppstarPlayer> }) {
  const [params] = useState(() => new URLSearchParams(location.search));
  const [lastDraftId] = useState(lastLocalDraftId);
  const [returnIntent] = useState(readShareIntent);
  const [lastEdit] = useState(() => ({ viewerId: appstar.viewerId, id: rememberEditor(appstar.viewerId) }));
  const draftId = localDraftId(params.get("bouquet") ?? params.get("draft"));
  let slug = params.get("save") || params.get("b") || (draftId ? null : appstar.savedStateId) || params.get("s");
  let editRequested = params.get("edit") === "1";
  if (!slug && !draftId && returnIntent) {
    slug = returnIntent.id;
    editRequested = true;
  }
  if (!slug && !draftId && lastEdit?.viewerId === appstar.viewerId && lastEdit.id) {
    slug = lastEdit.id;
    editRequested = true;
  }
  const [linkedSave] = useState(() => bouquetSaveId(draftId || lastDraftId, appstar.viewerId));
  if (!slug && linkedSave) {
    slug = linkedSave;
    editRequested = true;
  }
  return <Home editRequested={editRequested} key={JSON.stringify([params.toString(), slug])} slug={slug} draftId={draftId || lastDraftId} appstar={appstar} />;
}

function parseUrl(url: string): { type: MediaType; id: string } | null {
  url = url.trim();
  if (!url) return null;

  // Accept plain domains and pasted links without requiring a protocol.
  const hasScheme =
    /^[a-z][a-z\d+.-]*:/i.test(url) && !/^[^/?#:]+:\d+(?:[/?#]|$)/.test(url);
  try {
    const parsed = new URL(
      url.startsWith("//")
        ? `https:${url}`
        : hasScheme
          ? url
          : `https://${url}`,
    );
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:")
      return null;
    if (
      !hasScheme &&
      !/\.(?:[a-z]{2,}|xn--[a-z0-9-]{2,})$/i.test(parsed.hostname) &&
      parsed.hostname !== "localhost"
    ) {
      return null;
    }
    url = parsed.href;
  } catch {
    return null;
  }

  const igMatch = url.match(/instagram\.com\/(?:reel|p)\/([A-Za-z0-9_-]+)/);
  if (igMatch) return { type: "instagram", id: igMatch[1] };

  const ytMatch = url.match(
    /(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]+)/,
  );
  if (ytMatch) return { type: "youtube", id: ytMatch[1] };

  const spotifyMatch = url.match(
    /spotify\.com\/(track|album|playlist)\/([A-Za-z0-9]+)/,
  );
  if (spotifyMatch)
    return { type: "spotify", id: `${spotifyMatch[1]}/${spotifyMatch[2]}` };

  const substackMatch = url.match(
    /(?:([a-zA-Z0-9-]+)\.substack\.com|www\.([a-zA-Z0-9-]+)\.[a-z]+)\/p\/([a-zA-Z0-9-]+)/,
  );
  if (substackMatch) return { type: "substack", id: url };

  const letterboxdMatch = url.match(
    /letterboxd\.com\/(?:film\/([a-zA-Z0-9-]+)|([a-zA-Z0-9_]+)\/film\/([a-zA-Z0-9-]+))/,
  );
  if (letterboxdMatch) return { type: "letterboxd", id: url };

  const twitterMatch = url.match(
    /(?:twitter\.com|x\.com)\/([a-zA-Z0-9_]+)\/status\/(\d+)/,
  );
  if (twitterMatch) return { type: "twitter", id: twitterMatch[2] };

  // Fallback: any valid web address becomes a generic link.
  return { type: "link", id: url };
}

function readLinkDrop(transfer: DataTransfer) {
  const address = transfer
    .getData("text/uri-list")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line && !line.startsWith("#"));
  return parseUrl(address || transfer.getData("text/plain"));
}

function Home({ slug, draftId, appstar, editRequested }: { editRequested: boolean; slug: string | null; draftId: string; appstar: ReturnType<typeof useAppstarPlayer> }) {
  const [pendingSaveId] = useState(() => legacyPublication()?.slug);

  const initialDraftKey = draftStorageKey(slug || draftId);
  const [initialDraft] = useState(() => (!slug || editRequested) ? readDraft(initialDraftKey) : null);
  const [items, setItems] = useState<MediaItem[]>(initialDraft?.items || []);
  const [showInput, setShowInput] = useState(false);
  const [replacement, setReplacement] = useState<{ id: string; url: string }>();
  const openLinkInput = () => {
    setReplacement(undefined);
    setShowStyle(false);
    setShowInput(true);
  };
  const [showStyle, setShowStyle] = useState(false);
  const [showModal, setShowModal] = useState<MediaItem | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [isDraggingOverCanvas, setIsDraggingOverCanvas] = useState(false);
  const [scaling, setScaling] = useState<string | null>(null);
  const [scaleStart, setScaleStart] = useState({ distance: 0, itemScale: 1 });

  const [activeSave, setActiveSave] = useState<AppSaveHandle | null>(null);
  const [saveSnapshot, setSaveSnapshot] = useState<AppSaveSnapshot | null>(null);
  const [writer] = useState(() => new BouquetAutosave());
  const [syncError, setSyncError] = useState<Error | null>(null);
  const [syncAttempt, setSyncAttempt] = useState(0);
  const [shareResult, setShareResult] = useState<{ url: string; published: boolean } | null>(null);
  const shareUrl = shareResult?.url;
  const [sentTo, setSentTo] = useState("");
  const [signInError, setSignInError] = useState("");
  const [isShareUrlCopied, setIsShareUrlCopied] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(Boolean(slug));
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isViewingShared, setIsViewingShared] = useState(
    Boolean(slug) && !editRequested,
  );
  const [flowerImage, setFlowerImage] = useState(initialDraft?.flowerImage || DEFAULT_FLOWER_IMAGE);

  const [bgColor, setBgColor] = useState(initialDraft?.bgColor || theme.background);
  const [showLinks, setShowLinks] = useState(initialDraft?.showLinks ?? false);
  const [sharing, setSharing] = useState(false);
  // Preview only changes the presentation. Ownership and autosave stay with the editor.
  const [previewing, setPreviewing] = useState(false);
  const viewing = isViewingShared || previewing;
  const showNoteModal = sharing && !previewing;
  const [note, setNote] = useState(
    editableBouquetNote(initialDraft?.note ?? DEFAULT_BOUQUET_NOTE),
  );
  const [guestDefault] = useState(() => !slug && !appstar.viewerId ? appstar.viewerName : "");
  const pendingGuestSender = useRef<string | null>(null);
  const discarded = useRef(false);
  const [fromName, setFromName] = useState(initialDraft?.fromName ?? guestDefault);
  const [toName, setToName] = useState(initialDraft?.toName || "");
  const [customTitle, setCustomTitle] = useState(initialDraft?.customTitle || "");
  const [savedNote, setSavedNote] = useState<string | null>(null);
  const [savedFromName, setSavedFromName] = useState<string | null>(null);
  const [savedToName, setSavedToName] = useState<string | null>(null);
  const [wantsToPublish, setWantsToPublish] = useState(false);
  const [canvasScale, setCanvasScale] = useState(1);
  const [toast, setToast] = useState<{
    message: string;
    type: "error" | "success";
  } | null>(null);

  const canvasRef = useRef<HTMLDivElement>(null);
  const [draftStatus, setDraftStatus] = useState("");
  const [undoStack, setUndoStack] = useState<MediaItem[][]>([]);
  const knownSave = Boolean(activeSave || slug);
  const attribution = appstar.viewerId && (!knownSave || !fromName.trim()) ? appstar.viewerName : fromName;
  const draft = useMemo<BouquetDraft>(() => ({
    version: 1, items, flowerImage, bgColor, note, customTitle, fromName, toName, isGallery: false,
    ...(showLinks ? { showLinks } : {}),
  }), [items, flowerImage, bgColor, note, customTitle, fromName, toName, showLinks]);
  const freshBouquet = !knownSave && isEmptyDraft(draft, guestDefault);
  const normalizedDraft = useMemo(() => ({ ...draft, customTitle: customTitle.trim(), fromName: attribution.trim() }),
    [draft, customTitle, attribution]);
  const generatedTitle = freshBouquet && !attribution.trim()
    ? theme.freshTitle : getBouquetTitle(attribution, toName);
  const title = customTitle.trim() || generatedTitle;
  const draftKey = activeSave ? draftStorageKey(activeSave.id) : initialDraftKey;
  const checkpoint = () =>
    setUndoStack((previous) => [...previous.slice(-29), items]);

  useEffect(() => {
    if (!slug && !activeSave) rememberLocalDraft(draftId);
    if (isViewingShared || isLoading || loadError) return;
    rememberEditor(appstar.viewerId, activeSave?.id ?? null);
  }, [slug, activeSave, draftId, isViewingShared, isLoading, loadError, appstar.viewerId]);

  async function flushBeforeSwitch() {
    if (freshBouquet || checkingReceipt || isViewingShared || isLoading || loadError) return true;
    try {
      await persistBouquet();
      return true;
    } catch {
      const current = writer.current;
      const key = current ? draftStorageKey(current.save.id) : draftKey;
      if (writeDraft(key, { ...draft, baseVersion: writer.baseVersion }, guestDefault)) return true;
      showToast("Could not save your changes. Try again before switching bouquets.");
      return false;
    }
  }

  async function startBouquet() {
    if (!await flushBeforeSwitch()) return;
    await openNewBouquet();
  }

  function bouquetDeleted(entry: BouquetEntry) {
    if (entry.kind !== "save") return;
    if (entry.id === activeSave?.id) discarded.current = true;
    forgetBouquetSave(entry.id);
    forgetPublication(entry.id);
    if (rememberEditor(appstar.viewerId) === entry.id) rememberEditor(appstar.viewerId, null);
    if (entry.id === activeSave?.id) void openNewBouquet(true);
  }

  async function openNewBouquet(replace = false) {
    rememberEditor(appstar.viewerId, null);
    const next = `local-${crypto.randomUUID()}`;
    if (appstar.savedStateId && appstar.client?.player) {
      rememberLocalDraft(next);
      try { await appstar.client.player.openRoot(); }
      catch {
        if (!replace) { showToast("Could not open a new bouquet. Please try again."); return; }
        // The deleted save cannot be reopened. An explicit local edit route still works.
      }
    } else if (!writer.current && !knownSave && !location.search) {
      history.replaceState(history.state, "", `/?bouquet=${draftId}`);
    }
    const url = `/?bouquet=${next}`;
    if (replace) location.replace(url);
    else location.assign(url);
  }

  const checkpointDraft = useCallback(() => {
    if (discarded.current) return;
    if (pendingGuestSender.current !== null && appstar.client?.auth.current?.kind === "guest") {
      const displayName = pendingGuestSender.current.trim().slice(0, 100);
      if ((appstar.client.auth.current.displayName ?? "") !== displayName) {
        void appstar.client.auth.updateGuest({ displayName }).catch(() => {});
      }
      pendingGuestSender.current = null;
    }
    const current = writer.current;
    const key = current ? draftStorageKey(current.save.id) : initialDraftKey;
    let success = true;
    if (current && matchesArrangement(normalizedDraft, readArrangement(current.snapshot))) {
      try { localStorage.removeItem(key); } catch { success = false; }
    } else {
      success = writeDraft(key, { ...draft, baseVersion: writer.baseVersion }, knownSave ? "" : guestDefault);
    }
    setDraftStatus(success ? (appstar.client ? "Saved on this device" : "Saved on this device only") : "Could not save on this device");
  }, [writer, initialDraftKey, normalizedDraft, draft, knownSave, guestDefault, appstar.client]);

  // Older builds left a gallery save under the root draft key. Recover its identity
  // without interrupting editing or applying the receipt to another local draft.
  const [checkedReceipt, setCheckedReceipt] = useState<string>();
  const checkingReceipt = !activeSave && !slug && draftId === "new" && initialDraft &&
    pendingSaveId && pendingSaveId !== checkedReceipt;
  useEffect(() => {
    if (!checkingReceipt || !initialDraft || !pendingSaveId || !appstar.client) return;
    let cancelled = false;
    void openBouquet(appstar.client, pendingSaveId, false).then(({ save, snapshot, data }) => {
      if (cancelled || !snapshot.permissions.edit || !matchesArrangement(initialDraft, data)) return;
      setActiveSave(save);
      setSaveSnapshot(snapshot);
      writer.current = { save, snapshot };
      history.replaceState(history.state, "", `/?save=${encodeURIComponent(save.id)}&edit=1`);
      try { localStorage.removeItem(initialDraftKey); } catch { /* The edit URL retains the identity. */ }
    }).catch(() => { /* Keep editing the local copy. */ }).finally(() => {
      if (!cancelled) setCheckedReceipt(pendingSaveId);
    });
    return () => { cancelled = true; };
  }, [checkingReceipt, initialDraft, initialDraftKey, pendingSaveId, appstar.client, writer]);
  const copyResetTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Show toast notification
  const showToast = useCallback(
    (message: string, type: "error" | "success" = "error") => {
      setToast({ message, type });
      if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
      toastTimeoutRef.current = setTimeout(() => setToast(null), 4000);
    },
    [],
  );

  const copyShareUrl = async () => {
    if (!shareUrl) return;

    try {
      const copiedWithClipboard = await navigator.clipboard?.writeText(shareUrl).then(() => true, () => false);
      if (!copiedWithClipboard) {
        const input = document.createElement("textarea");
        input.value = shareUrl;
        input.setAttribute("readonly", "");
        input.style.position = "fixed";
        input.style.opacity = "0";
        document.body.appendChild(input);
        input.select();
        const copied = document.execCommand("copy");
        document.body.removeChild(input);
        if (!copied) throw new Error("Copy failed");
      }
      setIsShareUrlCopied(true);
      if (copyResetTimeoutRef.current) {
        clearTimeout(copyResetTimeoutRef.current);
      }

      copyResetTimeoutRef.current = setTimeout(() => {
        setIsShareUrlCopied(false);
      }, 2000);
    } catch {
      showToast("Could not copy the link. Please copy it manually.", "error");
    }
  };

  useEffect(() => {
    return () => {
      if (copyResetTimeoutRef.current) {
        clearTimeout(copyResetTimeoutRef.current);
      }
      if (toastTimeoutRef.current) {
        clearTimeout(toastTimeoutRef.current);
      }
    };
  }, []);

  // Load bouquet from URL if slug parameter exists
  useEffect(() => {
    let isEditMode = editRequested;
    if (slug) {
      let cancelled = false;
      const load = async () => {
        if (!appstar.client) throw new Error("Cannot connect to App Saves.");
        const opened = await openBouquet(appstar.client, slug, appstar.savedStateId === slug);
        if (!cancelled) {
          setActiveSave(opened.save);
          setSaveSnapshot(opened.snapshot);
          isEditMode = opened.snapshot.permissions.edit && (editRequested || opened.snapshot.role !== "owner");
          writer.current = opened;
          writer.baseVersion = initialDraft?.baseVersion ?? opened.snapshot.version;
        }
        return opened.data;
      };
      load()
        .then((result) => {
          if (cancelled) return;
          const draft = isEditMode ? initialDraft : null;
          setItems(draft?.items ?? result.items);
          setCustomTitle(draft ? draft.customTitle || "" : result.custom_title || "");
          setSavedNote(result.note || null);
          setSavedFromName(result.from_name || null);
          setSavedToName(result.to_name || null);
          setBgColor(draft?.bgColor || result.bg_color || theme.background);
          setShowLinks(Boolean(draft ? draft.showLinks : result.show_links));
          // Also set editable note/names if in edit mode
          if (isEditMode) {
            const existingNote = draft?.note ?? result.note ?? "";
            setNote(writer.current?.snapshot.sharing.audience === "private" ? editableBouquetNote(existingNote) : existingNote);
            setFromName(draft?.fromName ?? result.from_name ?? "");
            setToName(draft?.toName ?? result.to_name ?? "");
          }
          setFlowerImage(draft?.flowerImage ?? flowerSelection(result.image_url));
          // Only set as viewing shared if not in edit mode
          if (isEditMode) {
            setIsViewingShared(false);
          } else {
            setIsViewingShared(true);
          }
          setIsLoading(false);
        })
        .catch(() => {
          if (cancelled) return;
          setLoadError(
            "We couldn’t connect to your bouquet. Please try again.",
          );
          setIsLoading(false);
        });
      return () => {
        cancelled = true;
      };
    }
  }, [slug, editRequested, initialDraft, appstar.client, appstar.savedStateId, writer]);

  const receiveSave = useEffectEvent((snapshot: AppSaveSnapshot | null) => {
    if (!snapshot) {
      setSaveSnapshot(null);
      setLoadError("This bouquet is no longer available. Try reopening the link.");
      return;
    }
    setLoadError(null);
    setSaveSnapshot(snapshot);
    const previous = writer.current;
    const updated = readArrangement(snapshot);
    if (!isViewingShared && snapshot.permissions.edit) {
      // Keep local work on conflict. A clean editor can adopt another editor's revision immediately.
      if (!previous || snapshot.version <= previous.snapshot.version ||
          !matchesArrangement(normalizedDraft, readArrangement(previous.snapshot))) return;
      writer.current = { ...previous, snapshot };
      writer.baseVersion = snapshot.version;
      setFromName(updated.from_name || "");
      setToName(updated.to_name || "");
      setNote(updated.note || "");
    } else if (!isViewingShared) {
      setIsViewingShared(true);
      setPreviewing(false);
      setSharing(false);
      setSentTo("");
      setShareResult(null);
      setShowInput(false);
      setShowStyle(false);
      setUndoStack([]);
    }
    setItems(updated.items);
    setCustomTitle(updated.custom_title || "");
    setSavedNote(updated.note || null);
    setSavedFromName(updated.from_name || null);
    setSavedToName(updated.to_name || null);
    setBgColor(updated.bg_color || theme.background);
    setShowLinks(Boolean(updated.show_links));
    setFlowerImage(flowerSelection(updated.image_url));
  });
  useEffect(() => activeSave?.subscribe(snapshot => receiveSave(snapshot)), [activeSave]);

  const persistBouquet = useCallback(async (preparePreview = false) => {
    if (!appstar.client || isViewingShared || isLoading || loadError) throw new Error("Editing is unavailable.");
    return writer.write(appstar.client, draftId, normalizedDraft, ({ save, snapshot }) => {
      if (!slug && !activeSave) {
        if (appstar.viewerId) setFromName(normalizedDraft.fromName);
        rememberBouquetSave(draftId, appstar.viewerId, save.id);
        const url = new URL(location.href);
        url.searchParams.delete("draft");
        url.searchParams.delete("bouquet");
        url.searchParams.set("save", save.id);
        url.searchParams.set("edit", "1");
        history.replaceState(history.state, "", url);
        try {
          const pending = localStorage.getItem(initialDraftKey);
          if (pending) localStorage.setItem(draftStorageKey(save.id), pending);
          localStorage.removeItem(initialDraftKey);
        } catch { /* The edit URL still identifies the bouquet. */ }
      }
      setActiveSave(save);
      setSaveSnapshot(snapshot);
    }, preparePreview);
  }, [writer, normalizedDraft, draftId, slug, activeSave, initialDraftKey, appstar.client, appstar.viewerId, isLoading, isViewingShared, loadError]);

  useEffect(() => {
    if (isLoading || isViewingShared || loadError) return;
    let cancelled = false;
    let needsCheckpoint = true;
    const flushPendingDraft = () => {
      if (!needsCheckpoint) return;
      needsCheckpoint = false;
      checkpointDraft();
    };
    let retryDelay = 2000;
    let timer: ReturnType<typeof setTimeout>;
    const sync = async () => {
      flushPendingDraft();
      // Local previews still checkpoint edits, but cannot start a remote write.
      if (freshBouquet) {
        setSyncError(null);
        return;
      }
      if (!appstar.client || discarded.current || checkingReceipt || isSaving) return;
      try {
        // While an earlier write finishes, a newer edit can supersede this one.
        await writer.whenIdle();
        if (cancelled || discarded.current) return;
        await persistBouquet();
        if (!cancelled) {
          checkpointDraft();
          setSyncError(null);
        }
      } catch (error) {
        if (cancelled) return;
        setSyncError(error instanceof Error ? error : new Error("Could not sync changes."));
        if (error instanceof BouquetEditConflict) return;
        schedule(retryDelay);
        retryDelay = Math.min(retryDelay * 2, 30000);
      }
    };
    function schedule(delay = AUTOSAVE_DELAY_MS) {
      clearTimeout(timer);
      timer = setTimeout(sync, delay);
    }
    const reconnect = () => schedule();
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") flushPendingDraft();
    };
    schedule();
    window.addEventListener("online", reconnect);
    window.addEventListener("pagehide", flushPendingDraft);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      window.removeEventListener("online", reconnect);
      window.removeEventListener("pagehide", flushPendingDraft);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [writer, checkpointDraft, persistBouquet, isLoading, isViewingShared, loadError, freshBouquet, checkingReceipt, isSaving, syncAttempt, appstar.client]);

  function keepBothBouquets() {
    const id = `local-${crypto.randomUUID()}`;
    const key = draftStorageKey(id);
    if (!writeDraft(key, normalizedDraft) || !readDraft(key)) {
      showToast("Could not keep a copy on this device.");
      return;
    }
    discarded.current = true;
    try { localStorage.removeItem(draftKey); } catch { /* The new copy is recoverable. */ }
    location.assign(`/?bouquet=${id}`);
  }

  const shareArtwork = useMemo(() => ({
    image_url: flowerUrl(flowerImage), bg_color: bgColor, items, show_links: showLinks,
  }), [flowerImage, bgColor, items, showLinks]);
  const publishSelected = Boolean(appstar.viewerId && wantsToPublish && !saveSnapshot?.sharing.showOnProfile);
  const handleShare = async (publish: boolean) => {
    if (isSaving || !items.length || !appstar.client) return;
    setIsSaving(true);
    setSaveError(null);
    try {
      const { save } = await persistBouquet(true);
      if (publish && appstar.viewerId) await publishBouquet(appstar.client, save, appstar.viewerId);
      const url = await save.shareLink();
      refreshSharing(await save.read());
      setShareResult({ url, published: publish });
      setSaveError(null);
      setSharing(false);
      setSignInError("");
      setIsShareUrlCopied(false);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Could not prepare your share link. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  function togglePreview() {
    scene?.resetReveals();
    setPreviewing(!previewing);
  }
  const scene = useScene({
    player: appstar.client,
    canvasRect: () => canvasRef.current?.getBoundingClientRect(),
    inputOpen: showInput, items, artwork: flowerImage, background: bgColor, viewing,
    recipientPreview: previewing ? {
      backLabel: sharing ? "Back to sharing" : "Back to editing",
      close: togglePreview,
    } : undefined,
    customizing: showStyle, blocked: Boolean(showInput || showModal || showNoteModal || shareUrl || isLoading || loadError),
    setArtwork: setFlowerImage, setBackground: setBgColor, customize: setShowStyle,
    showLinks, setShowLinks,
    openInput: openLinkInput, preview: setShowModal,
    changeLink(id, url) {
      setReplacement({ id, url });
      setShowInput(true);
    },
    update: next => { checkpoint(); setItems(next); },
    sender: previewing ? normalizedDraft.fromName : savedFromName,
    recipient: previewing ? toName : savedToName,
    note: previewing ? note : savedNote,
  });
  const markerScale = scene ? Math.max(canvasScale, 0.55) : canvasScale;
  const activateItem = scene?.activate ?? setShowModal;

  const addItem = (
    type: MediaType,
    mediaId: string,
    position?: { x: number; y: number },
    label?: string,
  ) => {
    checkpoint();
    const newItem: MediaItem = {
      id: createId(),
      type,
      mediaId,
      ...(scene && label ? { label } : {}),
      x: position ? position.x : 30 + Math.random() * 40,
      y: position ? position.y : 30 + Math.random() * 40,
      rotation: 0,
      scale: 0.8,
    };
    const placed = scene?.create(newItem, position) ?? newItem;
    setItems((prev) => [...prev, placed]);
  };

  const canAcceptCanvasDrop = () => {
    if (
      viewing ||
      showInput ||
      showStyle ||
      showNoteModal ||
      shareUrl ||
      showModal
    ) {
      return false;
    }
    return Boolean(canvasRef.current);
  };

  const handleEditorDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    const hasLinkPayload = event.dataTransfer.types.some(
      (type) => type === "text/uri-list" || type === "text/plain",
    );
    if (!hasLinkPayload) return;

    if (!canAcceptCanvasDrop()) {
      setIsDraggingOverCanvas(false);
      return;
    }
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    if (!isDraggingOverCanvas) setIsDraggingOverCanvas(true);
  };

  const handleEditorDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    const related = event.relatedTarget as Node | null;
    if (!related || !event.currentTarget.contains(related)) {
      setIsDraggingOverCanvas(false);
    }
  };

  const handleEditorDrop = (event: React.DragEvent<HTMLDivElement>) => {
    setIsDraggingOverCanvas(false);
    if (!canAcceptCanvasDrop() || !canvasRef.current) return;

    const payload = readLinkDrop(event.dataTransfer);
    if (!payload) return;
    event.preventDefault();
    const rect = canvasRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = Math.max(
      5,
      Math.min(95, ((event.clientX - rect.left) / rect.width) * 100),
    );
    const y = Math.max(
      5,
      Math.min(95, ((event.clientY - rect.top) / rect.height) * 100),
    );
    addItem(payload.type, payload.id, { x, y });
  };

  const handleUrlSubmit = (url: string, label?: string): boolean => {
    const parsed = parseUrl(url);
    if (!parsed) return false;
    if (replacement) {
      const original = items.find(item => item.id === replacement.id);
      if (!original) return false;
      if (original.type !== parsed.type || original.mediaId !== parsed.id) {
        checkpoint();
        setItems(items.map(item => item.id === original.id
          ? { ...item, type: parsed.type, mediaId: parsed.id, label }
          : item));
      }
    } else {
      addItem(parsed.type, parsed.id, undefined, label);
    }
    setShowInput(false);
    return true;
  };

  const pasteLink = useEffectEvent((link: { type: MediaType; id: string }) => {
    addItem(link.type, link.id, scene ? undefined : { x: 50, y: 50 });
  });

  const itemDragRef = useRef<{
    gesture: PointerDrag;
    item: MediaItem;
    width: number;
    height: number;
    snapshot: MediaItem[];
  } | null>(null);
  const suppressItemClick = useRef(false);
  const startItemDrag = (
    event: React.PointerEvent<HTMLDivElement>,
    item: MediaItem,
  ) => {
    suppressItemClick.current = false;
    if (
      viewing ||
      event.button !== 0 ||
      !event.isPrimary ||
      (event.target instanceof Element &&
        event.target.closest("button, [data-scale-handle]"))
    )
      return;
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect?.width || !rect.height) return;
    itemDragRef.current = {
      gesture: new PointerDrag(event),
      item,
      width: rect.width,
      height: rect.height,
      snapshot: items,
    };
  };
  const moveItemDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = itemDragRef.current;
    const delta = drag?.gesture.move(event);
    if (!drag || !delta) return;
    if (delta.started) {
      setUndoStack((previous) => [...previous.slice(-29), drag.snapshot]);
      setDragging(drag.item.id);
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    suppressItemClick.current = true;
    setItems((previous) =>
      previous.map((item) =>
        item.id === drag.item.id
          ? {
              ...item,
              x: Math.max(
                5,
                Math.min(95, drag.item.x + (delta.x / drag.width) * 100),
              ),
              y: Math.max(
                5,
                Math.min(95, drag.item.y + (delta.y / drag.height) * 100),
              ),
            }
          : item,
      ),
    );
  };
  const finishItemDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = itemDragRef.current;
    if (!drag) return;
    const result = drag.gesture.end(event.pointerId);
    if (!result) return;
    suppressItemClick.current = result.moved || event.type === "pointercancel";
    if (result.moved && event.type === "pointerup") scene?.onMoveEnd?.(drag.item);
    itemDragRef.current = null;
    setDragging(null);
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
  };

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (scaling && canvasRef.current) {
        const item = items.find((i) => i.id === scaling);
        if (item) {
          const rect = canvasRef.current.getBoundingClientRect();
          const centerX = rect.left + (item.x / 100) * rect.width;
          const centerY = rect.top + (item.y / 100) * rect.height;
          const currentDistance = Math.sqrt(
            Math.pow(e.clientX - centerX, 2) + Math.pow(e.clientY - centerY, 2),
          );
          const scaleFactor = currentDistance / scaleStart.distance;
          const newScale = Math.max(
            0.3,
            Math.min(3, scaleStart.itemScale * scaleFactor),
          );

          setItems(
            items.map((i) =>
              i.id === scaling ? { ...i, scale: newScale } : i,
            ),
          );
        }
      }
    },
    [scaling, scaleStart, items],
  );

  const handleMouseUp = useCallback(() => {
    setScaling(null);
  }, []);

  const attachCanvas = useCallback((node: HTMLDivElement | null) => {
    canvasRef.current = node;
    if (!node) return;
    const observer = new ResizeObserver(() =>
      setCanvasScale(node.offsetWidth / 900),
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      canvasRef.current = null;
    };
  }, []);

  const undoEdit = useCallback(() => {
    const previous = undoStack.at(-1);
    if (!previous) return;
    setItems(previous);
    setUndoStack(stack => stack.slice(0, -1));
  }, [undoStack]);

  useEffect(() => {
    const handlePasteEvent = (event: ClipboardEvent) => {
      if (
        viewing ||
        showInput ||
        showStyle ||
        showNoteModal ||
        shareUrl ||
        showModal
      )
        return;
      if (
        event.target instanceof Element &&
        event.target.closest('input, textarea, [contenteditable], dialog, [popover]')
      )
        return;
      const parsed = parseUrl(event.clipboardData?.getData("text/plain") || "");
      if (!parsed) return;
      event.preventDefault();
      pasteLink(parsed);
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.target instanceof Element && event.target.closest("dialog")) return;
      if (
        (event.metaKey || event.ctrlKey) &&
        !event.shiftKey &&
        event.key.toLowerCase() === "z" &&
        !viewing &&
        !showInput &&
        !showStyle &&
        !showNoteModal &&
        !shareUrl &&
        !showModal &&
        !(
          event.target instanceof Element &&
          event.target.closest('input, textarea, [contenteditable="true"]')
        )
      ) {
        if (undoStack.length) {
          event.preventDefault();
          undoEdit();
        }
        return;
      }
      if (event.key !== "Escape" || isSaving) return;
      setShowModal(null);
      if (previewing) return;
      setShowStyle(false);
      setShowInput(false);
      setSharing(false);
      if (shareUrl) sessionStorage.removeItem(intentKey);
      setSentTo("");
      setShareResult(null);
    };
    window.addEventListener("paste", handlePasteEvent);
    window.addEventListener("keydown", handleEscape);
    return () => {
      window.removeEventListener("paste", handlePasteEvent);
      window.removeEventListener("keydown", handleEscape);
    };
  }, [
    viewing,
    previewing,
    showInput,
    showStyle,
    showModal,
    showNoteModal,
    shareUrl,
    isSaving,
    items,
    undoStack,
    undoEdit,
  ]);

  useDialogViewport(
    Boolean(
      showModal ||
      showInput ||
      showStyle ||
      showNoteModal ||
      shareUrl,
    ),
  );

  // Focus trap for modals
  useEffect(() => {
    const isModalOpen =
      showModal ||
      showInput ||
      showStyle ||
      showNoteModal ||
      shareUrl;
    if (!isModalOpen) return;

    const handleTab = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;

      const modal = document.querySelector<HTMLElement>('[role="dialog"]');
      if (!modal) return;

      const focusable = Array.from(
        modal.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.getClientRects().length > 0);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (
        e.shiftKey &&
        (document.activeElement === first || document.activeElement === modal)
      ) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first?.focus();
      }
    };

    const previouslyFocused = document.activeElement as HTMLElement | null;
    // Focus first focusable element in modal
    const focusTimer = setTimeout(() => {
      const modal = document.querySelector<HTMLElement>('[role="dialog"]');
      if (modal?.contains(document.activeElement)) return;
      const firstFocusable = modal?.querySelector<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      // On touch devices, let the user choose a field without opening the
      // keyboard and shifting focus as soon as the save sheet appears.
      const target = window.matchMedia("(pointer: coarse)").matches
        ? modal
        : firstFocusable;
      target?.focus({ preventScroll: true });
    }, 100);

    window.addEventListener("keydown", handleTab);
    return () => {
      clearTimeout(focusTimer);
      window.removeEventListener("keydown", handleTab);
      if (previouslyFocused?.isConnected)
        previouslyFocused.focus({ preventScroll: true });
    };
  }, [
    showModal,
    showInput,
    showStyle,
    sharing,
    showNoteModal,
    shareUrl,
    isLoading,
  ]);

  const deleteItem = (id: string) => {
    checkpoint();
    setItems(items.filter((i) => i.id !== id));
  };

  const createLinkClickHandler = (url: string) => (e: React.MouseEvent) => {
    e.stopPropagation();
    {
      try {
        const target = new URL(url);
        if (target.protocol === "https:" || target.protocol === "http:")
          window.open(target.href, "_blank", "noopener,noreferrer");
      } catch {
        showToast("This link is not a valid web address.");
      }
    }
  };

  const renderEmbed = (item: MediaItem, isModal: boolean = false) => {
    switch (item.type) {
      case "ornament": {
        const icons = new Map([["moon","🌙"],["snowflake","❄️"],["bird","🕊️"],["gingerbread-house","🏠"],["night-star","⭐"],["gingerbread","🍪"],["celestial-heart","💖"]]);
        return <span className="text-6xl" role="img" aria-label={item.mediaId}>{icons.get(item.mediaId) ?? "🔴"}</span>;
      }
      case "instagram":
        return <InstagramEmbed mediaId={item.mediaId} isModal={isModal} />;
      case "youtube":
        return <YouTubeEmbed mediaId={item.mediaId} isModal={isModal} />;
      case "spotify":
        return <SpotifyEmbed mediaId={item.mediaId} isModal={isModal} />;
      case "twitter":
        return <TwitterEmbed mediaId={item.mediaId} isModal={isModal} />;
      case "substack":
        return (
          <SubstackEmbed
            player={appstar.client}
            url={item.mediaId}
            isModal={isModal}
            onLinkClick={
              isModal ? undefined : createLinkClickHandler(item.mediaId)
            }
          />
        );
      case "letterboxd":
        return (
          <LetterboxdEmbed
            player={appstar.client}
            url={item.mediaId}
            isModal={isModal}
            onLinkClick={
              isModal ? undefined : createLinkClickHandler(item.mediaId)
            }
          />
        );
      case "link":
        return (
          <LinkEmbed
            player={appstar.client}
            url={item.mediaId}
            isModal={isModal}
            onLinkClick={
              isModal ? undefined : createLinkClickHandler(item.mediaId)
            }
          />
        );
      default:
        return null;
    }
  };

  function openEditor(event: React.MouseEvent<HTMLAnchorElement>) {
    if (previewing) {
      event.preventDefault();
      togglePreview();
      return;
    }
    if (appstar.client?.player) rememberEditor(appstar.viewerId, null);
    if (!appstar.savedStateId || !appstar.client?.player) return;
    event.preventDefault();
    void appstar.client.player.openRoot().then(() => {
      if (location.search || location.hash) location.replace("/");
    }).catch(() => showToast("Could not return to the editor. Please try again.", "error"));
  }
  function refreshSharing(next: AppSaveSnapshot) {
    if (writer.current?.snapshot.version === next.version) writer.current.snapshot = next;
    setSaveSnapshot(next);
  }
  // Authentication can reopen the editor. Only resume a choice for this save.
  useEffect(() => {
    if (!activeSave || !appstar.viewerId || !appstar.client) return;
    const intent = readShareIntent();
    if (intent?.id !== activeSave.id) return;
    let cancelled = false;
    void (async () => {
      const snapshot = await activeSave.read();
      if (snapshot.role !== "owner" || String(snapshot.ownerId) !== String(appstar.viewerId)) {
        throw new Error("Could not confirm ownership of this bouquet.");
      }
      const url = await activeSave.shareLink();
      if (cancelled) return;
      sessionStorage.removeItem(intentKey);
      setShareResult({ url, published: false });
      setSharing(false);
      setSignInError("");
    })().catch(() => {
      if (!cancelled) setSignInError("Could not resume this bouquet. Reload to try again.");
    });
    return () => { cancelled = true; };
  }, [activeSave, appstar.viewerId, appstar.client]);

  function closeShareDialog() {
    if (activeSave && readShareIntent()?.id === activeSave.id) sessionStorage.removeItem(intentKey);
    setSentTo("");
    setShareResult(null);
  }

  async function signInToKeepBouquet(email?: string) {
    setSignInError("");
    if (!appstar.client) {
      appstar.retry();
      return;
    }
    try {
      if (!activeSave) return;
      sessionStorage.setItem(intentKey, JSON.stringify({ id: activeSave.id, action: "keep" }));
      await signInForBouquet(appstar.client, isViewingShared ? savedFromName || "" : attribution, email);
    } catch {
      if (activeSave && readShareIntent()?.id === activeSave.id) sessionStorage.removeItem(intentKey);
      setSignInError("Sign-in didn’t finish. You can try again or copy the link.");
    }
  }

  if (loadError)
    return (
      <main className="min-h-screen flex items-center justify-center bg-white p-6 text-black">
        <div className="max-w-sm text-center space-y-5" role="alert">
          <h1 className="text-2xl font-medium">
            Your bouquet couldn’t be opened
          </h1>
          <p>{loadError}</p>
          <button
            className="rounded-lg bg-[var(--action-color,#DB234F)] px-6 py-3 text-white"
            onClick={() => location.reload()}
          >
            Try again
          </button>
          <a className="block underline" href="/" onClick={openEditor}>
            {theme.create}
          </a>
        </div>
      </main>
    );

  // Loading state
  if (isLoading) {
    return <LoadingFallback />;
  }

  return (
    <div
      className={`bouquet-editor ${scene?.className ?? ""} h-dvh min-h-0 relative overflow-hidden ${viewing ? "bouquet-shared" : ""}`}
      style={{ backgroundColor: scene?.previewBackground ?? bgColor }}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onDragOver={handleEditorDragOver}
      onDragLeave={handleEditorDragLeave}
      onDrop={handleEditorDrop}
    >
      {/* Full page background for 5.png */}
      {flowerImage === "5" && (
        <div className="absolute inset-0 z-0 bg-black">
          <img
            src="/5.png"
            alt="Flower background"
            className="absolute inset-0 w-full h-full object-contain select-none"
            draggable={false}
            fetchPriority="high"
          />
        </div>
      )}
      {/* Canvas area - centered, always maintains 3:4 aspect ratio */}
      <div
        onClick={event => { if (event.target === event.currentTarget) scene?.deselect(); }}
        className="bouquet-stage absolute inset-0 flex items-center justify-center overflow-hidden p-4"
      >
        <div
          ref={attachCanvas}
          className={`bouquet-canvas relative shrink-0 rounded-3xl transition-[outline-color] ${
            isDraggingOverCanvas
              ? "outline-2 outline-dashed outline-[#DB234F]/55 outline-offset-4"
              : ""
          }`}
        >
          {scene?.backdrop}
          {/* Flowers background */}
          {!scene && flowerImage !== "5" && (
            <div className="absolute inset-0">
              <img
                src={flowerUrl(flowerImage)}
                alt="Flower bouquet"
                className="absolute inset-0 w-full h-full object-contain select-none"
                draggable={false}
                fetchPriority="high"
              />
              {/* Clickable area on flower to paste link or open drawer */}
              {!isViewingShared && (
                <button
                  onClick={openLinkInput}
                  className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-1/3 h-1/3 cursor-pointer z-10"
                  aria-label="Add link"
                />
              )}
            </div>
          )}

          {/* Empty state prompt */}
          {!scene && !isViewingShared && items.length === 0 && (
            <div className="bouquet-welcome absolute inset-0 flex items-center justify-center pointer-events-none z-10">
              <div className="pointer-events-auto bg-white/75 backdrop-blur-md rounded-3xl px-4 py-6 sm:px-6 text-center max-w-[23rem] shadow-[0_12px_40px_rgba(0,0,0,0.08)]">
                <p className="text-black/90 text-[1.125rem] sm:text-[1.25rem] font-bold tracking-[-0.015em] leading-snug text-balance mb-2">
                  Send someone a bouquet of links.
                </p>
                <p className="text-black/70 text-sm leading-[1.45] text-balance mx-auto max-w-[30ch] mb-5">
                  A song, a movie, that link you keep meaning to send.
                </p>
                <button
                  onClick={openLinkInput}
                  className="min-h-11 rounded-xl bg-[var(--action-color,#DB234F)] hover:bg-[#c51e46] transition-colors px-6 py-3 text-sm font-medium text-white cursor-pointer"
                >
                  Add your first link
                </button>
                <p className="hidden md:block text-black/55 text-xs mt-3.5">
                  Or paste a link anywhere on the canvas.
                </p>
              </div>
            </div>
          )}

          {/* Media items - scaled based on canvas size */}
          {items.map((item) => (
            <div
              key={item.id}
              data-scene-marker={scene ? "" : undefined}
              className={`absolute transition-shadow ${
                !viewing && dragging === item.id
                  ? "cursor-grabbing z-30"
                  : !viewing
                    ? "cursor-grab z-20 hover:z-30"
                    : "z-20"
              }`}
              style={{
                left: `${item.x}%`,
                top: `${item.y}%`,
                transform: `translate(-50%, -50%) rotate(${item.rotation}deg) scale(${item.scale * markerScale})`,
                touchAction: viewing ? "manipulation" : "pinch-zoom",
                userSelect: "none",
                "--inverse-item-scale": 1 / Math.max(0.05, item.scale * markerScale),
                ...scene?.markerStyle?.(item),
              } as React.CSSProperties}
              onPointerDown={(event) => startItemDrag(event, item)}
              onPointerMove={moveItemDrag}
              onPointerUp={finishItemDrag}
              onPointerCancel={finishItemDrag}
              onLostPointerCapture={event => {
                // Touch transfers implicit capture from the child to this wrapper
                // when dragging starts. The child's loss bubbles here too.
                if (event.target === event.currentTarget) finishItemDrag(event);
              }}
              onClickCapture={(event) => {
                if (suppressItemClick.current && event.detail !== 0) {
                  event.preventDefault();
                  event.stopPropagation();
                }
              }}
              onDragStart={(event) => event.preventDefault()}
            >
              <div className="relative group">
                <div
                  role="button"
                  tabIndex={0}
                  aria-label={scene?.label(item) ?? `Open ${item.label || (item.type === "link" ? "website" : item.type)}${isViewingShared ? "" : ". Use arrow keys to move while editing."}`}
                  title={scene ? undefined : item.label}
                  onKeyDown={(event) => {
                    if (event.target !== event.currentTarget) return;
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      activateItem(item);
                    }
                    if (
                      !viewing &&
                      [
                        "ArrowLeft",
                        "ArrowRight",
                        "ArrowUp",
                        "ArrowDown",
                      ].includes(event.key)
                    ) {
                      event.preventDefault();
                      checkpoint();
                      const step = event.shiftKey ? 5 : 1;
                      scene?.onMoveEnd?.(item);
                      setItems((previous) =>
                        previous.map((value) =>
                          value.id === item.id
                            ? {
                                ...value,
                                x: Math.max(
                                  5,
                                  Math.min(
                                    95,
                                    value.x +
                                      (event.key === "ArrowRight"
                                        ? step
                                        : event.key === "ArrowLeft"
                                          ? -step
                                          : 0),
                                  ),
                                ),
                                y: Math.max(
                                  5,
                                  Math.min(
                                    95,
                                    value.y +
                                      (event.key === "ArrowDown"
                                        ? step
                                        : event.key === "ArrowUp"
                                          ? -step
                                          : 0),
                                  ),
                                ),
                              }
                            : value,
                        ),
                      );
                    }
                  }}
                  onClick={() => activateItem(item)}
                  className={scene?.selected === item.id ? "cursor-pointer selected-link-ornament rounded-xl" : "cursor-pointer"}
                >
                  {scene ? scene.marker(item) : renderEmbed(item)}
                </div>
                {scene?.markerControls?.(item)}
                {!viewing && (!scene || scene.selected === item.id) && (
                  <>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteItem(item.id);
                      }}
                      aria-label="Remove item"
                      className="media-remove absolute -top-2 -right-2 w-8 h-8 rounded-full bouquet-control-surface border-2 border-[#EAEAEA] hover:bg-white/90 text-black flex items-center justify-center shadow-lg md:opacity-0 md:group-hover:opacity-100 focus:opacity-100 transition-opacity focus:outline-none focus:ring-2 focus:ring-black/30"
                      title="Remove"
                    >
                      <svg
                        className="w-4 h-4"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M6 18L18 6M6 6l12 12"
                        />
                      </svg>
                    </button>
                    {/* Scale handle - hidden on mobile */}
                    <div
                      data-scale-handle
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        e.preventDefault();
                        if (canvasRef.current) {
                          const rect =
                            canvasRef.current.getBoundingClientRect();
                          const centerX =
                            rect.left + (item.x / 100) * rect.width;
                          const centerY =
                            rect.top + (item.y / 100) * rect.height;
                          const startDistance = Math.sqrt(
                            Math.pow(e.clientX - centerX, 2) +
                              Math.pow(e.clientY - centerY, 2),
                          );
                          setScaleStart({
                            distance: startDistance,
                            itemScale: item.scale,
                          });
                        }
                        checkpoint();
                        setScaling(item.id);
                      }}
                      className="absolute -bottom-2 -right-2 w-8 h-8 rounded-full bouquet-control-surface border-2 border-[#EAEAEA] hover:bg-white/90 text-black flex items-center justify-center shadow-lg hidden md:flex md:opacity-0 md:group-hover:opacity-100 transition-opacity cursor-nwse-resize"
                      title="Scale"
                    >
                      <svg
                        className="w-4 h-4"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4"
                        />
                      </svg>
                    </div>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Header */}
      <a
        href="/"
        aria-label={theme.title + " home"}
        draggable={false}
        onClick={openEditor}
        className="bouquet-logo fixed top-3 left-3 sm:top-4 sm:left-4 md:top-6 md:left-6 z-20 cursor-pointer"
      >
        {scene?.wordmark ?? <img
          src="/logo.png"
          alt="Link Bouquet"
          width={500}
          height={400}
          draggable={false}
          className="h-22 sm:h-28 md:h-36 lg:h-44 xl:h-50 w-auto"
          style={
            flowerImage === "5"
              ? {
                  filter:
                    "brightness(0) saturate(100%) invert(24%) sepia(95%) saturate(4000%) hue-rotate(355deg) brightness(97%) contrast(95%)",
                }
              : undefined
          }
        />}
      </a>

      <div className="bouquet-title">
        {viewing ? <h1 className="bouquet-control-surface" title={previewing ? title : saveSnapshot?.title}>{previewing ? title : saveSnapshot?.title}</h1> : (
          <BouquetTitleInput generated={generatedTitle} custom={customTitle} onChange={setCustomTitle} />
        )}
        {!previewing && !showNoteModal && !shareUrl && appstar.client && (
          <BouquetLibrary key={appstar.viewerId ?? "guest"}
            currentDraft={knownSave ? undefined : draftId} currentSave={activeSave?.id}
            onDeleted={bouquetDeleted}
            player={appstar.client} viewerId={appstar.viewerId}
            freshBouquet={freshBouquet} onNewBouquet={startBouquet} beforeSwitch={flushBeforeSwitch}>
            {!appstar.viewerId && <button type="button" onClick={() => {
              if (activeSave && saveSnapshot?.role === "owner") {
                void signInToKeepBouquet();
                return;
              }
              void appstar.client!.auth.signIn()
                .catch(error => showToast(error instanceof Error ? error.message : "Could not open Appstar sign-in.", "error"));
            }}>{activeSave && saveSnapshot?.role === "owner" ? "Keep in my account" : "Sign in with Appstar"}</button>}
            {appstar.viewerId && !appstar.client.player && <button type="button" onClick={() => {
              void flushBeforeSwitch().then(async ready => {
                if (!ready) return;
                await appstar.client!.auth.disconnect();
                const id = "local-" + crypto.randomUUID();
                rememberLocalDraft(id);
                location.replace("/?bouquet=" + id);
              }).catch(() => showToast("Could not disconnect from Appstar.", "error"));
            }}>Disconnect from Appstar</button>}
            {activeSave && saveSnapshot && isViewingShared && (
              <BouquetSaveControls save={activeSave} snapshot={saveSnapshot}
                onChange={refreshSharing} />
            )}
          </BouquetLibrary>
        )}
      </div>

      {/* Decorative link image */}
      <div className="fixed bottom-0 left-0 z-40 hidden md:block">
        <img
          src="/link.png"
          alt=""
          width={400}
          height={400}
          draggable={false}
          className="w-36 h-36 object-contain"
        />
      </div>

      {/* Decorative turtle */}
      <div className="bouquet-turtle fixed top-4 right-4 md:top-6 md:right-6 z-40">
        {scene && !viewing && undoStack.length > 0 && (
          <button type="button" aria-label="Undo last edit" className="tree-undo" onClick={undoEdit}>
            <Undo2 aria-hidden="true" size={20} />
          </button>
        )}
        <img
          src="/turtle.png"
          alt="Turtle"
          width={150}
          height={150}
          draggable={false}
          className="w-12 h-12 md:w-20 md:h-20"
        />
      </div>

      {scene?.footer}
      {/* Note display bottom right - only on sharing page */}
      {!scene && isViewingShared && (savedNote || savedFromName || savedToName) && (
        <div className="fixed bottom-4 right-4 md:bottom-6 md:right-6 z-40 max-w-xs md:max-w-sm">
          <div className="bouquet-control-surface rounded-xl p-4">
            {(savedFromName || savedToName) && (
              <div className="flex items-center gap-2 mb-3">
                <span className="text-black text-sm font-normal">
                  {savedFromName || "?"}
                </span>
                <span className="text-black/50 text-sm">+</span>
                <span className="text-black text-sm font-normal">
                  {savedToName || "?"}
                </span>
              </div>
            )}
            {savedNote && (
              <p className="text-black text-sm whitespace-pre-wrap">
                {savedNote}
              </p>
            )}
          </div>
        </div>
      )}

      {scene?.panels}
      {!scene && showStyle && (
        <button
          type="button"
          tabIndex={-1}
          aria-label="Dismiss style panel"
          className="fixed inset-0 z-[45] bg-black/20 backdrop-blur-sm md:hidden"
          onClick={() => setShowStyle(false)}
        />
      )}

      {/* Bottom toolbar - only show when editing */}
      {!viewing && !shareUrl && !(scene && (showStyle || showNoteModal)) && (
        <div className={`editor-toolbar fixed bottom-6 left-4 right-4 md:left-auto md:right-6 flex justify-between md:justify-start gap-3 md:flex-col md:w-36 ${showStyle && !scene ? "z-50" : "z-40"}`}>
          {scene ? scene.tools : <>
          <div className="mobile-tools flex items-center gap-2 md:hidden">
            <button onClick={() => setShowStyle(!showStyle)} aria-expanded={showStyle} aria-controls="bouquet-style" className="mobile-tool">
              <Flower2 aria-hidden="true" className="h-4 w-4" /> Style
            </button>
            <span className="ml-auto text-xs text-black/55 whitespace-nowrap">{items.length} {items.length === 1 ? "link" : "links"}</span>
          </div>
          <div
            id="bouquet-style"
            role={showStyle ? "dialog" : undefined}
            aria-modal={showStyle || undefined}
            aria-label="Bouquet style"
            tabIndex={-1}
            className={`style-panel flex-col gap-3 items-center justify-end md:justify-start ${showStyle ? "is-open flex" : "hidden md:flex"}`}
          >
            {showStyle && (
              <div className="flex w-full items-center justify-end text-black">
                <button onClick={() => setShowStyle(false)} aria-label="Close bouquet style" className="flex h-11 w-11 items-center justify-center rounded-full bg-black/5">
                  <X aria-hidden="true" className="h-5 w-5" />
                </button>
              </div>
            )}
            {/* Flower grid selector */}
            <div className="flower-options grid grid-cols-3 gap-2 md:gap-3">
              {FLOWER_OPTIONS.map((option) => (
                <button
                  key={option}
                  aria-pressed={flowerImage === option}
                  onClick={() => setFlowerImage(option)}
                  className={`flower-option w-12 h-12 md:w-10 md:h-10 rounded-lg overflow-hidden cursor-pointer transition-all ${flowerImage === option ? "ring-2 ring-[#DB234F] bg-white scale-105" : "bouquet-control-surface hover:scale-110"}`}
                >
                  <img
                    src={`/${option}.png`}
                    alt={`Flower ${option}`}
                    width={80}
                    height={80}
                    draggable={false}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>

            {/* Background color picker squares */}
            <div className="flex justify-center gap-2 md:gap-3">
              {/* Pink square */}
              <button
                onClick={() => setBgColor("#F77196")}
                className="w-11 h-11 md:w-10 md:h-10 rounded-lg bouquet-control-surface hover:scale-110 transition-transform cursor-pointer flex items-center justify-center"
                aria-label="Pink background"
                aria-pressed={bgColor === "#F77196"}
                title="Pink background"
              >
                <div className="w-5 h-5 md:w-6 md:h-6 rounded bg-[#F77196]" />
              </button>
              {/* Red square */}
              <button
                onClick={() => setBgColor("#C2021B")}
                className="w-11 h-11 md:w-10 md:h-10 rounded-lg bouquet-control-surface hover:scale-110 transition-transform cursor-pointer flex items-center justify-center"
                aria-label="Red background"
                aria-pressed={bgColor === "#C2021B"}
                title="Red background"
              >
                <div className="w-5 h-5 md:w-6 md:h-6 rounded bg-[#C2021B]" />
              </button>
              {/* Custom color picker square */}
              <div className="relative w-11 h-11 md:w-10 md:h-10 rounded-lg bouquet-control-surface hover:scale-110 transition-transform cursor-pointer flex items-center justify-center">
                <input
                  type="color"
                  value={bgColor}
                  onChange={(e) => setBgColor(e.target.value)}
                  className="absolute inset-0 w-full h-full rounded-lg cursor-pointer opacity-0"
                  aria-label="Custom background color"
                  title="Custom color"
                />
                <div
                  className="w-5 h-5 md:w-6 md:h-6 rounded pointer-events-none"
                  style={{
                    background: `conic-gradient(from 0deg, red, yellow, lime, aqua, blue, magenta, red)`,
                  }}
                />
              </div>
            </div>
          </div>

          </>}
          {scene && <button type="button" onClick={togglePreview} disabled={!items.length}
            aria-label="Preview tree" title="Preview as recipient"
            className="preview-tree-button canvas-control inline-flex min-h-11 items-center justify-center gap-2 rounded-lg text-sm font-medium disabled:opacity-50 md:bg-white/60">
            <Eye aria-hidden="true" size={16} /><span>Preview<span className="tree-action-suffix"> tree</span></span>
          </button>}
          <div className="editor-actions flex gap-2 md:flex-col md:gap-3 w-full md:flex-none justify-end md:justify-start">
            {!scene && <button
              onClick={openLinkInput}
              aria-label="Add a link to your bouquet"
              className="h-12 w-full rounded-lg bouquet-control-surface transition-all flex items-center justify-center text-black cursor-pointer focus:outline-none focus:ring-2 focus:ring-black/30"
            >
              <Plus aria-hidden="true" className="h-4 w-4 mr-2" /><span className="font-medium text-sm md:text-base">Add Link</span>
            </button>}

            {/* Share button */}
            <button
              onClick={() => {
                setSaveError(null);
                setShowStyle(false);
                setWantsToPublish(false);
                setSharing(true);
              }}
              disabled={!appstar.client || items.length === 0 || Boolean(checkingReceipt)}
              hidden={Boolean(saveSnapshot && !saveSnapshot.permissions.share)}
              aria-label="Share"
              className="h-12 w-full rounded-lg bg-[var(--action-color,#DB234F)] hover:bg-[var(--action-hover,#B81D42)] transition-all flex items-center justify-center text-white disabled:opacity-50 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#DB234F]/50"
            >
              <span className="font-medium text-sm md:text-base">
                {scene ? <><span className="tree-action-suffix">Get share link</span><span className="mobile-share-label">Share</span></> : "Share"}
              </span>
            </button>
          </div>
        </div>
      )}

      {!isViewingShared && (
        <p role="status" className={!appstar.client && !freshBouquet && !viewing && draftStatus
          ? "sync-alert fixed left-1/2 z-30 -translate-x-1/2 rounded-xl bg-white px-3 py-2 text-center text-sm pointer-events-none"
          : "sr-only"}>
          {draftStatus}
        </p>
      )}
      {syncError && !viewing && !showInput && !showStyle && !showNoteModal && !shareUrl && !showModal && (
        <div role="alert" className="sync-alert fixed bottom-3 left-1/2 z-40 flex max-w-sm -translate-x-1/2 items-center gap-2 rounded-xl bg-white px-3 text-sm">
          <span className="min-w-0 flex-1 wrap-anywhere py-2">{syncError.message}</span>
          {syncError instanceof BouquetEditConflict
            ? <button type="button" className="min-h-11 font-medium underline" onClick={keepBothBouquets}>Save a copy</button>
            : <button type="button" className="min-h-11 font-medium underline" onClick={() => setSyncAttempt(n => n + 1)}>Retry sync</button>}
        </div>
      )}
      {/* Share dialog */}
      {showNoteModal && (
        <div
          role="dialog"
          tabIndex={-1}
          aria-modal="true"
          aria-labelledby="save-modal-title"
          className="dialog-viewport fixed inset-0 bg-black/10 backdrop-blur-md z-50 flex items-center justify-center p-4"
          onClick={() => {
            if (!isSaving) setSharing(false);
          }}
        >
          <div
            className="dialog-panel flex flex-col bg-white/95 backdrop-blur-xl rounded-2xl shadow-xl max-w-md w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="min-h-0 overflow-y-auto overscroll-contain p-5 sm:p-6">
              <BouquetShareHeader editor={{ value: customTitle, onChange: setCustomTitle }}
                artwork={shareArtwork} title={generatedTitle} sender={appstar.viewerId ? appstar.client?.auth.current : undefined} />
              <div className="mb-3 grid auto-cols-fr grid-flow-col gap-3">
                {!appstar.viewerId && (
                  <label className="grid gap-1 text-sm text-black/65">
                    From
                    <input maxLength={200} value={fromName} onChange={(event) => {
                      setFromName(event.target.value);
                      pendingGuestSender.current = event.target.value;
                    }} className="bouquet-field" />
                  </label>
                )}
                <label className="grid gap-1 text-sm text-black/65">
                  To
                  <input maxLength={200} value={toName} onChange={(e) => setToName(e.target.value)}
                    className="bouquet-field" />
                </label>
              </div>
              <label className="grid gap-1 text-sm text-black/65">{scene ? "Holiday note" : "Bouquet note"}
              <textarea aria-label="Personal note" placeholder={scene ? "Write a holiday note…" : undefined} maxLength={10000} value={note}
                onChange={(e) => setNote(e.target.value)} rows={2}
                className="bouquet-field block min-h-20 w-full resize-y leading-snug" />
              </label>
              {scene && <button type="button" disabled={isSaving} onClick={togglePreview}
                className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-medium text-primary hover:bg-black/5">
                <Eye aria-hidden="true" size={16} /> Preview tree
              </button>}
              {appstar.viewerId && activeSave && saveSnapshot?.sharing.showOnProfile && hasPendingChat(activeSave.id) && (
                <button disabled={isSaving} className="my-2 underline" onClick={() => void handleShare(true)}>Retry publishing</button>
              )}
              {appstar.viewerId && !saveSnapshot?.sharing.showOnProfile && (
                <label className="mt-3 flex min-h-11 cursor-pointer items-center gap-2 text-sm text-black">
                  <input type="checkbox" className="size-4 accent-[var(--action-color,#DB234F)]" checked={wantsToPublish}
                    onChange={(event) => setWantsToPublish(event.target.checked)} />
                  <span>Publish to Gallery
                    <small className="block">Posts a card in app chat and makes this save’s chat history public.</small>
                  </span>
                </label>
              )}
              {saveError && (
                <p role="alert" className="mb-4 text-sm text-red-800">
                  {saveError}
                </p>
              )}
            </div>
            <div className="flex shrink-0 gap-3 px-5 pb-5 sm:px-6 sm:pb-6">
              <button type="button" disabled={isSaving} className="bouquet-control-surface rounded-lg px-4 py-3 font-medium"
                onClick={() => setSharing(false)}>Cancel</button>
              <button type="button" disabled={isSaving} className="flex-1 rounded-lg bg-[var(--action-color,#DB234F)] px-4 py-3 font-medium text-white disabled:opacity-50"
                onClick={() => void handleShare(publishSelected)}>
                {publishSelected ? (isSaving ? "Publishing…" : "Publish") : (isSaving ? "Preparing link…" : "Get share link")}
              </button>
            </div>
          </div>
        </div>
      )}

      {shareUrl && (
        <div
          role="dialog"
          tabIndex={-1}
          aria-modal="true"
          aria-labelledby="share-modal-title"
          className="dialog-viewport fixed inset-0 z-[60] flex items-center justify-center bg-black/10 p-4 backdrop-blur-md"
          onClick={() => closeShareDialog()}
        >
          <div
            className="dialog-panel overflow-y-auto w-full max-w-md rounded-2xl bg-white/90 p-6 shadow-xl backdrop-blur-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 id="share-modal-title" className="text-2xl font-medium leading-tight text-black">
                {sentTo ? "Sent!" : `Your ${theme.itemName} is ${shareResult.published ? "live" : "ready"}`}
              </h2>
              <button type="button" onClick={() => closeShareDialog()} aria-label="Close share dialog"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-black/5 text-black/60 hover:bg-black/10">
                <X aria-hidden="true" className="h-5 w-5" />
              </button>
            </div>
            {sentTo ? (
              <div className="grid gap-5">
                <div className="flex items-center gap-4">
                  <img src={flowerUrl(flowerImage)} alt="" className="size-16 shrink-0 rounded-lg bg-white object-contain" />
                  <div className="min-w-0">
                    <p className="break-words font-medium">{title}</p>
                    <p className="mt-1 break-words text-sm text-black/65">On its way to {sentTo}.</p>
                  </div>
                </div>
                <button type="button" autoFocus onClick={closeShareDialog}
                  className="justify-self-end rounded-lg bg-[var(--action-color,#DB234F)] px-5 py-3 font-medium text-white">Done</button>
              </div>
            ) : (
              <>
                <input type="text" value={shareUrl} readOnly aria-label={theme.itemName + " share link"}
                  onFocus={event => event.currentTarget.select()}
                  className="bouquet-field w-full truncate text-black/65" />
                <div className="mt-3 flex gap-2">
                  <button type="button" onClick={copyShareUrl} aria-live="polite"
                    className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-[var(--action-color,#DB234F)] px-3 font-medium text-white hover:bg-[var(--action-hover,#B81D42)]">
                    {isShareUrlCopied ? <><Check size={17} /> Copied</> : <><Copy size={17} /> Copy link</>}
                  </button>
                  {navigator.canShare?.({ url: shareUrl }) && (
                    <button type="button" className="flex min-h-12 items-center justify-center gap-2 rounded-lg bg-black/5 px-4 font-medium hover:bg-black/10"
                      onClick={async () => {
                        try {
                          await navigator.share({ title, url: shareUrl });
                        } catch (error) {
                          if (!(error instanceof DOMException && error.name === "AbortError")) {
                            showToast("Sharing unavailable. Copy the link instead.", "error");
                          }
                        }
                      }}>
                      <Share2 size={17} /> Share
                    </button>
                  )}
                </div>
                {activeSave && saveSnapshot?.permissions.share && saveSnapshot.role === "owner" && appstar.client && <div className="mt-4 border-t border-black/10 pt-3">
                  {appstar.viewerId ? <>
                    <BouquetShareHeader artwork={shareArtwork} title={title} sender={appstar.client.auth.current} />
                    <BouquetDelivery key={activeSave.id} appstar={appstar.client} save={activeSave} recipientName={toName.trim()} note={note} onSent={setSentTo} />
                  </> : <details>
                    <summary className="cursor-pointer py-2 text-sm font-medium">Save to my account</summary>
                    <form className="mt-2 grid gap-3" onSubmit={event => {
                      event.preventDefault();
                      void signInToKeepBouquet(String(new FormData(event.currentTarget).get("email")).trim());
                    }}>
                      <input aria-label="Your email" type="email" name="email" required autoComplete="email" maxLength={254} className="bouquet-field" placeholder="you@example.com" />
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm text-black/60">Sign in with Appstar</span>
                        <button type="submit" className="flex items-center gap-2 rounded-lg bg-[var(--action-color,#DB234F)] px-4 py-3 font-medium text-white hover:bg-[var(--action-hover,#B81D42)]">
                          <img src="/turtle.png" alt="" className="size-5 object-contain brightness-0 invert" />Continue
                        </button>
                      </div>
                    </form>
                  </details>}
                  {signInError && <p className="mt-3 text-sm" role="status">{signInError}</p>}
                </div>}
              </>
            )}
          </div>
        </div>
      )}

      {/* URL Input Drawer (slides up from bottom) */}
      {showInput && (
        <AddLinkDrawer
          replacementUrl={replacement?.url}
          decoration={scene?.inputDecoration}
          player={appstar.client} viewerId={appstar.viewerId}
          isLink={(value) => parseUrl(value) !== null}
          onSubmitUrl={handleUrlSubmit}
          onClose={() => setShowInput(false)}
        />
      )}

      {/* Toast notification */}
      {toast && (
        <div
          role="alert"
          aria-live="polite"
          className={`max-w-[calc(100vw-2rem)] w-max text-center break-words fixed top-20 left-1/2 -translate-x-1/2 z-50 px-6 py-3 rounded-xl shadow-lg backdrop-blur-md animate-fade-in ${
            toast.type === "error"
              ? "bg-red-500/90 text-white"
              : "bg-green-500/90 text-white"
          }`}
        >
          {toast.message}
        </div>
      )}

      {/* Full Screen Modal for viewing embeds */}
      {showModal && (
        <div
          role="dialog"
          tabIndex={-1}
          aria-modal="true"
          aria-label="Media viewer"
          className="dialog-viewport fixed inset-0 bg-black/10 backdrop-blur-md z-50 flex items-center justify-center p-4"
          onClick={() => setShowModal(null)}
        >
          <div
            className="relative w-fit max-w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setShowModal(null)}
              aria-label="Close media viewer"
              className="absolute -top-12 right-0 w-10 h-10 rounded-full bg-white hover:bg-gray-100 text-black flex items-center justify-center text-2xl focus:outline-none focus:ring-2 focus:ring-white/50"
            >
              ×
            </button>
            <div
              className="max-w-[calc(100vw-2rem)] overflow-auto rounded-2xl bg-black"
              style={{ maxHeight: "calc(var(--dialog-height, 100dvh) - 7rem)" }}
            >
              {scene?.details(showModal)}
              {renderEmbed(showModal, true)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
