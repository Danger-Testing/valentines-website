import { theme } from "@/lib/theme";
import { Children, useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ChevronDown, Plus, Trash2 } from "lucide-react";
import type { AppSaveCard } from "@dangertesting/sdk";
import { DeleteBouquetDialog, type BouquetEntry } from "./DeleteBouquetDialog";
import type { Player } from "@/lib/use-danger-player";

import { listLocalDrafts } from "@/lib/drafts";
import { getBouquetTitle } from "@/lib/bouquet-title";

export function BouquetLibrary({ player, viewerId, currentDraft, currentSave, onDeleted, freshBouquet, onNewBouquet, beforeSwitch, children }: {
  children?: ReactNode;
  player: Player;
  viewerId: number | null;
  currentDraft?: string;
  currentSave?: string;
  onDeleted: (entry: BouquetEntry) => void;
  freshBouquet: boolean;
  beforeSwitch: () => Promise<boolean>;
  onNewBouquet: () => Promise<void>;
}) {
  const [drafts, setDrafts] = useState<ReturnType<typeof listLocalDrafts>>([]);
  const [cards, setCards] = useState<AppSaveCard[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState<BouquetEntry | null>(null);
  const menuId = useId();
  const latestRequest = useRef<symbol | null>(null);
  const load = useCallback(async (after?: string) => {
    const request = Symbol();
    latestRequest.current = request;
    setBusy(true);
    setError("");
    try {
      if (!after) {
        setDrafts(listLocalDrafts().filter(({ id }) => id !== currentDraft));
      }
      const page = await player.saves.listMine({ kind: "bouquet", cursor: after });
      if (request !== latestRequest.current) return;
      const others = page.items;
      setCards(old => after ? [...old, ...others] : others);
      setCursor(page.nextCursor);
    } catch {
      if (request === latestRequest.current) setError("Could not load your bouquets.");
    } finally {
      if (request === latestRequest.current) setBusy(false);
    }
  }, [player, currentDraft]);

  useEffect(() => {
    const refresh = () => { void load(); };
    const storageChanged = (event: StorageEvent) => {
      if (!event.key) return refresh();
      if (event.key.startsWith(`${theme.storage}:draft:`)) {
        setDrafts(listLocalDrafts().filter(({ id }) => id !== currentDraft));
      }
    };
    refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("storage", storageChanged);
    window.addEventListener("online", refresh);
    return () => {
      latestRequest.current = null;
      window.removeEventListener("focus", refresh);
      window.removeEventListener("storage", storageChanged);
      window.removeEventListener("online", refresh);
    };
  }, [load, currentDraft]);
  const entries: BouquetEntry[] = [
    ...cards.filter(card => card.id !== currentSave)
      .map(card => ({ kind: "save" as const, id: card.id, title: card.title })),
    ...drafts.map(({ id, draft }) => ({ kind: "local" as const, id, title: getBouquetTitle(draft.fromName, draft.toName, draft.customTitle) })),
  ];
  if (!deleting && !children && freshBouquet && !entries.length && !cursor) return null;
  const accountActions = Children.toArray(children);
  return (<>
    <button className="bouquet-switch bouquet-control-surface" type="button" aria-label="Switch bouquet" title="Switch bouquet" popoverTarget={menuId}>
      <ChevronDown size={16} aria-hidden="true" />
    </button>
    <nav id={menuId} popover="auto" aria-label="My bouquets" className="bouquet-switch-list"
      onClick={(event) => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        const anchor = (event.target as Element).closest("a");
        if (!anchor) return;
        event.preventDefault();
        void beforeSwitch().then(ready => { if (ready) location.assign(anchor.href); });
      }}>
      <button type="button" className="bouquet-switch-new" popoverTarget={menuId} popoverTargetAction="hide"
        onClick={() => void onNewBouquet()}>
        New bouquet
        <Plus size={16} aria-hidden="true" />
      </button>
      {entries.length > 0 && <hr className="mx-3 border-black/10" />}
      {entries.length > 0 && <ul>
        {entries.map(entry => <li key={entry.id} className="bouquet-library-row">
          <a href={entry.kind === "save" ? `/?save=${encodeURIComponent(entry.id)}&edit=1` : `/?bouquet=${entry.id}`}>{entry.title}</a>
          <button type="button" aria-label={`Delete ${entry.title}`} title="Delete bouquet" onClick={() => setDeleting(entry)}>
            <Trash2 aria-hidden="true" size={16} />
          </button>
        </li>)}
      </ul>}
      {accountActions.length > 0 && <>
        <hr className="mx-3 border-black/10" />
        {accountActions}
      </>}
      {busy && <p role="status">Loading…</p>}
      {error && <button onClick={() => void load(cursor ?? undefined)}>{error} Retry</button>}
      {cursor && !busy && !error && <button onClick={() => void load(cursor)}>More bouquets</button>}
    </nav>
    {deleting && <DeleteBouquetDialog entry={deleting} player={player} viewer={viewerId}
      onCancel={() => setDeleting(null)} onDeleted={entry => {
        setDeleting(null);
        setCards(old => old.filter(card => card.id !== entry.id));
        onDeleted(entry);
        void load();
      }} />}
  </>);
}
