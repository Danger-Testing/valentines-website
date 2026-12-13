import { Minus, Plus, RotateCcw } from "lucide-react";
import { theme } from "@/lib/theme";
import type { AppSaveCard } from "@dangertesting/sdk";
import { useDangerPlayer, type Player } from "@/lib/use-danger-player";
import { useEffect, useMemo, useRef, useState } from "react";
import { PanZoomGesture, type Camera } from "@/lib/pointer-gestures";
type Point = { x: number; y: number; rotation: number };

const INITIAL_CAMERA: Camera = { x: 0, y: 0, zoom: 0.32 };
const PETAL_ARMS = 8;
const INNER_BLOSSOM = 64;
const TILE_WIDTH = 68;
const TILE_HEIGHT = 48;

function flowerPosition(index: number, total: number): Point {
  if (index < INNER_BLOSSOM) {
    const ring = Math.floor(index / 16);
    const angle = index * 2.399;
    const radius = 30 + ring * 44;
    return {
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
      rotation: (angle * 180) / Math.PI + 90 + Math.sin(index * 4.71) * 8,
    };
  }

  const petalIndex = index - INNER_BLOSSOM;
  const arm = petalIndex % PETAL_ARMS;
  const step = Math.floor(petalIndex / PETAL_ARMS);
  const perArm = Math.ceil(Math.max(1, total - INNER_BLOSSOM) / PETAL_ARMS);
  const progress = perArm <= 1 ? 0 : step / (perArm - 1);
  const petalAngle = (arm / PETAL_ARMS) * Math.PI * 2;
  const curl = (arm % 2 === 0 ? 1 : -1) * Math.sin(progress * Math.PI) * 0.23;
  const angle = petalAngle + curl + Math.sin(index * 17.31) * 0.018;
  const radius =
    64 + Math.pow(progress, 0.76) * Math.max(820, Math.sqrt(total) * 14);
  const spread =
    Math.sin(progress * Math.PI) * 62 + Math.sin(index * 9.17) * 12;
  const normalAngle = angle + Math.PI / 2;

  return {
    x: Math.cos(angle) * radius + Math.cos(normalAngle) * spread,
    y: Math.sin(angle) * radius + Math.sin(normalAngle) * spread,
    rotation: Math.sin(index * 4.71) * 10 + (angle * 180) / Math.PI + 90,
  };
}

function LoadingFallback() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-white text-black">
      <p className="text-sm text-black/45">Gathering the bouquets…</p>
    </main>
  );
}

function PreviewTile({
  bouquet,
  point,
}: {
  bouquet: AppSaveCard;
  point: Point;
}) {
  return (
    <div
      className="group bouquet-preview absolute"
      style={{
        width: TILE_WIDTH,
        height: TILE_HEIGHT,
        left: `calc(50% + ${point.x}px)`,
        top: `calc(50% + ${point.y}px)`,
        transform: `translate(-50%, -50%) rotate(${point.rotation}deg)`,
      }}
    >
      <a
        href={"/?save=" + encodeURIComponent("save." + bouquet.id)}
        aria-label={`Open ${bouquet.title || "bouquet"}`}
        className="absolute inset-0 block overflow-hidden border border-black/[0.12] bg-white shadow-[0_5px_16px_rgba(0,0,0,0.07)] transition-[box-shadow,filter] duration-200 group-hover:z-50 group-hover:shadow-[0_9px_26px_rgba(0,0,0,0.16)] focus-visible:z-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-black"
      >
        <img
          src={bouquet.previewUrl || theme.artwork[0].src}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          loading="lazy"
          decoding="async"
        />
      </a>
    </div>
  );
}

export default function GalleryClient() {
  const { client: player, phase, retry } = useDangerPlayer();
  if (phase === "failed" || (player && !player.saves.supported)) return (
    <main className="bg-white p-6" role="alert">App Saves could not connect. <button onClick={retry}>Try again</button></main>
  );
  if (!player) return <LoadingFallback />;
  return <Gallery player={player} />;
}

async function galleryPage(player: Player, cursor?: string) {
  try {
    const page = await player.saves.listPublic({ kind: "bouquet", cursor });
    return {
      bouquets: page.items,
      hasMore: page.nextCursor !== null, nextCursor: page.nextCursor,
    };
  } catch {
    return { error: "The gallery couldn’t be loaded. Please try again.", nextCursor: null };
  }
}

function Gallery({ player }: { player: Player }) {
  const cursor = useRef<string | null>(null);
  const [bouquets, setBouquets] = useState<AppSaveCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const [camera, setCamera] = useState<Camera>(INITIAL_CAMERA);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const canvasRef = useRef<HTMLDivElement>(null);
  const gestureRef = useRef(new PanZoomGesture());
  const suppressClickRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    galleryPage(player).then((result) => {
      if (cancelled) return;
      cursor.current = result.nextCursor;
      if (result.error !== undefined) setError(result.error);
      else {
        setBouquets(result.bouquets);
        setHasMore(result.hasMore);
      }
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [retryKey, player]);

  useEffect(() => {
    const element = canvasRef.current;
    if (!element) return;
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect) setViewport({ width: rect.width, height: rect.height });
    });
    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, [loading]);

  const points = useMemo(
    () => bouquets.map((_, index) => flowerPosition(index, bouquets.length)),
    [bouquets],
  );

  const visible = useMemo(() => {
    if (!viewport.width || !viewport.height) return [];
    const padding = 180 / camera.zoom;
    const halfWidth = viewport.width / 2 / camera.zoom + padding;
    const halfHeight = viewport.height / 2 / camera.zoom + padding;
    return bouquets
      .map((bouquet, index) => ({ bouquet, point: points[index], index }))
      .filter(
        ({ point }) =>
          point.x > -halfWidth - camera.x &&
          point.x < halfWidth - camera.x &&
          point.y > -halfHeight - camera.y &&
          point.y < halfHeight - camera.y,
      );
  }, [bouquets, camera, points, viewport]);

  const renderedBouquets =
    viewport.width > 0 && viewport.height > 0
      ? visible
      : bouquets
          .slice(0, Math.min(120, bouquets.length))
          .map((bouquet, index) => ({
            bouquet,
            point: points[index],
            index,
          }));

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (
      event.button !== 0 ||
      (event.target instanceof Element && event.target.closest("button"))
    )
      return;
    if (!gestureRef.current.active) suppressClickRef.current = false;
    const rect = event.currentTarget.getBoundingClientRect();
    gestureRef.current.begin(event, camera, {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    });
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const next = gestureRef.current.move(event);
    if (!next) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    suppressClickRef.current = true;
    setCamera(next);
  };

  const stopDragging = (event: React.PointerEvent<HTMLDivElement>) => {
    if (gestureRef.current.end(event.pointerId))
      suppressClickRef.current = true;
    if (event.type === "pointercancel") {
      gestureRef.current.cancel();
      suppressClickRef.current = true;
    }
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
  };

  useEffect(() => {
    const element = canvasRef.current;
    if (!element) return;
    const handleWheel = (event: WheelEvent) => {
      if (event.ctrlKey || event.metaKey) return; // Keep browser pinch/zoom available.
      event.preventDefault();
      const rect = element.getBoundingClientRect();
      const cursorX = event.clientX - rect.left - rect.width / 2;
      const cursorY = event.clientY - rect.top - rect.height / 2;
      setCamera((previous) => {
        const zoom = Math.min(
          2.4,
          Math.max(0.16, previous.zoom * Math.exp(-event.deltaY * 0.001)),
        );
        return {
          zoom,
          x: previous.x + cursorX * (1 / zoom - 1 / previous.zoom),
          y: previous.y + cursorY * (1 / zoom - 1 / previous.zoom),
        };
      });
    };
    element.addEventListener("wheel", handleWheel, { passive: false });
    return () => element.removeEventListener("wheel", handleWheel);
  }, [loading]);

  const zoomBy = (factor: number) => {
    setCamera((previous) => ({
      ...previous,
      zoom: Math.min(2.4, Math.max(0.16, previous.zoom * factor)),
    }));
  };

  const loadMore = async () => {
    if (loadingMore) return;
    setLoadingMore(true);
    setError(null);
    const result = await galleryPage(player, cursor.current ?? undefined);
    if (result.error !== undefined) setError(result.error);
    else {
      cursor.current = result.nextCursor;
      setBouquets((previous) => [...previous, ...result.bouquets]);
      setHasMore(result.hasMore);
    }
    setLoadingMore(false);
  };

  if (loading) return <LoadingFallback />;

  return (
    <main className="bouquet-gallery relative h-dvh w-screen overflow-hidden bg-white text-black">
      <div
        ref={canvasRef}
        className="absolute inset-0 cursor-grab touch-none select-none active:cursor-grabbing"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={stopDragging}
        onPointerCancel={stopDragging}
        onLostPointerCapture={stopDragging}
        onClickCapture={(event) => {
          if (suppressClickRef.current && event.detail !== 0) {
            event.preventDefault();
            event.stopPropagation();
          }
        }}
        onDragStart={(event) => event.preventDefault()}
      >
        <div
          className="absolute inset-0 origin-center"
          style={{
            transform: `translate(${camera.x * camera.zoom}px, ${camera.y * camera.zoom}px) scale(${camera.zoom})`,
          }}
        >
          <div className="pointer-events-none absolute left-1/2 top-[calc(50%+42px)] z-0 h-[1500px] w-[3px] -translate-x-1/2 bg-[#dfe7dc]/70 shadow-[0_0_8px_rgba(80,100,70,0.08)]" />
          <div
            className="pointer-events-none absolute left-[calc(50%-72px)] top-[calc(50%+430px)] z-0 h-8 w-36 -rotate-[24deg] border-t-2 border-[#dfe7dc]/70"
            style={{ borderRadius: "50% 0 0 0" }}
          />
          <div
            className="pointer-events-none absolute left-[calc(50%-64px)] top-[calc(50%+690px)] z-0 h-8 w-32 rotate-[26deg] border-t-2 border-[#dfe7dc]/70"
            style={{ borderRadius: "0 50% 0 0" }}
          />
          {renderedBouquets.map(({ bouquet, point }) => (
            <PreviewTile
              key={bouquet.id}
              bouquet={bouquet}
              point={point}
            />
          ))}
        </div>
      </div>
      {!bouquets.length && !loading && (
        <div className="absolute inset-0 flex items-center justify-center p-6 pointer-events-none">
          <div
            className="max-w-sm text-center space-y-4 bg-white/95 p-6 rounded-xl pointer-events-auto"
            role={error ? "alert" : "status"}
          >
            <h1 className="text-xl font-medium">
              {error
                ? "The gallery couldn’t be loaded"
                : theme.galleryEmpty}
            </h1>
            <p className="text-sm text-black/60">
              {error
                ? "Please try again in a moment."
                : "Open Share on your bouquet and choose Publish to Gallery."}
            </p>
            {error && (
              <button
                className="rounded-lg bg-black text-white px-5 py-3"
                onClick={() => {
                  setError(null);
                  setLoading(true);
                  setRetryKey((key) => key + 1);
                }}
              >
                Try again
              </button>
            )}
            <a href="/" className="block underline text-sm">
              {theme.create}
            </a>
          </div>
        </div>
      )}

      <div className="gallery-heading pointer-events-none absolute left-5 top-5 z-10 flex items-center gap-3 text-[11px] tracking-[0.16em] text-black/45 uppercase">
        <a
          href="/"
          className="pointer-events-auto text-black/70 transition-colors hover:text-black"
        >
          {theme.title}
        </a>
        <span aria-hidden="true">·</span>
        <span>{theme.galleryControls ? `${bouquets.length.toLocaleString()} shared` : bouquets.length === 1 ? "1 bouquet loaded" : `${bouquets.length.toLocaleString()} bouquets loaded`}</span>
      </div>
      {theme.galleryControls && bouquets.length > 0 && (
        <div className="fixed bottom-16 sm:bottom-5 right-4 sm:right-5 z-10 flex items-center gap-1 rounded-full bg-white/85 p-1 shadow-xs ring-1 ring-black/10 backdrop-blur-md">
          <button
            type="button"
            onClick={() => zoomBy(1 / 1.35)}
            aria-label="Zoom out"
            className="flex h-9 w-9 items-center justify-center rounded-full text-black/70 hover:bg-black/5 hover:text-black cursor-pointer"
          >
            <Minus aria-hidden="true" className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setCamera(INITIAL_CAMERA)}
            aria-label="Reset view"
            className="flex h-9 w-9 items-center justify-center rounded-full text-black/70 hover:bg-black/5 hover:text-black cursor-pointer"
          >
            <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => zoomBy(1.35)}
            aria-label="Zoom in"
            className="flex h-9 w-9 items-center justify-center rounded-full text-black/70 hover:bg-black/5 hover:text-black cursor-pointer"
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="pointer-events-none absolute bottom-5 inset-x-4 z-10 flex flex-wrap items-center justify-center gap-2 text-sm">
        {error && bouquets.length > 0 && (
          <p role="alert" className="w-full text-center bg-white p-2">
            More bouquets couldn’t be loaded. Try again below.
          </p>
        )}
        {hasMore && bouquets.length > 0 && (
          <button
            disabled={loadingMore}
            onClick={loadMore}
            className="pointer-events-auto text-[11px] tracking-[0.16em] uppercase text-black/60 underline underline-offset-4 px-4 py-3 disabled:opacity-50"
          >
            {loadingMore ? "Loading…" : "Load more"}
          </button>
        )}
      </div>
    </main>
  );
}
