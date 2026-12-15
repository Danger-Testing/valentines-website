import { useEffect, useRef, useState } from "react";
import type { Player } from "@/lib/use-danger-player";
import { spotifyPreset } from "@/lib/spotify-preset";

export type SearchFunction = "searchYouTube" | "searchSpotify" | "searchX" | "searchLetterboxd";

type Result = { title: string; subtitle?: string; url?: string; resolve?: string; year?: number };

export function ProviderResults({ player, viewerId, name, query, suggestions, onAdd }: {
  player: Player | null; name: SearchFunction; query: string;
  viewerId: number | null;
  suggestions?: Result[];
  onAdd: (url: string, label?: string) => boolean;
}) {
  const functions = player?.functions;
  const [results, setResults] = useState<Result[]>(suggestions ?? []);
  const canSearch = query.length >= 2 && query.length <= 100;
  const [message, setMessage] = useState(suggestions ? "" : canSearch ? "Searching…" : "Enter 2 to 100 characters.");
  const [retry, setRetry] = useState(0);
  const [failed, setFailed] = useState(false);
  const [signIn, setSignIn] = useState(false);
  const [busy, setBusy] = useState<string>();
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (suggestions && player) {
      void spotifyPreset(player, viewerId)?.then(rows => {
        if (active.current) setResults(rows);
      });
    } else if (functions && canSearch) timer = setTimeout(async () => {
      try {
        const rows = await functions.call<Result[]>(name, { query });
        if (active.current) { setResults(rows); setMessage(rows.length ? "" : "No results found."); }
      } catch (e) {
        if (!active.current) return;
        const denied = (e as { status?: number }).status === 401;
        setSignIn(denied);
        setFailed(!denied);
        setMessage(denied ? "Sign in to search here." : "Couldn’t load results.");
      }
    }, 350);
    return () => { active.current = false; clearTimeout(timer); };
  }, [functions, name, query, suggestions, player, viewerId, canSearch, retry]);
  async function add(row: Result) {
    setBusy(row.resolve);
    setMessage("");
    try {
      const url = row.resolve ? await functions!.call<string>(name, {
        resolve: row.resolve, title: row.title, year: row.year,
      }) : row.url;
      const label = [row.title, row.subtitle].filter(Boolean).join(" · ").slice(0, 200);
      if (active.current && (!url || !onAdd(url, label))) setMessage("This link could not be added.");
    } catch { if (active.current) setMessage("Couldn’t verify this film. Paste its Letterboxd link instead."); }
    finally { if (active.current) setBusy(undefined); }
  }
  if (!functions) return null;
  return <div className="mb-3 text-sm">
    <p role="status">{message}</p>
    {failed && <button type="button" className="underline" onClick={() => {
      setMessage("Searching…"); setFailed(false); setRetry(previous => previous + 1);
    }}>Try again</button>}
    {signIn && <button className="underline" type="button" onClick={() => void player?.auth.signIn().catch(() => setMessage("Open Danger to sign in."))}>Sign in to Danger</button>}
    {suggestions && <p className="mb-1 text-xs text-black/60">Suggested tracks</p>}
    {results.map(row => <button key={row.resolve ?? row.url} type="button" disabled={!!busy}
      className="block w-full rounded-lg px-3 py-2 text-left hover:bg-black/5" onClick={() => void add(row)}>
      <span className="block font-medium">{row.title}</span>
      {busy && busy === row.resolve ? <span role="status">Finding film…</span>
        : row.subtitle && <span className="text-black/60">{row.subtitle}</span>}
    </button>)}
  </div>;
}
