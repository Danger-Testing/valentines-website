import { useEffect, useState } from "react";
import type { Player } from "@/lib/use-danger-player";

export type SearchFunction = "searchSpotify" | "searchX";
type Result = { title: string; subtitle?: string; url: string };
type Functions = { call<T>(name: string, input: unknown): Promise<T> };

export function ProviderResults({ player, name, query, onAdd }: {
  player: Player | null; name: SearchFunction; query: string; onAdd: (url: string) => boolean;
}) {
  const functions = (player as (Player & { functions?: Functions }) | null)?.functions;
  const [results, setResults] = useState<Result[]>([]);
  const [message, setMessage] = useState("");
  const [signIn, setSignIn] = useState(false);
  useEffect(() => {
    if (!functions || query.length < 2 || query.length > 100) return;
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
    return () => { current = false; clearTimeout(timer); };
  }, [functions, name, query]);
  if (!functions) return null;
  return <div className="mb-3 text-sm">
    <p role="status">{message}</p>
    {signIn && <button className="underline" type="button" onClick={() => void player?.signIn().catch(() => setMessage("Open Danger to sign in."))}>Sign in to Danger</button>}
    {results.map(row => <button key={row.url} type="button"
      className="block w-full rounded-lg px-3 py-2 text-left hover:bg-black/5" onClick={() => { if (!onAdd(row.url)) setMessage("This link could not be added."); }}>
      <span className="block font-medium">{row.title}</span>
      {row.subtitle && <span className="text-black/60">{row.subtitle}</span>}
    </button>)}
  </div>;
}
