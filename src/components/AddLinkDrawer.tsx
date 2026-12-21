import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Player } from "@/lib/use-appstar-player";
import { theme } from "@/lib/theme";
import { ProviderResults, type SearchFunction } from "./ProviderResults";
import { ArrowUpRight, Link2, Search, X } from "lucide-react";
import {
  LetterboxdIcon,
  SpotifyIcon,
  XIcon,
  YouTubeIcon,
} from "./icons";

type SearchSource = "youtube" | "spotify" | "twitter" | "letterboxd";

type Source = {
  id: SearchSource;
  label: string;
  iconColor: string;
  icon: ReactNode;
  searchFunction: SearchFunction;
  externalSearch: (query: string) => string;
};

const SOURCES: Record<SearchSource, Source> = {
  youtube: {
    id: "youtube",
    label: "YouTube",
    searchFunction: "searchYouTube",
    iconColor: "text-[#e40027]",
    icon: <YouTubeIcon className="size-4" />,
    externalSearch: (query) =>
      `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`,
  },
  spotify: {
    id: "spotify",
    label: "Spotify",
    searchFunction: "searchSpotify",
    iconColor: "text-[#15803d]",
    icon: <SpotifyIcon className="size-4" />,
    externalSearch: (query) =>
      `https://open.spotify.com/search/${encodeURIComponent(query)}`,
  },
  twitter: {
    id: "twitter",
    label: "X",
    searchFunction: "searchX",
    iconColor: "text-black",
    icon: <XIcon className="size-4" />,
    externalSearch: (query) =>
      `https://x.com/search?q=${encodeURIComponent(query)}`,
  },
  letterboxd: {
    id: "letterboxd",
    label: "Letterboxd",
    searchFunction: "searchLetterboxd",
    iconColor: "text-black",
    icon: <LetterboxdIcon className="size-4" />,
    externalSearch: (query) =>
      `https://letterboxd.com/search/${encodeURIComponent(query)}/`,
  },
};

const services = theme.spotifySuggestions
  ? [SOURCES.spotify, SOURCES.youtube, SOURCES.twitter, SOURCES.letterboxd]
  : Object.values(SOURCES);

export function AddLinkDrawer({
  player, viewerId, decoration, replacementUrl,
  isLink,
  onSubmitUrl,
  onClose,
}: {
  decoration?: ReactNode;
  replacementUrl?: string;
  player: Player | null;
  viewerId: number | null;
  isLink: (value: string) => boolean;
  onSubmitUrl: (url: string, label?: string) => boolean;
  onClose: () => void;
}) {
  const [query, setQuery] = useState(replacementUrl ?? "");
  const [sourceId, setSourceId] = useState<SearchSource>(services[0].id);
  const [inputError, setInputError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const source = SOURCES[sourceId];
  const inlineSearch = player ? source.searchFunction : undefined;
  const trimmed = query.trim();
  // An incomplete HTTP address still stays in link mode for validation.
  const isUrl = /^https?:\/\//i.test(trimmed) || isLink(trimmed);
  const externalSearchUrl = trimmed && !isUrl ? source.externalSearch(trimmed) : null;

  const suggestions = sourceId === "spotify" && !trimmed ? theme.spotifySuggestions : undefined;

  useEffect(() => {
    // Keep validation beside the field visible in a short keyboard viewport.
    if (inputError && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [inputError]);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!isUrl) {
      if (externalSearchUrl && !inlineSearch) window.open(externalSearchUrl, "_blank", "noopener,noreferrer");
    } else if (onSubmitUrl(trimmed)) {
      inputRef.current?.blur();
    } else {
      setInputError("Please enter a domain or link, like example.com");
      inputRef.current?.focus({ preventScroll: true });
    }
  };

  return (
    <div
      role="dialog"
      tabIndex={-1}
      aria-modal="true"
      aria-labelledby="url-modal-title"
      className="dialog-viewport dialog-drawer fixed inset-0 z-50 flex items-end justify-center bg-black/20 backdrop-blur-xs"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        className={`dialog-panel flex flex-col rounded-t-2xl border-t border-white/60 bg-white/92 shadow-2xl backdrop-blur-xl w-full max-w-lg ${!isUrl ? "link-search-panel" : ""}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="link-search-header shrink-0 px-6 pt-5">
          {/* Drawer handle */}
          <div className="link-search-handle flex justify-center mb-4">
            <div className="w-12 h-1.5 bg-black/20 rounded-full" />
          </div>
          <div className="link-search-title mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 id="url-modal-title" className="flex items-center gap-2 font-medium text-black">
              {replacementUrl !== undefined ? "Change link" : "Add a link"}
            </h2>
            {decoration}
          </div>

          <div className="bouquet-field relative mb-3 flex w-full items-center gap-2 py-3">
            {isUrl ? (
              <Link2 className="w-4 h-4 text-black/45 shrink-0" aria-hidden="true" />
            ) : (
              <Search className="w-4 h-4 text-black/45 shrink-0" aria-hidden="true" />
            )}
            <input
              ref={inputRef}
              onFocus={event => {
                if (replacementUrl && query === replacementUrl) event.currentTarget.select();
              }}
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
              className="min-w-0 flex-1 pr-8 placeholder:text-black/45 focus:outline-none"
              autoFocus
            />
            {query && <button type="button" aria-label="Clear search" className="absolute right-0 grid size-11 place-items-center text-black/60"
              onMouseDown={event => event.preventDefault()}
              onClick={() => {
                setQuery("");
                setInputError(null);
                inputRef.current?.focus({ preventScroll: true });
              }}>
              <X aria-hidden="true" size={16} />
            </button>}
          </div>

          {!isUrl && (
            <div
              role="group"
              aria-label="Search services"
              className="mb-3 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_2.75rem_2.75rem] gap-2 sm:grid-cols-4"
            >
              {services.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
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
        </div>
        <div ref={scrollRef} key={[sourceId, trimmed, viewerId].join(":")}
          className="dialog-scroll min-h-0 overflow-y-auto overscroll-contain px-6">
          {inputError && (
            <p
              id="link-input-error"
              role="alert"
              className="mb-4 text-sm text-red-800"
            >
              {inputError}
            </p>
          )}

          {(externalSearchUrl || suggestions) && inlineSearch && (
            <ProviderResults
              player={player}
              name={inlineSearch}
              query={trimmed}
              suggestions={suggestions}
              onAdd={onSubmitUrl}
            />
          )}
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
              className="flex-1 px-4 py-3 bg-[var(--action-color,#DB234F)] hover:bg-[var(--action-hover,#B81D42)] text-white rounded-lg transition-colors font-medium cursor-pointer"
            >
              {replacementUrl !== undefined ? "Save link" : "Add link"}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
