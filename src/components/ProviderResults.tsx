import { useEffect, useRef, useState } from "react";
import type { Player } from "@/lib/use-danger-player";

export type SearchFunction = "searchYouTube" | "searchSpotify" | "searchX" | "searchLetterboxd";

type Result = { title: string; subtitle?: string; url?: string; resolve?: string };

export function ProviderResults({ player, name, query, suggestions, onAdd }: {
  player: Player | null; name: SearchFunction; query: string;
  suggestions?: Result[];
  onAdd: (url: string, label?: string) => boolean;
}) {
  const functions = player?.functions;
  const [results, setResults] = useState<Result[]>([]);
  const [message, setMessage] = useState("");
  const [signIn, setSignIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    if (suggestions || !functions || query.length < 2 || query.length > 100) return;
    let current = true;
    const timer = setTimeout(async () => {
      try {
        const rows = await functions.call<Result[]>(name, { query });
        if (current) { setResults(rows); setMessage(rows.length ? "" : "No results found."); }
      } catch (e) {
        if (!current) return;
        const denied = (e as { status?: number }).status === 401;
        setSignIn(denied);
        setMessage(denied ? "Sign in to search here." : "Search is unavailable here.");
      }
    }, 350);
    return () => { current = false; active.current = false; clearTimeout(timer); };
  }, [functions, name, query, suggestions]);
  async function add(row: Result) {
    setBusy(true);
    try {
      const url = row.resolve ? await functions!.call<string>(name, { resolve: row.resolve }) : row.url;
      const label = [row.title, row.subtitle].filter(Boolean).join(" · ").slice(0, 200);
      if (active.current && (!url || !onAdd(url, label))) setMessage("This link could not be added.");
    } catch { if (active.current) setMessage("This film could not be found on Letterboxd."); }
    finally { if (active.current) setBusy(false); }
  }
  if (!functions) return null;
  return <div className="mb-3 text-sm">
    <p role="status">{message}</p>
    {signIn && <button className="underline" type="button" onClick={() => void player?.auth.signIn().catch(() => setMessage("Open Danger to sign in."))}>Sign in to Danger</button>}
    {suggestions && <p className="mb-1 text-xs text-black/60">Suggested tracks</p>}
    {(suggestions ?? results).map(row => <button key={row.resolve ?? row.url} type="button" disabled={busy}
      className="block w-full rounded-lg px-3 py-2 text-left hover:bg-black/5" onClick={() => void add(row)}>
      <span className="block font-medium">{row.title}</span>
      {row.subtitle && <span className="text-black/60">{row.subtitle}</span>}
    </button>)}
  </div>;
}
