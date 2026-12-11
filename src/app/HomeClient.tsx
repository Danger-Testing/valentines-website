import type { AppSaveHandle, AppSaveSnapshot } from "@dangertesting/sdk";
import { openBouquet, readArrangement } from "@/lib/app-save-bouquet";
import { BouquetAutosave, BouquetEditConflict } from "@/lib/bouquet-autosave";
import { getBouquetTitle } from "@/lib/bouquet-title";
import type { BouquetEntry } from "@/components/DeleteBouquetDialog";
import { BouquetLibrary } from "@/components/BouquetLibrary";
import { BouquetSaveControls } from "@/components/BouquetSaveControls";
import { useState, useRef, useCallback, useEffect, useMemo } from "react";
import { Check, Copy, X, Flower2, Plus } from "lucide-react";
import type { MediaItem, MediaType } from "@/lib/bouquet";
import {
  DEFAULT_FLOWER_IMAGE,
  readDraft,
  guestSenderName,
  rememberGuestSender,
  localDraftId,
  bouquetSaveId,
  rememberBouquetSave,
  forgetBouquetSave,
  lastLocalDraftId,
  rememberLocalDraft,
  draftStorageKey,
  matchesArrangement,
  isEmptyDraft,
  writeDraft,
  type BouquetDraft,
} from "@/lib/drafts";
import { useDangerPlayer, signInForBouquet } from "@/lib/use-danger-player";
import { useBouquetPublication } from "@/lib/use-bouquet-publication";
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

function BouquetTitleInput({ generated, custom, onChange }: {
  generated: string; custom: string; onChange: (value: string) => void;
}) {
  const [cleared, setCleared] = useState(false);
  return <input aria-label="Bouquet title" maxLength={200} className="bouquet-field"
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
    <div className="min-h-screen bg-white flex flex-col items-center justify-center gap-4">
      <div className="w-12 h-12 border-4 border-gray-200 border-t-black rounded-full animate-spin"></div>
      <p className="text-black font-medium">Loading...</p>
    </div>
  );
}

// A player reload recreates its iframe at the app root. Keep the current edit
// route in this tab, scoped to the connected viewer.
function rememberEditor(viewerId: number | null, saveId?: string | null) {
  const key = `linkbouquet:editor:${viewerId ?? "guest"}`;
  try {
    if (saveId === undefined) return sessionStorage.getItem(key);
    if (saveId) sessionStorage.setItem(key, saveId);
    else sessionStorage.removeItem(key);
  } catch { /* Explicit editor URLs still work without session storage. */ }
  return null;
}

export default function HomeClient() {
  const danger = useDangerPlayer();
  if (danger.phase === "opening") return <LoadingFallback />;
  if (danger.phase === "failed") return <div role="alert" className="p-6">The Danger player couldn’t connect. <button onClick={danger.retry}>Try again</button></div>;
  return <ConnectedHome danger={danger} />;
}

function ConnectedHome({ danger }: { danger: ReturnType<typeof useDangerPlayer> }) {
  const [params] = useState(() => new URLSearchParams(location.search));
  const [lastDraftId] = useState(lastLocalDraftId);
  const [lastEdit] = useState(() => ({ viewerId: danger.viewerId, id: rememberEditor(danger.viewerId) }));
  const draftId = localDraftId(params.get("bouquet") ?? params.get("draft"));
  let slug = params.get("save") || params.get("b") || (draftId ? null : danger.savedStateId) || params.get("s");
  let editRequested = params.get("edit") === "1";
  if (!slug && !draftId && lastEdit?.viewerId === danger.viewerId && lastEdit.id) {
    slug = lastEdit.id;
    editRequested = true;
  }
  const [linkedSave] = useState(() => bouquetSaveId(draftId || lastDraftId, danger.viewerId));
  if (!slug && linkedSave) {
    slug = linkedSave;
    editRequested = true;
  }
  return <Home editRequested={editRequested} key={JSON.stringify([params.toString(), slug])} slug={slug} draftId={draftId || lastDraftId} danger={danger} />;
}

const FLOWER_OPTIONS = [
  "flowers",
  "flowers2",
  "5",
  "1",
  "2",
  "3",
  "4",
  "6",
  "7",
] as const;
type FlowerOption = (typeof FLOWER_OPTIONS)[number];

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

function Home({ slug, draftId, danger, editRequested }: { editRequested: boolean; slug: string | null; draftId: string; danger: ReturnType<typeof useDangerPlayer> }) {
  const publication = useBouquetPublication(danger.player, danger.viewerId);

  const initialDraftKey = draftStorageKey(slug || draftId);
  const [initialDraft] = useState(() => (!slug || editRequested) ? readDraft(initialDraftKey) : null);
  const [items, setItems] = useState<MediaItem[]>(initialDraft?.items || []);
  const [showInput, setShowInput] = useState(false);
  const openLinkInput = () => {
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
  const [legacyProof, setLegacyProof] = useState<string>();
  useEffect(() => {
    if (!slug) return;
    try {
      const saved = localStorage.getItem("linkbouquet:owner:" + slug);
      if (saved) setLegacyProof(JSON.parse(saved).secret);
    } catch { /* Link recipients can always view the saved bouquet. */ }
  }, [slug]);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [showLinkOnly, setShowLinkOnly] = useState(false);
  const [signInError, setSignInError] = useState("");
  const [isShareUrlCopied, setIsShareUrlCopied] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(Boolean(slug));
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isViewingShared, setIsViewingShared] = useState(
    Boolean(slug) && !editRequested,
  );
  const [flowerImage, setFlowerImage] =
    useState<FlowerOption>(initialDraft?.flowerImage as FlowerOption || DEFAULT_FLOWER_IMAGE);
  const [bgColor, setBgColor] = useState(initialDraft?.bgColor || "#ffffff");
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [note, setNote] = useState(
    initialDraft?.note ?? "Happy Valentine's Day!\nI love you like the internet!",
  );
  const [guestDefault] = useState(() => !slug && !danger.viewerId ? guestSenderName() : "");
  const [fromName, setFromName] = useState(initialDraft?.fromName ?? guestDefault);
  const [toName, setToName] = useState(initialDraft?.toName || "");
  const [customTitle, setCustomTitle] = useState(initialDraft?.customTitle || "");
  const [savedNote, setSavedNote] = useState<string | null>(null);
  const [savedFromName, setSavedFromName] = useState<string | null>(null);
  const [savedToName, setSavedToName] = useState<string | null>(null);
  const [isGallery, setIsGallery] = useState(initialDraft?.isGallery ?? false);
  const [canvasScale, setCanvasScale] = useState(1);
  const [toast, setToast] = useState<{
    message: string;
    type: "error" | "success";
  } | null>(null);

  const canvasRef = useRef<HTMLDivElement>(null);
  const [draftStatus, setDraftStatus] = useState("");
  const [undoStack, setUndoStack] = useState<MediaItem[][]>([]);
  const knownSave = Boolean(activeSave || slug);
  const attribution = danger.viewerId && (!knownSave || !fromName.trim()) ? danger.viewerName : fromName;
  const draft = useMemo<BouquetDraft>(() => ({
    version: 1, items, flowerImage, bgColor, note, customTitle, fromName, toName, isGallery,
  }), [items, flowerImage, bgColor, note, customTitle, fromName, toName, isGallery]);
  const freshBouquet = !knownSave && isEmptyDraft(draft, guestDefault);
  const normalizedDraft = useMemo(() => ({ ...draft, customTitle: customTitle.trim(), fromName: attribution.trim() }),
    [draft, customTitle, attribution]);
  const generatedTitle = freshBouquet && !attribution.trim()
    ? "New Link Bouquet" : getBouquetTitle(attribution, toName);
  const title = customTitle.trim() || generatedTitle;
  const draftKey = activeSave ? draftStorageKey(activeSave.id) : initialDraftKey;
  const checkpoint = () =>
    setUndoStack((previous) => [...previous.slice(-29), items]);

  useEffect(() => {
    if (!slug && !activeSave) rememberLocalDraft(draftId);
    if (isViewingShared || isLoading || loadError) return;
    rememberEditor(danger.viewerId, activeSave?.id ?? null);
  }, [slug, activeSave, draftId, isViewingShared, isLoading, loadError, danger.viewerId]);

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
    forgetBouquetSave(entry.id);
    publication.forgetDeleted(entry.id);
    if (rememberEditor(danger.viewerId) === entry.id) rememberEditor(danger.viewerId, null);
    if (entry.id === activeSave?.id) void openNewBouquet(true);
  }

  async function openNewBouquet(replace = false) {
    rememberEditor(danger.viewerId, null);
    const next = `local-${crypto.randomUUID()}`;
    if (danger.savedStateId && danger.player?.isInsideDanger) {
      rememberLocalDraft(next);
      try { await danger.player.openRoot(); }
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

  useEffect(() => {
    if (
      isViewingShared ||
      isLoading ||
      loadError
    )
      return;
    let success = true;
    if (saveSnapshot && matchesArrangement(normalizedDraft, readArrangement(saveSnapshot))) {
      try { localStorage.removeItem(draftKey); } catch { success = false; }
    } else {
      success = writeDraft(draftKey, { ...draft, baseVersion: writer.baseVersion ?? saveSnapshot?.version }, knownSave ? "" : guestDefault);
    }
    // Storage is external state; report unavailable storage rather than claiming a save.
    const timer = setTimeout(
      () =>
        setDraftStatus(
          success
            ? "Bouquet saved on this device"
            : "Could not save this bouquet on this device",
        ),
      0,
    );
    return () => clearTimeout(timer);
  }, [writer, normalizedDraft, draftKey, draft, knownSave, guestDefault, saveSnapshot, isViewingShared, isLoading, loadError]);

  // Older builds left a gallery save under the root draft key. Recover its identity
  // without interrupting editing or applying the receipt to another local draft.
  const pendingSaveId = publication.pending?.slug;
  const [checkedReceipt, setCheckedReceipt] = useState<string>();
  const checkingReceipt = !activeSave && !slug && draftId === "new" && initialDraft &&
    pendingSaveId && pendingSaveId !== checkedReceipt;
  useEffect(() => {
    if (!checkingReceipt || !initialDraft || !pendingSaveId || !danger.player) return;
    let cancelled = false;
    void openBouquet(danger.player, pendingSaveId, false).then(({ save, snapshot, data }) => {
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
  }, [checkingReceipt, initialDraft, initialDraftKey, pendingSaveId, danger.player, writer]);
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
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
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
        if (!danger.player) throw new Error("Cannot connect to App Saves.");
        const opened = await openBouquet(danger.player, slug, danger.savedStateId === slug);
        if (!cancelled) {
          setActiveSave(opened.save);
          setSaveSnapshot(opened.snapshot);
          isEditMode &&= opened.snapshot.permissions.edit;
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
          setBgColor(draft?.bgColor || result.bg_color || "#ffffff");
          // Also set editable note/names if in edit mode
          if (isEditMode) {
            setNote(draft?.note ?? result.note ?? "");
            setFromName(draft?.fromName ?? result.from_name ?? "");
            setToName(draft?.toName ?? result.to_name ?? "");
          }
          // Set the flower image based on saved image_url
          const match = FLOWER_OPTIONS.find(
            (opt) => result.image_url === `/${opt}.png`,
          );
          setFlowerImage(draft?.flowerImage as FlowerOption || match || "flowers");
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
  }, [slug, editRequested, initialDraft, retryKey, danger.player, danger.savedStateId, writer]);

  useEffect(() => {
    if (!activeSave || !isViewingShared) return;
    return activeSave.subscribe((snapshot) => {
      if (!snapshot) {
        setLoadError("This bouquet is no longer available. Try reopening the link.");
        return;
      }
      const updated = readArrangement(snapshot);
      setLoadError(null);
      setSaveSnapshot(snapshot);
      setItems(updated.items);
      setCustomTitle(updated.custom_title || "");
      setSavedNote(updated.note || null);
      setSavedFromName(updated.from_name || null);
      setSavedToName(updated.to_name || null);
      setBgColor(updated.bg_color || "#ffffff");
      setFlowerImage(FLOWER_OPTIONS.find((opt) => updated.image_url === `/${opt}.png`) || "flowers");
    });
  }, [activeSave, isViewingShared]);

  const persistBouquet = useCallback(async (preparePreview = false) => {
    if (!danger.player || isViewingShared || isLoading || loadError) throw new Error("Cannot edit this bouquet.");
    return writer.write(danger.player, draftId, normalizedDraft, ({ save, snapshot }) => {
      if (!slug && !activeSave) {
        if (danger.viewerId) setFromName(normalizedDraft.fromName);
        rememberBouquetSave(draftId, danger.viewerId, save.id);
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
  }, [writer, normalizedDraft, draftId, slug, activeSave, initialDraftKey, danger.player, danger.viewerId, isLoading, isViewingShared, loadError]);

  useEffect(() => {
    if (isLoading || isViewingShared || loadError || freshBouquet || checkingReceipt || isSaving) return;
    let cancelled = false;
    let delay = 400;
    let timer: ReturnType<typeof setTimeout>;
    const sync = async () => {
      try {
        await persistBouquet();
        if (!cancelled) setSyncError(null);
      } catch (error) {
        if (cancelled) return;
        setSyncError(error instanceof Error ? error : new Error("Could not sync this bouquet."));
        if (error instanceof BouquetEditConflict) return;
        delay = Math.min(Math.max(2000, delay * 2), 30000);
        timer = setTimeout(sync, delay);
      }
    };
    timer = setTimeout(sync, delay);
    const reconnect = () => { clearTimeout(timer); timer = setTimeout(sync, 0); };
    window.addEventListener("online", reconnect);
    return () => { cancelled = true; clearTimeout(timer); window.removeEventListener("online", reconnect); };
  }, [persistBouquet, isLoading, isViewingShared, loadError, freshBouquet, checkingReceipt, isSaving, syncAttempt]);

  function keepBothBouquets() {
    const id = `local-${crypto.randomUUID()}`;
    const key = draftStorageKey(id);
    if (!writeDraft(key, normalizedDraft) || !readDraft(key)) {
      showToast("Could not keep a copy on this device.");
      return;
    }
    try { localStorage.removeItem(draftKey); } catch { /* The new copy is recoverable. */ }
    location.assign(`/?bouquet=${id}`);
  }

  const handleShare = async () => {
    if (isSaving || !items.length || !danger.player) return;
    setIsSaving(true);
    setSaveError(null);
    try {
      const { save } = await persistBouquet(true);
      const snapshot = await save.read();
      if (isGallery && publication.pending && publication.pending.slug !== save.id)
        throw new Error("Finish sharing your earlier bouquet first.");
      const share = snapshot.sharing.audience === "public"
        ? { url: danger.player.shareUrl("save." + save.id) }
        : await save.setSharing(snapshot.sharing.audience === "private"
          ? { audience: "unlisted", linkRole: "viewer" } : {});
      if (!share.url) throw new Error("The share link could not be created.");
      const shared = await save.read();
      refreshSharing(shared);
      setShareUrl(share.url);
      setSaveError(null);
      setShowNoteModal(false);
      setShowLinkOnly(false);
      setIsShareUrlCopied(false);
      if (isGallery && !shared.sharing.inGallery) {
        const intent = { slug: save.id, url: danger.player.shareUrl("save." + save.id),
          viewerId: danger.viewerId, clientMessageId: crypto.randomUUID() };
        publication.remember(intent);
        setShareUrl(intent.url);
      }
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Could not prepare your share link. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  const addItem = (
    type: MediaType,
    mediaId: string,
    position?: { x: number; y: number },
  ) => {
    checkpoint();
    const newItem: MediaItem = {
      id: createId(),
      type,
      mediaId,
      x: position ? position.x : 30 + Math.random() * 40,
      y: position ? position.y : 30 + Math.random() * 40,
      rotation: 0,
      scale: 0.8,
    };
    setItems((prev) => [...prev, newItem]);
  };

  const canAcceptCanvasDrop = () => {
    if (
      isViewingShared ||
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

  const handleUrlSubmit = (url: string): boolean => {
    const parsed = parseUrl(url);
    if (!parsed) return false;
    addItem(parsed.type, parsed.id);
    setShowInput(false);
    return true;
  };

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
      isViewingShared ||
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
    const result = itemDragRef.current?.gesture.end(event.pointerId);
    if (!result) return;
    suppressItemClick.current = result.moved || event.type === "pointercancel";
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

  useEffect(() => {
    const handlePasteEvent = (event: ClipboardEvent) => {
      if (
        isViewingShared ||
        showInput ||
        showStyle ||
        showNoteModal ||
        shareUrl ||
        showModal
      )
        return;
      if (
        event.target instanceof Element &&
        event.target.closest('input, textarea, [contenteditable="true"]')
      )
        return;
      const parsed = parseUrl(event.clipboardData?.getData("text/plain") || "");
      if (!parsed) return;
      event.preventDefault();
      setUndoStack((previous) => [...previous.slice(-29), items]);
      setItems((previous) => [
        ...previous,
        {
          id: createId(),
          type: parsed.type,
          mediaId: parsed.id,
          x: 50,
          y: 50,
          rotation: 0,
          scale: 0.8,
        },
      ]);
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (
        (event.metaKey || event.ctrlKey) &&
        !event.shiftKey &&
        event.key.toLowerCase() === "z" &&
        !isViewingShared &&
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
        const previous = undoStack.at(-1);
        if (previous) {
          event.preventDefault();
          setItems(previous);
          setUndoStack((stack) => stack.slice(0, -1));
        }
        return;
      }
      if (event.key !== "Escape" || isSaving) return;
      setShowModal(null);
      setShowStyle(false);
      setShowInput(false);
      setShowNoteModal(false);
      setShareUrl(null);
    };
    window.addEventListener("paste", handlePasteEvent);
    window.addEventListener("keydown", handleEscape);
    return () => {
      window.removeEventListener("paste", handlePasteEvent);
      window.removeEventListener("keydown", handleEscape);
    };
  }, [
    isViewingShared,
    showInput,
    showStyle,
    showModal,
    showNoteModal,
    shareUrl,
    isSaving,
    items,
    undoStack,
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
            player={danger.player}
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
            player={danger.player}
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
            player={danger.player}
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

  const publishStep = !showLinkOnly && Boolean(shareUrl && publication.pending?.url === shareUrl);
  const recoverable = publication.pending;
  function openEditor(event: React.MouseEvent<HTMLAnchorElement>) {
    if (danger.player?.isInsideDanger) rememberEditor(danger.viewerId, null);
    if (!danger.savedStateId || !danger.player?.isInsideDanger) return;
    event.preventDefault();
    void danger.player.openRoot().then(() => {
      if (location.search || location.hash) location.replace("/");
    }).catch(() => showToast("Could not return to the editor. Please try again.", "error"));
  }
  function openPublication() {
    if (!activeSave || !danger.player) return;
    if (recoverable && recoverable.slug !== activeSave.id) {
      showToast("Finish sharing your other bouquet first.");
      return;
    }
    const intent = recoverable ?? { slug: activeSave.id, url: danger.player.shareUrl("save." + activeSave.id),
      viewerId: danger.viewerId, clientMessageId: crypto.randomUUID() };
    publication.remember(intent);
    setSignInError("");
    setShowNoteModal(false);
    setShowLinkOnly(false);
    setShareUrl(intent.url);
  }
  function refreshSharing(next: AppSaveSnapshot) {
    if (writer.current?.snapshot.version === next.version) writer.current.snapshot = next;
    setSaveSnapshot(next);
  }
  async function publishCurrentBouquet() {
    await publication.retry();
    if (activeSave) {
      try { refreshSharing(await activeSave.read()); }
      catch { showToast("Reopen the bouquet to refresh its sharing settings."); }
    }
  }
  async function shareLinkOnly() {
    try {
      if (publication.pending && danger.player) {
        const save = await danger.player.appSaves.open(publication.pending.slug);
        const sharing = await save.setSharing({ audience: "unlisted", linkRole: "viewer" });
        if (!sharing.url) throw new Error("Missing share link");
        if (save.id === activeSave?.id) refreshSharing(await save.read());
        setShareUrl(sharing.url);
      }
      await publication.keepUnlisted();
      setShowLinkOnly(true);
    } catch {
      setSignInError("Could not update your sharing choice. Please try again.");
    }
  }

  async function signInToPublish() {
    setSignInError("");
    if (!danger.player) {
      danger.retry();
      return;
    }
    try {
      await signInForBouquet(danger.player, isViewingShared ? savedFromName || "" : attribution);
    } catch {
      setSignInError("Sign-in could not open. Please try again.");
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
            className="rounded-lg bg-[#DB234F] px-6 py-3 text-white"
            onClick={() => {
              setLoadError(null);
              setIsLoading(true);
              setRetryKey((key) => key + 1);
            }}
          >
            Try again
          </button>
          <a className="block underline" href="/" onClick={openEditor}>
            Create a bouquet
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
      className={`bouquet-editor h-dvh min-h-0 relative overflow-hidden ${isViewingShared ? "bouquet-shared" : ""}`}
      style={{ backgroundColor: bgColor }}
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
          {/* Flowers background */}
          {flowerImage !== "5" && (
            <div className="absolute inset-0">
              <img
                src={`/${flowerImage}.png`}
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
          {!isViewingShared && items.length === 0 && (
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
                  className="min-h-11 rounded-xl bg-[#DB234F] hover:bg-[#c51e46] transition-colors px-6 py-3 text-sm font-medium text-white cursor-pointer"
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
              className={`absolute transition-shadow ${
                !isViewingShared && dragging === item.id
                  ? "cursor-grabbing z-30"
                  : !isViewingShared
                    ? "cursor-grab z-20 hover:z-30"
                    : "z-20"
              }`}
              style={{
                left: `${item.x}%`,
                top: `${item.y}%`,
                transform: `translate(-50%, -50%) rotate(${item.rotation}deg) scale(${item.scale * canvasScale})`,
                touchAction: isViewingShared ? "manipulation" : "pinch-zoom",
                userSelect: "none",
              }}
              onPointerDown={(event) => startItemDrag(event, item)}
              onPointerMove={moveItemDrag}
              onPointerUp={finishItemDrag}
              onPointerCancel={finishItemDrag}
              onLostPointerCapture={finishItemDrag}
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
                  aria-label={`Open ${item.label || (item.type === "link" ? "website" : item.type)}${isViewingShared ? "" : ". Use arrow keys to move while editing."}`}
                  title={item.label}
                  onKeyDown={(event) => {
                    if (event.target !== event.currentTarget) return;
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setShowModal(item);
                    }
                    if (
                      !isViewingShared &&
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
                  onClick={() => setShowModal(item)}
                  className="cursor-pointer"
                >
                  {renderEmbed(item)}
                </div>
                {!isViewingShared && (
                  <>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteItem(item.id);
                      }}
                      aria-label="Remove item"
                      style={
                        {
                          "--inverse-item-scale":
                            1 / Math.max(0.05, item.scale * canvasScale),
                        } as React.CSSProperties
                      }
                      className="media-remove absolute -top-2 -right-2 w-8 h-8 rounded-full bg-[#E6E6E6]/50 backdrop-blur-md border-2 border-[#EAEAEA] hover:bg-white/90 text-black flex items-center justify-center shadow-lg md:opacity-0 md:group-hover:opacity-100 focus:opacity-100 transition-opacity focus:outline-none focus:ring-2 focus:ring-black/30"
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
                      className="absolute -bottom-2 -right-2 w-8 h-8 rounded-full bg-[#E6E6E6]/50 backdrop-blur-md border-2 border-[#EAEAEA] hover:bg-white/90 text-black flex items-center justify-center shadow-lg hidden md:flex md:opacity-0 md:group-hover:opacity-100 transition-opacity cursor-nwse-resize"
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
        aria-label="Link Bouquet home"
        draggable={false}
        onClick={openEditor}
        className="bouquet-logo fixed top-3 left-3 sm:top-4 sm:left-4 md:top-6 md:left-6 z-20 cursor-pointer"
      >
        <img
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
        />
      </a>

      <div className="bouquet-title">
        {isViewingShared ? <h1 title={saveSnapshot?.title}>{saveSnapshot?.title}</h1> : (
          <BouquetTitleInput generated={generatedTitle} custom={customTitle} onChange={setCustomTitle} />
        )}
        {!showNoteModal && !shareUrl && danger.player && (
          <BouquetLibrary key={danger.viewerId ?? "guest"}
            currentDraft={knownSave ? undefined : draftId} currentSave={activeSave?.id}
            currentTitle={isViewingShared ? saveSnapshot?.title || title : title} onDeleted={bouquetDeleted}
            player={danger.player} viewerId={danger.viewerId}
            freshBouquet={freshBouquet} onNewBouquet={startBouquet} beforeSwitch={flushBeforeSwitch} />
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
        <img
          src="/turtle.png"
          alt="Turtle"
          width={150}
          height={150}
          draggable={false}
          className="w-12 h-12 md:w-20 md:h-20"
        />
      </div>

      {/* Note display bottom right - only on sharing page */}
      {isViewingShared && (savedNote || savedFromName || savedToName) && (
        <div className="fixed bottom-4 right-4 md:bottom-6 md:right-6 z-40 max-w-xs md:max-w-sm">
          <div className="bg-[#E6E6E6]/50 backdrop-blur-md rounded-xl p-4">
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

      {activeSave && saveSnapshot && danger.player && isViewingShared && !shareUrl && (
        <BouquetSaveControls save={activeSave} snapshot={saveSnapshot} player={danger.player}
          from={savedFromName || ""} viewerId={danger.viewerId} legacyProof={legacyProof} onPublish={openPublication}
          onChange={refreshSharing} />
      )}

      {showStyle && (
        <button
          type="button"
          tabIndex={-1}
          aria-label="Dismiss style panel"
          className="fixed inset-0 z-[45] bg-black/20 backdrop-blur-sm md:hidden"
          onClick={() => setShowStyle(false)}
        />
      )}

      {/* Bottom toolbar - only show when editing */}
      {!isViewingShared && !shareUrl && (
        <div className={`editor-toolbar fixed bottom-6 left-4 right-4 md:left-auto md:right-6 flex justify-between md:justify-start gap-3 md:flex-col md:w-40 ${showStyle ? "z-50" : "z-40"}`}>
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
            <div className="flower-options grid grid-cols-3 gap-2">
              {FLOWER_OPTIONS.map((option) => (
                <button
                  key={option}
                  aria-pressed={flowerImage === option}
                  onClick={() => setFlowerImage(option)}
                  className={`flower-option w-12 h-12 md:w-10 md:h-10 rounded-lg overflow-hidden cursor-pointer transition-all ${flowerImage === option ? "ring-2 ring-[#DB234F] bg-white scale-105" : "bg-[#E6E6E6]/50 backdrop-blur-md hover:scale-110"}`}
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
            <div className="flex justify-center gap-2 md:gap-3 md:py-2">
              {/* Pink square */}
              <button
                onClick={() => setBgColor("#F77196")}
                className="w-11 h-11 md:w-10 md:h-10 rounded-lg bg-[#E6E6E6]/50 backdrop-blur-md hover:scale-110 transition-transform cursor-pointer flex items-center justify-center"
                aria-label="Pink background"
                aria-pressed={bgColor === "#F77196"}
                title="Pink background"
              >
                <div className="w-5 h-5 md:w-6 md:h-6 rounded bg-[#F77196]" />
              </button>
              {/* Red square */}
              <button
                onClick={() => setBgColor("#C2021B")}
                className="w-11 h-11 md:w-10 md:h-10 rounded-lg bg-[#E6E6E6]/50 backdrop-blur-md hover:scale-110 transition-transform cursor-pointer flex items-center justify-center"
                aria-label="Red background"
                aria-pressed={bgColor === "#C2021B"}
                title="Red background"
              >
                <div className="w-5 h-5 md:w-6 md:h-6 rounded bg-[#C2021B]" />
              </button>
              {/* Custom color picker square */}
              <div className="relative w-11 h-11 md:w-10 md:h-10 rounded-lg bg-[#E6E6E6]/50 backdrop-blur-md hover:scale-110 transition-transform cursor-pointer flex items-center justify-center">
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

          {/* Right column on mobile / Bottom on desktop: Add Link + Share */}
          <div className="editor-actions flex gap-2 md:flex-col md:gap-3 w-full md:flex-none justify-end md:justify-start">
            {/* Add link button */}
            <button
              onClick={openLinkInput}
              aria-label="Add a link to your bouquet"
              className="h-12 w-full rounded-lg bg-[#E6E6E6]/50 backdrop-blur-md transition-all flex items-center justify-center text-black cursor-pointer focus:outline-none focus:ring-2 focus:ring-black/30"
            >
              <Plus aria-hidden="true" className="h-4 w-4 mr-2" /><span className="font-medium text-sm md:text-base">Add Link</span>
            </button>

            {/* Share button */}
            <button
              onClick={() => {
                setSaveError(null);
                setShowStyle(false);
                setShowNoteModal(true);
              }}
              disabled={items.length === 0 || Boolean(checkingReceipt)}
              aria-label="Share"
              className="h-12 w-full rounded-lg bg-[#DB234F] hover:bg-[#B81D42] transition-all flex items-center justify-center text-white disabled:opacity-50 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#DB234F]/50"
            >
              <span className="font-medium text-sm md:text-base">
                Share
              </span>
            </button>
          </div>
        </div>
      )}

      {!isViewingShared && (
        <p className="sr-only" role="status">
          {draftStatus}
        </p>
      )}
      {syncError && !isViewingShared && <div role="alert" className="fixed bottom-3 left-1/2 z-50 max-w-sm -translate-x-1/2 rounded-lg bg-white p-3 text-sm">
        {syncError.message} {syncError instanceof BouquetEditConflict
          ? <button type="button" className="underline" onClick={keepBothBouquets}>Keep my edits as a new bouquet</button>
          : <button type="button" className="underline" onClick={() => setSyncAttempt(n => n + 1)}>Retry sync</button>}
      </div>}
      {/* Share dialog */}
      {showNoteModal && (
        <div
          role="dialog"
          tabIndex={-1}
          aria-modal="true"
          aria-labelledby="save-modal-title"
          className="dialog-viewport fixed inset-0 bg-black/10 backdrop-blur-md z-50 flex items-center justify-center p-4"
          onClick={() => {
            if (!isSaving) setShowNoteModal(false);
          }}
        >
          <div
            className="dialog-panel flex flex-col bg-white/95 backdrop-blur-xl rounded-2xl shadow-xl max-w-md w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="min-h-0 overflow-y-auto overscroll-contain p-5 sm:p-6">
              <h2 id="save-modal-title" className="mb-4 text-xl font-medium">Share bouquet</h2>
              <label className="mb-3 grid gap-1 text-sm text-black/65">
                Bouquet title
                <BouquetTitleInput generated={generatedTitle} custom={customTitle} onChange={setCustomTitle} />
              </label>
              <div className="mb-3 grid grid-cols-2 gap-3">
                <label className="grid gap-1 text-sm text-black/65">
                  From
                  <input maxLength={200} value={attribution} readOnly={Boolean(danger.viewerId)} onChange={(event) => {
                    setFromName(event.target.value);
                    rememberGuestSender(event.target.value);
                  }}
                    className="bouquet-field" />
                </label>
                <label className="grid gap-1 text-sm text-black/65">
                  To
                  <input maxLength={200} value={toName} onChange={(e) => setToName(e.target.value)}
                    className="bouquet-field" />
                </label>
              </div>
              <textarea aria-label="Personal note" maxLength={10000} value={note}
                onChange={(e) => setNote(e.target.value)} rows={2}
                className="bouquet-field block min-h-20 w-full resize-y leading-snug" />
              {knownSave && activeSave && saveSnapshot && danger.player && (
                <BouquetSaveControls inline save={activeSave} snapshot={saveSnapshot} player={danger.player}
                  from={attribution} viewerId={danger.viewerId} onPublish={openPublication}
                  onChange={refreshSharing} />
              )}
              {!saveSnapshot?.sharing.inGallery && (
                <label className="mt-3 flex min-h-11 cursor-pointer items-center gap-2 text-sm text-black">
                  <input type="checkbox" className="size-4 accent-[#DB234F]" checked={isGallery}
                    onChange={(event) => setIsGallery(event.target.checked)} />
                  Publish to global chat
                </label>
              )}
              {recoverable && recoverable.slug !== activeSave?.id && (
                <a className="mt-3 block text-sm underline" href={`/?save=${encodeURIComponent(recoverable.slug)}&edit=1`}>Continue sharing your earlier bouquet</a>
              )}
              {saveError && (
                <p role="alert" className="mb-4 text-sm text-red-800">
                  {saveError}
                </p>
              )}
            </div>
            <div className="flex shrink-0 gap-3 px-5 pb-5 sm:px-6 sm:pb-6">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => {
                  if (!isSaving) setShowNoteModal(false);
                }}
                className="flex-1 px-4 py-3 bg-[#E6E6E6]/50 backdrop-blur-md text-black rounded-lg transition-colors font-medium cursor-pointer"
              >
                Back
              </button>
              <button
                onClick={handleShare}
                disabled={isSaving}
                className="flex-1 px-4 py-3 bg-[#DB234F] backdrop-blur-md text-white rounded-lg transition-colors font-medium disabled:opacity-50 cursor-pointer"
              >
                {isSaving ? "Preparing link…" : isGallery ? "Continue" : saveSnapshot?.sharing.audience === "private" || !saveSnapshot ? "Create share link" : "Get share link"}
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
          onClick={() => setShareUrl(null)}
        >
          <div
            className="dialog-panel overflow-y-auto w-full max-w-md rounded-2xl bg-white/90 p-6 shadow-xl backdrop-blur-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 id="share-modal-title" className="text-2xl font-medium leading-tight text-black">
                {publishStep ? "Publish to global chat" : "Your bouquet is ready"}
              </h2>
              <button type="button" onClick={() => setShareUrl(null)} aria-label="Close share dialog"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-black/5 text-black/60 hover:bg-black/10">
                <X aria-hidden="true" className="h-5 w-5" />
              </button>
            </div>
            {publishStep ? (
              <div className="grid gap-4">
                <p role="status" className="text-base leading-snug text-black/65">
                  {publication.error || signInError || (danger.viewerId ? "Publishing adds this bouquet to your Danger account and the public gallery, and posts its link in global chat." : "Sign in to post your bouquet in global chat. Published bouquets also appear in the public gallery.")}
                </p>
                {!danger.viewerId ? (
                  <div className="grid gap-2">
                    <button className="rounded-lg bg-[#DB234F] px-4 py-3 font-medium text-white" onClick={signInToPublish}>
                      {danger.player ? "Sign in with Danger" : "Reconnect to Danger"}
                    </button>
                    <button className="rounded-lg bg-black/5 px-4 py-3" onClick={shareLinkOnly}>
                      Just share the link
                    </button>
                  </div>
                ) : !publication.error ? (
                  <button className="rounded-lg bg-[#DB234F] px-4 py-3 text-white" onClick={() => void publishCurrentBouquet()}>
                    Publish to global chat
                  </button>
                ) : publication.error && (
                  <div className="grid gap-2">
                    <button className="rounded-lg bg-[#DB234F] px-4 py-3 text-white" onClick={() => void publishCurrentBouquet()}>Retry publication</button>
                    <button className="rounded-lg bg-black/5 px-4 py-3" onClick={shareLinkOnly}>Share the link</button>
                  </div>
                )}
                <button className="justify-self-start text-sm underline" onClick={async () => {
                  await publication.keepUnlisted();
                  setShareUrl(null);
                }}>Cancel</button>
              </div>
            ) : (<>
            <div className="flex gap-2">
              <input
                type="text"
                value={shareUrl}
                readOnly
                aria-label="Bouquet share link"
                onFocus={(event) => event.currentTarget.select()}
                className="bouquet-field flex-1 py-3"
              />
              <button
                type="button"
                onClick={copyShareUrl}
                className={`flex min-w-24 items-center justify-center gap-2 rounded-lg px-4 py-3 font-medium text-white transition-colors focus:outline-none focus:ring-2 focus:ring-[#DB234F]/40 ${
                  isShareUrlCopied
                    ? "bg-emerald-600"
                    : "bg-[#DB234F] hover:bg-[#B81D42]"
                }`}
              >
                {isShareUrlCopied ? (
                  <>
                    <Check aria-hidden="true" className="h-4 w-4" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy aria-hidden="true" className="h-4 w-4" />
                    Copy
                  </>
                )}
              </button>
            </div>
            <div className="mt-4 flex flex-wrap gap-3 text-sm">
              <button
                className="rounded-lg bg-black/5 px-4 py-3"
                onClick={async () => {
                  if (navigator.share) {
                    try {
                      await navigator.share({
                        title: saveSnapshot?.title || title,
                        url: shareUrl,
                      });
                    } catch (error) {
                      if (
                        !(error instanceof Error && error.name === "AbortError")
                      )
                        await copyShareUrl();
                    }
                  } else await copyShareUrl();
                }}
              >
                Share
              </button>
              <a
                className="rounded-lg bg-black/5 px-4 py-3"
                href={shareUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Preview
              </a>
              <button className="underline" onClick={() => setShareUrl(null)}>
                Keep editing
              </button>
            </div>
            <span className="sr-only" aria-live="polite">
              {isShareUrlCopied ? "Bouquet link copied to clipboard" : ""}
            </span>
            </>)}
          </div>
        </div>
      )}

      {/* URL Input Drawer (slides up from bottom) */}
      {showInput && (
        <AddLinkDrawer
          player={danger.player} viewerId={danger.viewerId}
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
              {renderEmbed(showModal, true)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
