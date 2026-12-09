"use client";

import type { AppSaveHandle, AppSaveSnapshot } from "@dangertesting/sdk";
import { appSavesEnabled } from "@/lib/app-saves-mode";
import { openBouquet, readArrangement, saveArrangement, setArtwork } from "@/lib/app-save-bouquet";
import { BouquetLibrary } from "@/components/BouquetLibrary";
import { BouquetSaveControls } from "@/components/BouquetSaveControls";
import { getBouquetTitle } from "@/lib/bouquet-title";
import { useState, useRef, useCallback, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { Check, Copy, X, Flower2, Plus, Sparkles } from "lucide-react";
import {
  saveBouquet,
  loadBouquet,
  type MediaItem,
  type MediaType,
} from "@/lib/supabase";
import {
  DEFAULT_FLOWER_IMAGE,
  readDraft,
  writeDraft,
  type BouquetDraft,
} from "@/lib/drafts";
import { listingSlug, playerOrigins, type PendingPublication } from "@/lib/danger-bouquet";
import { useDangerPlayer } from "@/lib/use-danger-player";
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

type AppdropOutputVisibility = "private" | "unlisted" | "public";

type AppdropSaveOutput = {
  output_type: string;
  title: string;
  summary: string | null;
  source_url: string;
  visibility: AppdropOutputVisibility;
  data: Record<string, unknown>;
};

type AppdropSaveResponse = {
  output?: {
    id?: string;
  };
};

type AppdropCurrentOutputResponse = {
  href?: string;
};

const APPDROP_ORIGIN = "https://www.appdrop.com";

declare global {
  interface Window {
    appdrop?: {
      isEmbedded?: () => boolean;
      saveOutput?: (output: AppdropSaveOutput) => Promise<AppdropSaveResponse>;
      setCurrentOutput?: (output: {
        id: string;
      }) => Promise<AppdropCurrentOutputResponse>;
    };
  }
}

export function LoadingFallback() {
  return (
    <div className="min-h-screen bg-white flex flex-col items-center justify-center gap-4">
      <div className="w-12 h-12 border-4 border-gray-200 border-t-black rounded-full animate-spin"></div>
      <p className="text-black font-medium">Loading...</p>
    </div>
  );
}

export default function HomeClient() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <HomeRoute />
    </Suspense>
  );
}

function HomeRoute() {
  const params = useSearchParams();
  const danger = useDangerPlayer();
  if (danger.phase === "opening") return <LoadingFallback />;
  if (danger.phase === "failed") return <div role="alert" className="p-6">The Danger player couldn’t connect. <button onClick={danger.retry}>Try again</button></div>;
  const slug = appSavesEnabled ? (params.get("save") || params.get("b") || danger.savedStateId || params.get("s")) : (danger.player?.isInsideDanger ? danger.savedStateId : params.get("b"));
  return <Home key={JSON.stringify([params.toString(), slug])} slug={slug} danger={danger} />;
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

// Precurated media items for the sidebar, organized by flower type
const CURATED_BUCKETS = [
  {
    name: "marc",
    pfp: "/pfp.jpg",
    link: "https://x.com/marcgmbh",
    media: [
      {
        type: "spotify" as MediaType,
        mediaId: "track/3gighwbMyIfJKVpauvANY2",
        label: "The City Never Felt So Good - 1tbsp",
      },
      {
        type: "spotify" as MediaType,
        mediaId: "track/1RAiHhh4HfUgcA1ATlg9yA",
        label: "Comin Home - Jespfur & Paula",
      },
      {
        type: "letterboxd" as MediaType,
        mediaId: "https://letterboxd.com/film/tar-2022/",
        label: "Tár (2022)",
      },
      {
        type: "youtube" as MediaType,
        mediaId: "drb-tch9o74",
        label: "WHITE TEE [INCREDIBLE VIBES DISCOVERED]",
      },
      {
        type: "youtube" as MediaType,
        mediaId: "5U4S4ki4YZs",
        label: "Why Humans Create",
      },
      {
        type: "substack" as MediaType,
        mediaId: "https://www.frederikjournals.com/p/the-way-south",
        label: "The Way South",
      },
      {
        type: "link" as MediaType,
        mediaId: "https://magazine.032c.com/magazine/michel-majerus",
        label: "Michel Majerus - 032c",
      },
      {
        type: "letterboxd" as MediaType,
        mediaId: "https://letterboxd.com/film/babylon-2022/",
        label: "Babylon (2022)",
      },
      {
        type: "instagram" as MediaType,
        mediaId: "DLihxUgsawm",
        label: "Instagram",
      },
      {
        type: "instagram" as MediaType,
        mediaId: "DLkKDr1MnXg",
        label: "Instagram",
      },
      {
        type: "spotify" as MediaType,
        mediaId: "track/4E7H6rqgxHdSoeGSS28CTY",
        label: "Benz Friendz - Future ft. André 3000",
      },
      {
        type: "youtube" as MediaType,
        mediaId: "B5kFBFp-9H0",
        label: "YouTube",
      },
      {
        type: "spotify" as MediaType,
        mediaId: "track/2M9ro2krNb7nr7HSprkEgo",
        label: "Fast Car - Tracy Chapman",
      },
      {
        type: "youtube" as MediaType,
        mediaId: "2Dpd_8n3A5U",
        label: "FILMMAKING IS A SPORT",
      },
      {
        type: "youtube" as MediaType,
        mediaId: "pqzcCfUglws",
        label: "The Psychology of Human Misjudgement - Charlie Munger",
      },
      {
        type: "youtube" as MediaType,
        mediaId: "0fKBhvDjuy0",
        label: "Powers of Ten™ (1977)",
      },
      {
        type: "substack" as MediaType,
        mediaId: "https://www.henrikkarlsson.xyz/p/looking-for-alice",
        label: "Looking for Alice",
      },
    ],
  },
  {
    name: "reggie",
    pfp: "/reggie.jpg",
    link: "https://x.com/HipCityReg",
    media: [
      {
        type: "spotify" as MediaType,
        mediaId: "track/5s1mZcxqYhgmlvDxg4IGwt",
        label: "Alma - Jonny Greenwood",
      },
      {
        type: "link" as MediaType,
        mediaId:
          "https://www.newyorker.com/magazine/2016/10/10/sam-altmans-manifest-destiny",
        label: "Sam Altman's Manifest Destiny",
      },
      {
        type: "youtube" as MediaType,
        mediaId: "xhf5bHtf4jk",
        label: "Rare Wine Tasting in the French Countryside",
      },
    ],
  },
  {
    name: "mike",
    pfp: "/mike.jpg",
    link: "https://x.com/immike_wing",
    media: [
      {
        type: "youtube" as MediaType,
        mediaId: "JJxHRnPxmBI",
        label: "Snoopy | Be My Valentine",
      },
      {
        type: "spotify" as MediaType,
        mediaId: "track/1Vk4yRsz0iBzDiZEoFMQyv",
        label: "Mia & Sebastian's Theme - Justin Hurwitz",
      },
      {
        type: "substack" as MediaType,
        mediaId: "https://substack.com/home/post/p-187048525",
        label: "To Be Loved Is to Be Changed",
      },
    ],
  },
  {
    name: "anna",
    pfp: "/anna.JPG",
    link: "https://x.com/hard_boiledbabe",
    media: [
      {
        type: "letterboxd" as MediaType,
        mediaId: "https://letterboxd.com/film/wild-at-heart/",
        label: "Wild at Heart",
      },
      {
        type: "substack" as MediaType,
        mediaId:
          "https://chiasm.substack.com/p/so-much-longing-in-so-little-space",
        label: "So Much Longing in So Little Space",
      },
      {
        type: "youtube" as MediaType,
        mediaId: "mHQmnumnNgo",
        label:
          "Triadisches Ballett von Oskar Schlemmer - Bauhaus (Best Quality)",
      },
      {
        type: "youtube" as MediaType,
        mediaId: "nLCY5Wl6ZMA",
        label: "Bajka [A Fairy Tale] - Poland, 1968",
      },
      {
        type: "spotify" as MediaType,
        mediaId: "playlist/3vDFi3Ggjv9xoLLbbSWvQR",
        label:
          "i have just now come from a party where i was its life and soul. everyon laughed and admired me",
      },
      {
        type: "youtube" as MediaType,
        mediaId: "npol_Y-expQ",
        label: "Angel (Joseph Cornell, 1957)",
      },
      {
        type: "spotify" as MediaType,
        mediaId: "track/1APu9lSrXWUarvP61myILk",
        label: "blue valentines by tom waits",
      },
    ],
  },
  {
    name: "liz",
    pfp: "/liz.png",
    link: "https://www.instagram.com/lizmontesano/",
    media: [
      {
        type: "link" as MediaType,
        mediaId:
          "https://unewsonline.com/2024/10/the-history-and-legacy-of-one-direction/",
        label: "The history and legacy of One Direction",
      },
      {
        type: "link" as MediaType,
        mediaId: "https://onedirection.tumblr.com/",
        label: "One Direction on Tumblr",
      },
      {
        type: "link" as MediaType,
        mediaId: "https://www.bbc.com/news/entertainment-arts-53470098",
        label: "In pictures: 10 years of One Direction",
      },
      {
        type: "youtube" as MediaType,
        mediaId: "syFZfO_wfMQ",
        label: "One Direction - Night Changes",
      },
      {
        type: "youtube" as MediaType,
        mediaId: "QJO3ROT-A4E",
        label: "One Direction - What Makes You Beautiful",
      },
    ],
  },
  {
    name: "lelix",
    pfp: "/lelix.jpg",
    link: "https://www.instagram.com/lelix.jet/",
    media: [
      {
        type: "youtube" as MediaType,
        mediaId: "sAQHr-pnrQo",
        label: "Shrek's Best Scenes",
      },
      {
        type: "spotify" as MediaType,
        mediaId: "track/13toFl1UwJPsRxDiD9jgtn",
        label: "As - Stevie Wonder",
      },
      {
        type: "link" as MediaType,
        mediaId: "https://www.flickr.com/photos/henrylizardlover/3279951706/",
        label: "Flickr Photo",
      },
      {
        type: "letterboxd" as MediaType,
        mediaId: "https://letterboxd.com/film/interstellar/",
        label: "Interstellar (2014)",
      },
    ],
  },
  {
    name: "ceci",
    pfp: "/ceci.jpg",
    link: "https://www.instagram.com/ceciliaazcarate/",
    media: [
      {
        type: "link" as MediaType,
        mediaId: "https://ceciliaazcarate.com/",
        label: "Cecilia Azcarate",
      },
      {
        type: "youtube" as MediaType,
        mediaId: "nFWgiZxnz7o",
        label: "Koudlam - See You All",
      },
      {
        type: "link" as MediaType,
        mediaId: "https://bitcoin.org/bitcoin.pdf",
        label: "Bitcoin Whitepaper",
      },
      {
        type: "youtube" as MediaType,
        mediaId: "MoXrMOsnRVo",
        label: "Tous Les Matins du Monde - Improvisation sur les Folies",
      },
      {
        type: "link" as MediaType,
        mediaId: "https://artsandculture.google.com/asset/EQFVNZZUaQNQQA",
        label: "Stanley Kubrick - Barry Lyndon Portrait",
      },
      {
        type: "link" as MediaType,
        mediaId:
          "https://artsandculture.google.com/asset/the-annunciation-jan-van-eyck/xwFVdn0XxLmf9Q",
        label: "The Annunciation - Jan van Eyck",
      },
      {
        type: "youtube" as MediaType,
        mediaId: "s5MUxuY4Hbw",
        label: "The shooting paintings of Niki de Saint Phalle",
      },
    ],
  },
];

function getBouquetSummary(note: string, itemCount: number) {
  const trimmedNote = note.trim();
  return (
    trimmedNote ||
    `A bouquet with ${itemCount} ${itemCount === 1 ? "link" : "links"}.`
  );
}

function isRunningInAppdropFrame() {
  return (
    window.parent !== window &&
    typeof window.name === "string" &&
    window.name.startsWith("appdrop-world:")
  );
}

function getAppdropBouquetUrl(slug: string) {
  return `${APPDROP_ORIGIN}/b/${encodeURIComponent(slug)}`;
}

function waitForNextPaint() {
  return new Promise<void>((resolve) => {
    window.requestAnimationFrame(() => resolve());
  });
}

async function saveBouquetToAppdrop({
  bgColor,
  flowerImage,
  fromName,
  isGallery,
  items,
  note,
  slug,
  toName,
  url,
}: {
  bgColor: string;
  flowerImage: string;
  fromName: string;
  isGallery: boolean;
  items: MediaItem[];
  note: string;
  slug: string;
  toName: string;
  url: string;
}) {
  if (!window.appdrop?.isEmbedded?.() || !window.appdrop.saveOutput) return;

  const savedOutput = await window.appdrop.saveOutput({
    output_type: "link_bouquet",
    title: getBouquetTitle(fromName, toName),
    summary: getBouquetSummary(note, items.length),
    source_url: url,
    visibility: isGallery ? "public" : "private",
    data: {
      bg_color: bgColor,
      flowers: items.map((item) => ({
        mediaId: item.mediaId,
        rotation: item.rotation,
        scale: item.scale,
        type: item.type,
        x: item.x,
        y: item.y,
      })),
      from_name: fromName.trim() || null,
      image_url: `/${flowerImage}.png`,
      items,
      note: note.trim() || null,
      slug,
      to_name: toName.trim() || null,
      url,
    },
  });

  let shareUrl: string | undefined;
  const outputId = savedOutput.output?.id?.trim();
  if (outputId && window.appdrop.setCurrentOutput) {
    try {
      // Saving must finish first so Appdrop can stage the private chat card
      // before exposing the same result in the outer address bar. Give React
      // one paint to show that host card before the history handoff.
      await waitForNextPaint();
      const currentOutput = await window.appdrop.setCurrentOutput({
        id: outputId,
      });
      if (currentOutput.href) {
        shareUrl = new URL(currentOutput.href, APPDROP_ORIGIN).toString();
      }
    } catch (error) {
      console.info("appdrop: output URL handoff skipped", error);
    }
  }

  return { savedOutput, shareUrl };
}

// URL parsing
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

const CURATED_DRAG_TYPE = "application/x-link-bouquet-item";
const DROPPABLE_MEDIA_TYPES: readonly MediaType[] = [
  "youtube",
  "spotify",
  "link",
  "twitter",
  "instagram",
  "letterboxd",
  "substack",
];

type CuratedDragPayload = {
  type: MediaType;
  mediaId: string;
  label?: string;
};

function parseCuratedPayload(raw: string): CuratedDragPayload | null {
  if (!raw) return null;
  try {
    const payload = JSON.parse(raw);
    if (
      payload &&
      typeof payload === "object" &&
      typeof payload.mediaId === "string" &&
      DROPPABLE_MEDIA_TYPES.includes(payload.type)
    ) {
      return {
        type: payload.type as MediaType,
        mediaId: payload.mediaId,
        label: typeof payload.label === "string" ? payload.label : undefined,
      };
    }
  } catch {
    return null;
  }
  return null;
}

function readLinkDrop(
  transfer: DataTransfer,
  fallback: CuratedDragPayload | null,
): CuratedDragPayload | null {
  const curated =
    parseCuratedPayload(transfer.getData(CURATED_DRAG_TYPE)) ??
    parseCuratedPayload(transfer.getData("application/json")) ??
    fallback;
  if (curated) return curated;

  const address = transfer
    .getData("text/uri-list")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line && !line.startsWith("#"));
  const link = parseUrl(address || transfer.getData("text/plain"));
  return link ? { type: link.type, mediaId: link.id } : null;
}

function Home({ slug, danger }: { slug: string | null; danger: ReturnType<typeof useDangerPlayer> }) {
  const publication = useBouquetPublication(danger.player, danger.viewerId);
  const searchParams = useSearchParams();

  const [items, setItems] = useState<MediaItem[]>([]);
  const [showInput, setShowInput] = useState(false);
  const openLinkInput = () => {
    setSidebarOpen(false);
    setShowStyle(false);
    setShowInput(true);
  };
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showStyle, setShowStyle] = useState(false);
  const [selectedBucket, setSelectedBucket] = useState(3);
  const [showModal, setShowModal] = useState<MediaItem | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [isDraggingOverCanvas, setIsDraggingOverCanvas] = useState(false);
  const draggedCuratedRef = useRef<CuratedDragPayload | null>(null);
  const [scaling, setScaling] = useState<string | null>(null);
  const [scaleStart, setScaleStart] = useState({ distance: 0, itemScale: 1 });

  const [activeSave, setActiveSave] = useState<AppSaveHandle | null>(null);
  const [saveSnapshot, setSaveSnapshot] = useState<AppSaveSnapshot | null>(null);
  const [includeArtwork, setIncludeArtwork] = useState(false);
  const createRequest = useRef<string | null>(null);
  const writeVersion = useRef<number | null>(null);
  const [ownedSave, setOwnedSave] = useState<PendingPublication | null>(null);
  useEffect(() => {
    if (!slug) return;
    try {
      const saved = localStorage.getItem("linkbouquet:owner:" + slug);
      if (saved) setOwnedSave(JSON.parse(saved));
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
  const [savedPreviewUrl, setSavedPreviewUrl] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isViewingShared, setIsViewingShared] = useState(
    Boolean(slug) && searchParams.get("edit") !== "1",
  );
  const [flowerImage, setFlowerImage] =
    useState<FlowerOption>(DEFAULT_FLOWER_IMAGE);
  const [bgColor, setBgColor] = useState("#ffffff");
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [note, setNote] = useState(
    "Happy Valentine's Day!\nI love you like the internet!",
  );
  const [fromName, setFromName] = useState("");
  const [toName, setToName] = useState("");
  const [savedNote, setSavedNote] = useState<string | null>(null);
  const [savedFromName, setSavedFromName] = useState<string | null>(null);
  const [savedToName, setSavedToName] = useState<string | null>(null);
  const [isGallery, setIsGallery] = useState(false);
  const [canvasScale, setCanvasScale] = useState(1);
  const [toast, setToast] = useState<{
    message: string;
    type: "error" | "success";
  } | null>(null);

  const canvasRef = useRef<HTMLDivElement>(null);
  const [draftReady, setDraftReady] = useState(false);
  const [pendingDraft, setPendingDraft] = useState<BouquetDraft | null>(null);
  const [draftStatus, setDraftStatus] = useState("");
  const [undoStack, setUndoStack] = useState<MediaItem[][]>([]);
  const draftKey = `linkbouquet:draft:v1:${slug || "new"}`;
  const checkpoint = () =>
    setUndoStack((previous) => [...previous.slice(-29), items]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled || isViewingShared) return;
      setPendingDraft(readDraft(draftKey));
      setDraftReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [draftKey, isViewingShared]);

  useEffect(() => {
    if (
      !draftReady ||
      pendingDraft ||
      isViewingShared ||
      isLoading ||
      loadError
    )
      return;
    const success = writeDraft(draftKey, {
      version: 1,
      items,
      flowerImage,
      bgColor,
      note,
      fromName,
      toName,
      isGallery,
    });
    // Storage is external state; report unavailable storage rather than claiming a save.
    const timer = setTimeout(
      () =>
        setDraftStatus(
          success
            ? "Draft saved on this device"
            : "Draft could not be saved on this device",
        ),
      0,
    );
    return () => clearTimeout(timer);
  }, [
    draftKey,
    draftReady,
    pendingDraft,
    isViewingShared,
    isLoading,
    loadError,
    items,
    flowerImage,
    bgColor,
    note,
    fromName,
    toName,
    isGallery,
  ]);

  const resumeDraft = () => {
    if (!pendingDraft) return;
    setItems(pendingDraft.items);
    setFlowerImage(pendingDraft.flowerImage as FlowerOption);
    setBgColor(pendingDraft.bgColor);
    setNote(pendingDraft.note);
    setFromName(pendingDraft.fromName);
    setToName(pendingDraft.toName);
    setIsGallery(pendingDraft.isGallery);
    setPendingDraft(null);
  };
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
    let isEditMode = searchParams.get("edit") === "1";
    if (slug) {
      let cancelled = false;
      const load = async () => {
        if (!appSavesEnabled) return loadBouquet(slug);
        if (!danger.player) throw new Error("Cannot connect to App Saves.");
        const opened = await openBouquet(danger.player, slug, danger.savedStateId === slug);
        if (!cancelled) {
          setActiveSave(opened.save);
          setSaveSnapshot(opened.snapshot);
          isEditMode &&= opened.snapshot.permissions.edit;
          writeVersion.current = opened.snapshot.version;
          setIncludeArtwork(opened.snapshot.sharing.exposePreview === true);
        }
        return opened.data;
      };
      load()
        .then((result) => {
          if (cancelled) return;
          if ("error" in result) {
            setLoadError(result.error);
            setIsLoading(false);
            return;
          }
          setItems(result.items);
          setSavedNote(result.note || null);
          setSavedFromName(result.from_name || null);
          setSavedToName(result.to_name || null);
          setBgColor(result.bg_color || "#ffffff");
          // Also set editable note/names if in edit mode
          if (isEditMode) {
            setNote(
              result.note ||
                "Happy Valentine's Day!\nI love you like the internet!",
            );
            setFromName(result.from_name || "");
            setToName(result.to_name || "");
          }
          // Set the flower image based on saved image_url
          const match = FLOWER_OPTIONS.find(
            (opt) => result.image_url === `/${opt}.png`,
          );
          setFlowerImage(match || "flowers");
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
  }, [slug, searchParams, retryKey, danger.player, danger.savedStateId]);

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
      writeVersion.current = snapshot.version;
      setItems(updated.items);
      setSavedNote(updated.note || null);
      setSavedFromName(updated.from_name || null);
      setSavedToName(updated.to_name || null);
      setBgColor(updated.bg_color || "#ffffff");
      setFlowerImage(FLOWER_OPTIONS.find((opt) => updated.image_url === `/${opt}.png`) || "flowers");
    });
  }, [activeSave, isViewingShared]);

  const handleSave = async () => {
    if (isSaving || items.length === 0) return;
    setIsSaving(true);
    setSaveError(null);
    try {
      const legacy = isRunningInAppdropFrame();
      if (!legacy && isGallery && publication.pending) {
        setSaveError("Finish publishing your saved bouquet first.");
        return;
      }
      const secret = crypto.randomUUID();
      const bouquetData = {
        image_url: `/${flowerImage}.png`,
        paths: appSavesEnabled && saveSnapshot ? readArrangement(saveSnapshot).paths : [],
        items,
        note: note.trim() ? note : null,
        bg_color: bgColor,
        from_name: fromName.trim() ? fromName : null,
        to_name: toName.trim() ? toName : null,
        is_gallery: legacy && isGallery,
      };

      if (appSavesEnabled) {
        if (!danger.player?.appSaves.supported) throw new Error("App Saves is unavailable.");
        createRequest.current ??= crypto.randomUUID();
        const previous = activeSave && writeVersion.current !== null
          ? { save: activeSave, version: writeVersion.current } : null;
        const save = await saveArrangement(danger.player, bouquetData, createRequest.current, previous);
        setActiveSave(save);
        const snapshot = await save.read();
        writeVersion.current = snapshot.version;
        setSaveSnapshot(snapshot);
        await setArtwork(save, bouquetData);
        const audience = snapshot.sharing.audience === "public" ? "public" : "unlisted";
        const share = await save.setSharing({
          audience, linkRole: "viewer", publicRole: "viewer",
          showOnProfile: snapshot.sharing.showOnProfile, exposePreview: includeArtwork,
        });
        if (!share.url) throw new Error("The share link could not be created.");
        const shared = await save.read();
        writeVersion.current = shared.version;
        setSaveSnapshot(shared);
        setShareUrl(share.url);
        setSavedPreviewUrl(share.url);
        setSaveError(null);
        setShowNoteModal(false);
        setIsShareUrlCopied(false);
        if (isGallery) {
          const intent = { slug: save.id, secret: "", url: danger.player.shareUrl("save." + save.id),
            viewerId: danger.viewerId, clientMessageId: crypto.randomUUID() };
          setOwnedSave(intent);
          publication.remember(intent);
          setShareUrl(intent.url);
        }
        return;
      }

      const result = await saveBouquet(bouquetData, legacy ? undefined : secret);

      if ("error" in result) {
        setSaveError(result.error);
        setIsSaving(false);
        return;
      }

      const url = `${window.location.origin}?b=${result.slug}`;
      // The frame marker is owned by Appdrop and is available independently of
      // SDK timing. Never replace the iframe while its host is preparing chat.
      const isAppdropEmbedded = isRunningInAppdropFrame();
      const appdropResult = await saveBouquetToAppdrop({
        bgColor,
        flowerImage,
        fromName,
        isGallery,
        items,
        note,
        slug: result.slug,
        toName,
        url,
      }).catch((error) => {
        console.info("appdrop: bouquet output save skipped", error);
      });

      const platformUrl = new URL("/apps/" + listingSlug, playerOrigins[0]);
      platformUrl.searchParams.set("s", result.slug);
      const canonical = danger.player?.state?.listingSlug ? danger.player.shareUrl(result.slug) : platformUrl.href;
      setShareUrl(
        isAppdropEmbedded
          ? (appdropResult?.shareUrl ?? getAppdropBouquetUrl(result.slug))
          : canonical,
      );
      setShowLinkOnly(false);
      setSignInError("");
      setIsShareUrlCopied(false);
      setShowNoteModal(false);
      setIsSaving(false);

      setSavedPreviewUrl(url);
      if (!legacy) {
        try {
          const intent = { slug: result.slug, secret, url: canonical, viewerId: danger.viewerId, clientMessageId: crypto.randomUUID() };
          localStorage.setItem("linkbouquet:owner:" + result.slug, JSON.stringify(intent));
          setOwnedSave(intent);
          if (isGallery) publication.remember(intent);
        } catch {
          setToast({ type: "error", message: "Your link is saved. Browser storage is needed to publish to the gallery." });
        }
      }
    } catch (error) {
      setSaveError(error instanceof Error && appSavesEnabled ? error.message : "Your bouquet hasn’t been saved yet. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  const addItem = (
    type: MediaType,
    mediaId: string,
    label?: string,
    position?: { x: number; y: number },
  ) => {
    checkpoint();
    const newItem: MediaItem = {
      id: createId(),
      type,
      mediaId,
      ...(label ? { label } : {}),
      x: position ? position.x : 30 + Math.random() * 40,
      y: position ? position.y : 30 + Math.random() * 40,
      rotation: 0,
      scale: 0.8,
    };
    setItems((prev) => [...prev, newItem]);
  };

  const canAcceptCanvasDrop = (target: EventTarget | null) => {
    if (
      isViewingShared ||
      showInput ||
      showStyle ||
      showNoteModal ||
      shareUrl ||
      pendingDraft ||
      showModal
    ) {
      return false;
    }
    if (target instanceof Element && target.closest(".curated-sidebar")) {
      return false;
    }
    return Boolean(canvasRef.current);
  };

  const handleEditorDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    const hasLinkPayload =
      Boolean(draggedCuratedRef.current) ||
      event.dataTransfer.types.some((type) =>
        [
          CURATED_DRAG_TYPE,
          "application/json",
          "text/uri-list",
          "text/plain",
        ].includes(type),
      );
    if (!hasLinkPayload) return;

    if (!canAcceptCanvasDrop(event.target)) {
      setIsDraggingOverCanvas(false);
      return;
    }
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    if (!isDraggingOverCanvas) setIsDraggingOverCanvas(true);
  };

  const handleEditorDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    const related = event.relatedTarget as Node | null;
    if (
      !related ||
      !event.currentTarget.contains(related) ||
      (related instanceof Element && related.closest(".curated-sidebar"))
    ) {
      setIsDraggingOverCanvas(false);
    }
  };

  const handleEditorDrop = (event: React.DragEvent<HTMLDivElement>) => {
    setIsDraggingOverCanvas(false);
    const fallback = draggedCuratedRef.current;
    draggedCuratedRef.current = null;
    if (!canAcceptCanvasDrop(event.target) || !canvasRef.current) return;

    const payload = readLinkDrop(event.dataTransfer, fallback);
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
    addItem(payload.type, payload.mediaId, payload.label, { x, y });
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
        sidebarOpen ||
        showNoteModal ||
        shareUrl ||
        pendingDraft ||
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
        !sidebarOpen &&
        !showNoteModal &&
        !shareUrl &&
        !pendingDraft &&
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
      if (event.key !== "Escape" || isSaving || pendingDraft) return;
      setShowModal(null);
      setShowStyle(false);
      setSidebarOpen(false);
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
    sidebarOpen,
    showModal,
    showNoteModal,
    shareUrl,
    pendingDraft,
    isSaving,
    items,
    undoStack,
  ]);

  useDialogViewport(
    Boolean(
      showModal ||
      showInput ||
      showStyle ||
      sidebarOpen ||
      showNoteModal ||
      shareUrl ||
      (pendingDraft && !isLoading),
    ),
  );

  // Focus trap for modals
  useEffect(() => {
    const isModalOpen =
      showModal ||
      showInput ||
      showStyle ||
      sidebarOpen ||
      showNoteModal ||
      shareUrl ||
      (pendingDraft && !isLoading);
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
    sidebarOpen,
    showNoteModal,
    shareUrl,
    pendingDraft,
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
  const recoverable = publication.pending || (appSavesEnabled ? null : ownedSave);
  function openEditor(event: React.MouseEvent<HTMLAnchorElement>) {
    if (!slug || !danger.player?.isInsideDanger) return;
    event.preventDefault();
    void danger.player.openRoot().catch(() => showToast("Could not return to the editor. Please try again.", "error"));
  }
  const openPublication = () => {
    if (!recoverable) return;
    if (!publication.pending) publication.remember(recoverable);
    setSignInError("");
    setShowLinkOnly(false);
    setShareUrl(recoverable.url);
  };
  async function shareLinkOnly() {
    try {
      if (appSavesEnabled && publication.pending && danger.player) {
        const save = await danger.player.appSaves.open(publication.pending.slug);
        const sharing = await save.setSharing({ audience: "unlisted", linkRole: "viewer" });
        if (!sharing.url) throw new Error("Missing share link");
        setShareUrl(sharing.url);
        setSavedPreviewUrl(sharing.url);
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
      await danger.player.signIn();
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
          <Link className="block underline" href="/" onClick={openEditor}>
            Create a bouquet
          </Link>
        </div>
      </main>
    );

  // Loading state
  if (isLoading || (!isViewingShared && !draftReady)) {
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
          <Image
            src="/5.png"
            alt="Flower background"
            fill
            sizes="100vw"
            className="object-contain select-none"
            draggable={false}
            priority
          />
        </div>
      )}
      {/* Canvas area - centered, always maintains 3:4 aspect ratio */}
      <div
        className="bouquet-stage absolute inset-0 flex items-center justify-center overflow-hidden p-4"
        onClick={(e) => {
          if (
            sidebarOpen &&
            !(e.target instanceof Element && e.target.closest("button, [role='button'], a"))
          ) {
            setSidebarOpen(false);
          }
        }}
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
              <Image
                src={`/${flowerImage}.png`}
                alt="Flower bouquet"
                fill
                sizes="(max-width: 768px) 100vw, min(900px, 75vh)"
                className="object-contain select-none"
                draggable={false}
                priority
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
      <Link
        href="/"
        aria-label="Link Bouquet home"
        onClick={openEditor}
        className="bouquet-logo fixed top-3 left-3 sm:top-4 sm:left-4 md:top-6 md:left-6 z-20 cursor-pointer"
      >
        <Image
          src="/logo.png"
          alt="Link Bouquet"
          width={500}
          height={400}
          className="h-24 sm:h-32 md:h-40 lg:h-48 xl:h-56 w-auto"
          style={
            flowerImage === "5"
              ? {
                  filter:
                    "brightness(0) saturate(100%) invert(24%) sepia(95%) saturate(4000%) hue-rotate(355deg) brightness(97%) contrast(95%)",
                }
              : undefined
          }
        />
      </Link>

      {/* Decorative link image */}
      <div className="fixed bottom-0 left-0 z-40 hidden md:block">
        <Image
          src="/link.png"
          alt=""
          width={400}
          height={400}
          className="w-36 h-36 object-contain"
        />
      </div>

      {/* Decorative turtle */}
      <div className="bouquet-turtle fixed top-4 right-4 md:top-6 md:right-6 z-40">
        <Image
          src="/turtle.png"
          alt="Turtle"
          width={150}
          height={150}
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

      {appSavesEnabled && !isViewingShared && !showNoteModal && !shareUrl && danger.player && (
        <BouquetLibrary key={danger.viewerId ?? "guest"} player={danger.player} viewerId={danger.viewerId} />
      )}
      {appSavesEnabled && activeSave && saveSnapshot && danger.player && (isViewingShared || shareUrl) && (
        <BouquetSaveControls save={activeSave} snapshot={saveSnapshot} player={danger.player}
          viewerId={danger.viewerId} publishing={Boolean(publication.pending)} legacyProof={ownedSave?.secret}
          onPublish={() => {
            if (!danger.player) return;
            const intent = { slug: activeSave.id, secret: "", url: danger.player.shareUrl("save." + activeSave.id),
              viewerId: danger.viewerId, clientMessageId: crypto.randomUUID() };
            publication.remember(intent);
            setOwnedSave(intent);
            setShareUrl(intent.url);
            setShowLinkOnly(false);
          }}
          onChange={(next) => {
            setSaveSnapshot(next);
            writeVersion.current = next.version;
          }} />
      )}

      {(sidebarOpen || showStyle) && (
        <button
          type="button"
          tabIndex={-1}
          aria-label="Close panel"
          className="fixed inset-0 z-[45] bg-black/20 backdrop-blur-sm md:hidden"
          onClick={() => { setSidebarOpen(false); setShowStyle(false); }}
        />
      )}

      {/* Left Sidebar with curated media */}
      {!isViewingShared && (
        <div
          className={`curated-sidebar fixed left-0 top-1/2 transition-transform duration-300 ${sidebarOpen ? "is-open z-50" : "z-30"}`}
        >
          <div
            inert={!sidebarOpen}
            role={sidebarOpen ? "dialog" : undefined}
            aria-modal={sidebarOpen || undefined}
            aria-label="Curated links"
            tabIndex={-1}
            className="curated-panel w-[280px] bg-[#E6E6E6]/50 backdrop-blur-md rounded-r-2xl py-4 flex flex-col relative"
          >
            <div className="flex items-center justify-between px-4 pb-3 shrink-0">
              <div>
                <h2 className="font-medium text-black">
                  Inspiration from our friends.
                </h2>
                <p className="text-xs text-black/60 md:hidden">Tap a link to add it.</p>
                <p className="hidden text-xs text-black/60 md:block">Drag onto your bouquet or click to add.</p>
              </div>
              <button onClick={() => setSidebarOpen(false)} aria-label="Close curated links" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-black/5 text-black">
                <X aria-hidden="true" className="h-5 w-5" />
              </button>
            </div>
            {/* Profile pictures rows */}
            <div className="px-4 pb-2">
              {/* First row */}
              <div className="flex justify-between mb-2">
                {CURATED_BUCKETS.slice(0, 5).map((bucket, i) => (
                  <button
                    key={i}
                    onClick={() => setSelectedBucket(i)}
                    aria-pressed={selectedBucket === i}
                    className={`min-h-11 min-w-11 flex items-center justify-center rounded-full transition-all ${selectedBucket === i ? "scale-110" : "opacity-60 hover:opacity-100"}`}
                  >
                    <Image
                      src={bucket.pfp}
                      alt={bucket.name}
                      width={40}
                      height={40}
                      className="w-10 h-10 rounded-full object-cover"
                    />
                  </button>
                ))}
              </div>
              {/* Second row */}
              {CURATED_BUCKETS.length > 5 && (
                <div className="flex justify-start gap-[calc((100%-200px)/4)]">
                  {CURATED_BUCKETS.slice(5).map((bucket, i) => (
                    <button
                      key={i + 5}
                      onClick={() => setSelectedBucket(i + 5)}
                      aria-pressed={selectedBucket === i + 5}
                      className={`min-h-11 min-w-11 flex items-center justify-center rounded-full transition-all ${selectedBucket === i + 5 ? "scale-110" : "opacity-60 hover:opacity-100"}`}
                    >
                      <Image
                        src={bucket.pfp}
                        alt={bucket.name}
                        width={40}
                        height={40}
                        className="w-10 h-10 rounded-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>
            {/* Media items for selected bucket */}
            <div className="curated-list min-h-0 px-4 pt-2 flex flex-col space-y-2 max-h-[460px] overflow-y-auto overscroll-contain">
              {CURATED_BUCKETS[selectedBucket].media.map((media, index) => (
                <button
                  type="button"
                  key={index}
                  draggable
                  onDragStart={(e) => {
                    const payload: CuratedDragPayload = {
                      type: media.type,
                      mediaId: media.mediaId,
                      label: media.label,
                    };
                    draggedCuratedRef.current = payload;
                    const serialized = JSON.stringify(payload);
                    e.dataTransfer.effectAllowed = "copy";
                    e.dataTransfer.setData(CURATED_DRAG_TYPE, serialized);
                    e.dataTransfer.setData("application/json", serialized);
                  }}
                  onDragEnd={() => {
                    draggedCuratedRef.current = null;
                    setIsDraggingOverCanvas(false);
                  }}
                  onClick={() => {
                    addItem(media.type, media.mediaId, media.label);
                    setSidebarOpen(false);
                  }}
                  className="w-full p-3 bg-white hover:bg-white/90 rounded-lg transition-colors text-left flex items-center gap-3 cursor-grab active:cursor-grabbing"
                >
                  {media.type === "youtube" && (
                    <div className="w-10 h-10 bg-[#FF0000] rounded flex items-center justify-center flex-shrink-0">
                      <svg
                        className="w-5 h-5 text-white"
                        fill="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                      </svg>
                    </div>
                  )}
                  {media.type === "spotify" && (
                    <div className="w-10 h-10 bg-[#1DB954] rounded flex items-center justify-center flex-shrink-0">
                      <svg
                        className="w-5 h-5 text-white"
                        fill="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" />
                      </svg>
                    </div>
                  )}
                  {media.type === "substack" && (
                    <div className="w-10 h-10 bg-[#FF6719] rounded flex items-center justify-center flex-shrink-0">
                      <svg
                        className="w-5 h-5 text-white"
                        fill="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path d="M22.539 8.242H1.46V5.406h21.08v2.836zM1.46 10.812V24L12 18.11 22.54 24V10.812H1.46zM22.54 0H1.46v2.836h21.08V0z" />
                      </svg>
                    </div>
                  )}
                  {media.type === "letterboxd" && (
                    <div className="w-10 h-10 bg-[#00e054] rounded flex items-center justify-center flex-shrink-0">
                      <svg
                        className="w-5 h-5 text-[#14181c]"
                        fill="currentColor"
                        viewBox="0 0 500 500"
                      >
                        <path d="M250 0C111.93 0 0 111.93 0 250s111.93 250 250 250 250-111.93 250-250S388.07 0 250 0zm0 472.73C128.52 472.73 27.27 371.48 27.27 250S128.52 27.27 250 27.27 472.73 128.52 472.73 250 371.48 472.73 250 472.73z" />
                        <circle cx="250" cy="250" r="110" />
                      </svg>
                    </div>
                  )}
                  {media.type === "instagram" && (
                    <div className="w-10 h-10 rounded flex items-center justify-center flex-shrink-0 bg-gradient-to-tr from-[#f58529] via-[#dd2a7b] to-[#8134af]">
                      <svg
                        className="w-5 h-5 text-white"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        viewBox="0 0 24 24"
                      >
                        <rect x="3" y="3" width="18" height="18" rx="5" />
                        <circle cx="12" cy="12" r="4" />
                        <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
                      </svg>
                    </div>
                  )}
                  {media.type === "twitter" && (
                    <div className="w-10 h-10 bg-black rounded flex items-center justify-center flex-shrink-0">
                      <svg
                        className="w-4 h-4 text-white"
                        fill="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z" />
                      </svg>
                    </div>
                  )}
                  {media.type === "link" && (
                    <div className="w-10 h-10 bg-gray-500 rounded flex items-center justify-center flex-shrink-0">
                      <svg
                        className="w-5 h-5 text-white"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
                        />
                      </svg>
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <span className="text-black text-sm font-medium truncate block">
                      {media.label}
                    </span>
                    <span className="text-black/50 text-xs capitalize">
                      {media.type}
                    </span>
                  </div>
                </button>
              ))}
              {CURATED_BUCKETS[selectedBucket].media.length === 0 && (
                <p className="text-black/50 text-sm text-center py-4">
                  No links yet
                </p>
              )}
              {CURATED_BUCKETS[selectedBucket].media.length > 0 && (
                <p className="text-black/50 text-xs text-center pt-4 italic">
                  Curated by{" "}
                  <a
                    href={CURATED_BUCKETS[selectedBucket].link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline"
                  >
                    {CURATED_BUCKETS[selectedBucket].name}
                  </a>
                </p>
              )}
            </div>
          </div>
          {/* Toggle button */}
          <button
            onClick={() => { setShowStyle(false); setSidebarOpen(!sidebarOpen); }}
            aria-label={
              sidebarOpen ? "Close curated links" : "Try a curated link"
            }
            aria-expanded={sidebarOpen}
            className="hidden md:flex absolute top-1/2 -translate-y-1/2 -right-10 w-10 h-20 bg-[#E6E6E6]/50 backdrop-blur-md rounded-r-lg flex items-center justify-center text-black/50 hover:text-black transition-colors focus-visible:ring-2 focus-visible:ring-black"
          >
            <svg
              className={`w-5 h-5 transition-transform ${sidebarOpen ? "" : "rotate-180"}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 19l-7-7 7-7"
              />
            </svg>
          </button>
        </div>
      )}

      {/* Bottom toolbar - only show when editing */}
      {!isViewingShared && !shareUrl && (
        <div className={`editor-toolbar fixed bottom-6 left-4 right-4 md:left-auto md:right-6 flex justify-between md:justify-start gap-3 md:flex-col md:w-40 ${showStyle ? "z-50" : "z-40"}`}>
          <div className="mobile-tools flex items-center gap-2 md:hidden">
            <button onClick={() => { setSidebarOpen(false); setShowStyle(!showStyle); }} aria-expanded={showStyle} aria-controls="bouquet-style" className="mobile-tool">
              <Flower2 aria-hidden="true" className="h-4 w-4" /> Style
            </button>
            <button onClick={() => { setShowStyle(false); setSidebarOpen(true); }} aria-expanded={sidebarOpen} className="mobile-tool">
              <Sparkles aria-hidden="true" className="h-4 w-4" /> Curated links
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
                  <Image
                    src={`/${option}.png`}
                    alt={`Flower ${option}`}
                    width={80}
                    height={80}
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

          {/* Right column on mobile / Bottom on desktop: Add Link + Save & Share */}
          <div className="editor-actions flex gap-2 md:flex-col md:gap-3 w-full md:flex-none justify-end md:justify-start">
            {/* Add link button */}
            <button
              onClick={openLinkInput}
              aria-label="Add a link to your bouquet"
              className="h-12 w-full rounded-lg bg-[#E6E6E6]/50 backdrop-blur-md transition-all flex items-center justify-center text-black cursor-pointer focus:outline-none focus:ring-2 focus:ring-black/30"
            >
              <Plus aria-hidden="true" className="h-4 w-4 mr-2" /><span className="font-medium text-sm md:text-base">Add Link</span>
            </button>

            {/* Save button */}
            <button
              onClick={() => {
                setSaveError(null);
                setShowStyle(false);
                setSidebarOpen(false);
                setShowNoteModal(true);
              }}
              disabled={items.length === 0}
              aria-label="Save and share your bouquet"
              className="h-12 w-full rounded-lg bg-[#DB234F] hover:bg-[#B81D42] transition-all flex items-center justify-center text-white disabled:opacity-50 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#DB234F]/50"
            >
              <span className="font-medium text-sm md:text-base">
                Save & Share ⚘
              </span>
            </button>
          </div>
        </div>
      )}

      {!isViewingShared && !pendingDraft && (
        <p className="sr-only" role="status">
          {draftStatus}
        </p>
      )}
      {pendingDraft && !isViewingShared && (
        <div
          role="dialog"
          tabIndex={-1}
          aria-modal="true"
          aria-labelledby="resume-title"
          className="dialog-viewport fixed inset-0 z-50 flex items-center justify-center bg-black/20 backdrop-blur-sm p-4"
        >
          <div className="dialog-panel overflow-y-auto rounded-2xl bg-white p-6 max-w-sm text-black shadow-xl">
            <h2 id="resume-title" className="text-xl font-medium">
              Your bouquet is still here
            </h2>
            <p className="my-4 text-sm text-black/60">
              Pick up your saved draft with {pendingDraft.items.length}{" "}
              {pendingDraft.items.length === 1 ? "link" : "links"}, or start
              fresh.
            </p>
            <button
              className="rounded-lg bg-[#DB234F] px-5 py-3 text-white"
              onClick={resumeDraft}
            >
              Resume draft
            </button>
            <button
              className="ml-3 underline text-sm"
              onClick={() => setPendingDraft(null)}
            >
              Start fresh
            </button>
          </div>
        </div>
      )}

      {/* Note Modal for Save */}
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
              <h2 id="save-modal-title" className="mb-4 text-xl font-medium">Add a note</h2>
              <div className="mb-3 grid grid-cols-2 gap-3">
                <label className="grid gap-1 text-sm text-black/65">
                  From
                  <input maxLength={200} value={fromName} onChange={(e) => setFromName(e.target.value)}
                    className="min-w-0 rounded-lg bg-black/5 px-3 py-2.5 text-base text-black" />
                </label>
                <label className="grid gap-1 text-sm text-black/65">
                  To
                  <input maxLength={200} value={toName} onChange={(e) => setToName(e.target.value)}
                    className="min-w-0 rounded-lg bg-black/5 px-3 py-2.5 text-base text-black" />
                </label>
              </div>
              <textarea aria-label="Personal note" maxLength={10000} value={note}
                onChange={(e) => setNote(e.target.value)} rows={2}
                className="block min-h-20 w-full resize-y rounded-lg bg-black/5 px-3 py-2.5 text-base leading-snug" />
              <label className="mt-3 flex min-h-11 cursor-pointer items-center justify-between border-t border-black/10 pt-2">
                <span>Show in gallery</span>
                <input type="checkbox" checked={isGallery} onChange={(e) => setIsGallery(e.target.checked)} className="peer sr-only" />
                <span aria-hidden="true" className="flex h-6 w-10 items-center rounded-full bg-black/20 p-0.5 transition-colors peer-checked:bg-[#DB234F] peer-focus-visible:outline-2">
                  <span className={`h-5 w-5 rounded-full bg-white shadow transition-transform ${isGallery ? "translate-x-4" : ""}`} />
                </span>
              </label>
              {appSavesEnabled && (
                <label className="flex items-center gap-2 py-2 text-sm text-black/65">
                  <input type="checkbox" checked={includeArtwork} onChange={(e) => setIncludeArtwork(e.target.checked)} />
                  Show artwork in link previews. Other services may keep a copy.
                </label>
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
                onClick={handleSave}
                disabled={isSaving}
                className="flex-1 px-4 py-3 bg-[#DB234F] backdrop-blur-md text-white rounded-lg transition-colors font-medium disabled:opacity-50 cursor-pointer"
              >
                {isSaving ? "Saving..." : "Save & Share ⚘"}
              </button>
            </div>
          </div>
        </div>
      )}

      {!shareUrl && recoverable && recoverable.slug !== publication.publishedSlug &&
          (!slug || recoverable.slug === slug || recoverable.slug === activeSave?.id) && (
        <button className="fixed bottom-4 left-1/2 z-[70] max-w-[90vw] -translate-x-1/2 rounded-lg bg-white px-4 py-3 shadow" onClick={openPublication}>
          Publish bouquet
        </button>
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
                {publishStep ? "Publish your bouquet" : isRunningInAppdropFrame() ? "Saved and ready to share in chat" : "Your bouquet is ready"}
              </h2>
              <button type="button" onClick={() => setShareUrl(null)} aria-label="Close share dialog"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-black/5 text-black/60 hover:bg-black/10">
                <X aria-hidden="true" className="h-5 w-5" />
              </button>
            </div>
            {publishStep ? (
              <div className="grid gap-4">
                <p role="status" className="text-base leading-snug text-black/65">
                  {publication.error || signInError || (appSavesEnabled && danger.viewerId ? "Attach this save to your account and post its link in the app discussion to publish it." : danger.viewerId ? "Publishing your bouquet…" : "Sign in to add your bouquet to the gallery and discussion.")}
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
                ) : appSavesEnabled && !publication.error ? (
                  <button className="rounded-lg bg-[#DB234F] px-4 py-3 text-white" onClick={() => void publication.retry()}>
                    Claim and publish bouquet
                  </button>
                ) : publication.error && (
                  <div className="grid gap-2">
                    <button className="rounded-lg bg-[#DB234F] px-4 py-3 text-white" onClick={() => void publication.retry()}>Retry publication</button>
                    <button className="rounded-lg bg-black/5 px-4 py-3" onClick={appSavesEnabled ? shareLinkOnly : () => setShowLinkOnly(true)}>Share the link</button>
                  </div>
                )}
              </div>
            ) : (<>
            <div className="flex gap-2">
              <input
                type="text"
                value={shareUrl}
                readOnly
                aria-label="Bouquet share link"
                onFocus={(event) => event.currentTarget.select()}
                className="min-w-0 flex-1 rounded-lg bg-black/5 px-3 py-3 text-sm text-black/70 focus:outline-none focus:ring-2 focus:ring-black/10"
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
                        title: "Link Bouquet",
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
                href={appSavesEnabled ? shareUrl : savedPreviewUrl || shareUrl}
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
          isLink={(value) => parseUrl(value) !== null}
          onAdd={(type, mediaId, label) => {
            addItem(type, mediaId, label);
            setShowInput(false);
          }}
          onSubmitUrl={handleUrlSubmit}
          onError={showToast}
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
