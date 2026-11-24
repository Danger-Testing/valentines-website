/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowUpRight, Link2, Search } from "lucide-react";
import type { MediaType } from "@/lib/supabase";
import type { SearchResult, SearchSource } from "@/lib/search";
import {
  LetterboxdIcon,
  SpotifyIcon,
  XIcon,
  YouTubeIcon,
} from "./icons";

type Source = {
  id: SearchSource;
  label: string;
  iconColor: string;
  icon: ReactNode;
  externalSearch?: (query: string) => string;
};

const SOURCES: Record<SearchSource, Source> = {
  youtube: {
    id: "youtube",
    label: "YouTube",
    iconColor: "text-[#e40027]",
    icon: <YouTubeIcon className="size-4" />,
    externalSearch: (query) =>
      `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`,
  },
  spotify: {
    id: "spotify",
    label: "Spotify",
    iconColor: "text-[#15803d]",
    icon: <SpotifyIcon className="size-4" />,
    externalSearch: (query) =>
      `https://open.spotify.com/search/${encodeURIComponent(query)}`,
  },
  twitter: {
    id: "twitter",
    label: "X",
    iconColor: "text-black",
    icon: <XIcon className="size-4" />,
    externalSearch: (query) =>
      `https://x.com/search?q=${encodeURIComponent(query)}`,
  },
  letterboxd: {
    id: "letterboxd",
    label: "Letterboxd",
    iconColor: "text-black",
    icon: <LetterboxdIcon className="size-4" />,
    externalSearch: (query) =>
      `https://letterboxd.com/search/${encodeURIComponent(query)}/`,
  },
};

// Result thumbnails keep each service's shape: poster, video frame, avatar, cover
const THUMBNAIL_STYLE: Partial<Record<MediaType, string>> = {
  letterboxd: "w-8 h-12 rounded",
  youtube: "w-16 h-9 rounded",
  twitter: "w-10 h-10 rounded-full",
};

type Found = { key: string; results: SearchResult[]; error: string | null };

// The same field accepts links and searches the selected service.
export function AddLinkDrawer({
  isLink,
  onAdd,
  onSubmitUrl,
  onError,
  onClose,
}: {
  isLink: (value: string) => boolean;
  onAdd: (type: MediaType, mediaId: string, label: string) => void;
  onSubmitUrl: (url: string) => boolean;
  onError: (message: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [sourceId, setSourceId] = useState<SearchSource>("youtube");
  const [found, setFound] = useState<Found | null>(null);
  const [inputError, setInputError] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const drawerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const source = SOURCES[sourceId];
  const trimmed = query.trim();
  // An incomplete HTTP address still stays in link mode for validation.
  const isUrl = /^https?:\/\//i.test(trimmed) || isLink(trimmed);
  const searchKey =
    !isUrl && trimmed.length >= 2 ? `${sourceId}:${trimmed}` : null;
  // Results only count while they match what is typed right now
  const current = found?.key === searchKey ? found : null;
  const externalSearchUrl =
    current && (current.error || current.results.length === 0)
      ? source.externalSearch?.(trimmed)
      : undefined;

  useEffect(() => {
    // Keep validation beside the field visible in a short keyboard viewport.
    if (inputError && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [inputError]);

  useEffect(() => {
    if (!searchKey) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/search?source=${sourceId}&q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal },
        );
        const data = await response.json();
        if (controller.signal.aborted) return;
        setFound({
          key: searchKey,
          results: response.ok ? (data.results ?? []) : [],
          error: response.ok ? null : (data.error ?? "Search failed"),
        });
      } catch {
        if (controller.signal.aborted) return;
        setFound({ key: searchKey, results: [], error: "Search failed" });
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchKey, sourceId, trimmed]);

  const pick = async (result: SearchResult) => {
    if (isAdding) return;
    let mediaId = result.mediaId;

    if (result.resolve) {
      setIsAdding(true);
      try {
        const response = await fetch(
          `/api/search?source=${result.type}&resolve=${encodeURIComponent(result.resolve)}`,
        );
        const data = await response.json();
        if (!response.ok || !data.mediaId) throw new Error("Not found");
        mediaId = data.mediaId;
      } catch {
        setIsAdding(false);
        onError(`Could not find "${result.title}" on Letterboxd`);
        return;
      }
    }

    inputRef.current?.blur();
    onAdd(result.type, mediaId, result.title);
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!isUrl) {
      drawerRef.current?.focus({ preventScroll: true });
    } else if (onSubmitUrl(trimmed)) {
      inputRef.current?.blur();
    } else {
      setInputError("Please enter a domain or link, like example.com");
      inputRef.current?.focus({ preventScroll: true });
    }
  };

  return (
    <div
      ref={drawerRef}
      role="dialog"
      tabIndex={-1}
      aria-modal="true"
      aria-labelledby="url-modal-title"
      className="dialog-viewport dialog-drawer fixed inset-0 z-50 flex items-end justify-center bg-black/20 backdrop-blur-xs"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        className="dialog-panel flex flex-col rounded-t-2xl border-t border-white/60 bg-white/92 shadow-2xl backdrop-blur-xl w-full max-w-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          ref={scrollRef}
          className="dialog-scroll min-h-0 overflow-y-auto overscroll-contain px-6 pt-5"
        >
          {/* Drawer handle */}
          <div className="flex justify-center mb-4">
            <div className="w-12 h-1.5 bg-black/20 rounded-full" />
          </div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 id="url-modal-title" className="font-medium text-black">
              Add a link
            </h2>
          </div>

          <div className="flex items-center gap-2 w-full px-3.5 rounded-xl bg-black/[0.07] focus-within:ring-2 focus-within:ring-[#DB234F]/35 mb-3">
            {isUrl ? (
              <Link2 className="w-4 h-4 text-black/45 shrink-0" aria-hidden="true" />
            ) : (
              <Search className="w-4 h-4 text-black/45 shrink-0" aria-hidden="true" />
            )}
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setInputError(null);
              }}
              inputMode={isUrl ? "url" : "search"}
              enterKeyHint="done"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              autoComplete="off"
              aria-label="Search or paste a link"
              aria-invalid={Boolean(inputError)}
              aria-describedby={inputError ? "link-input-error" : undefined}
              placeholder="Search or paste a link…"
              className="w-full py-3 bg-transparent border-none text-black placeholder:text-black/45 focus:outline-none min-w-0"
              autoFocus
            />
          </div>

          {!isUrl && (
            <div
              role="group"
              aria-label="Search services"
              className="mb-3 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_2.75rem_2.75rem] gap-2 sm:grid-cols-4"
            >
              {Object.values(SOURCES).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setSourceId(s.id);
                    inputRef.current?.focus({ preventScroll: true });
                  }}
                  aria-label={`Search ${s.label}`}
                  aria-pressed={sourceId === s.id}
                  title={`Search ${s.label}`}
                  className={`flex h-11 items-center justify-center gap-1.5 rounded-lg text-xs font-medium text-black cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-black/40 ${
                    sourceId === s.id
                      ? "bg-black/12 ring-1 ring-inset ring-black/25"
                      : "bg-black/[0.05] hover:bg-black/10"
                  }`}
                >
                  <span aria-hidden="true" className={`shrink-0 ${s.iconColor}`}>{s.icon}</span>
                  <span className={s.id === "twitter" || s.id === "letterboxd" ? "hidden sm:inline" : undefined}>
                    {s.label}
                  </span>
                </button>
              ))}
            </div>
          )}

          {inputError && (
            <p
              id="link-input-error"
              role="alert"
              className="mb-4 text-sm text-red-800"
            >
              {inputError}
            </p>
          )}

          {searchKey && (
            <div
              aria-live="polite"
              className="flex flex-col gap-2 mb-4 max-h-[min(264px,36dvh)] overflow-y-auto overscroll-contain"
            >
              {!current ? (
                <p className="text-black/60 text-sm">Searching {source.label}…</p>
              ) : current.error ? (
                <p className="text-black/60 text-sm">
                  {externalSearchUrl ? `${source.label} search is unavailable here.` : current.error}
                </p>
              ) : current.results.length === 0 ? (
                <p className="text-black/60 text-sm">No results on {source.label}.</p>
              ) : null}
              {externalSearchUrl && (
                <div className="rounded-lg bg-white p-3 text-sm text-black ring-1 ring-black/5">
                  <a
                    href={externalSearchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium underline underline-offset-2"
                  >
                    Search on {source.label}
                    <ArrowUpRight className="size-4" aria-hidden="true" />
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                  <p className="mt-1 text-black/60">Copy the link and paste it here.</p>
                </div>
              )}
              {current?.results.map((result) => (
                <button
                  key={result.mediaId}
                  type="button"
                  onClick={() => pick(result)}
                  disabled={isAdding}
                  className="w-full p-2 bg-white hover:bg-white/80 rounded-lg ring-1 ring-black/5 transition-colors text-left flex items-center gap-3 cursor-pointer disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-black/30"
                >
                  {result.image && (
                    <img
                      src={result.image}
                      alt=""
                      referrerPolicy="no-referrer"
                      className={`${THUMBNAIL_STYLE[result.type] ?? "w-10 h-10 rounded"} object-cover flex-shrink-0 bg-black/10`}
                    />
                  )}
                  <span className="flex-1 min-w-0">
                    <span className="text-black text-sm font-medium truncate block">
                      {result.title}
                    </span>
                    {result.subtitle && (
                      <span className="text-black/55 text-xs truncate block">
                        {result.subtitle}
                      </span>
                    )}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="dialog-actions flex shrink-0 gap-3 px-6 pt-2 pb-6">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 px-4 py-3 bg-black/[0.08] hover:bg-black/[0.12] text-black rounded-lg transition-colors font-medium cursor-pointer"
          >
            Close
          </button>
          {isUrl && (
            <button
              type="submit"
              className="flex-1 px-4 py-3 bg-[#DB234F] hover:bg-[#B81D42] text-white rounded-lg transition-colors font-medium cursor-pointer"
            >
              Add link
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
