import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ChevronDown, Plus, Trash2 } from "lucide-react";
import type { AppSaveCard } from "@dangertesting/sdk";
import { DeleteBouquetDialog, type BouquetEntry } from "./DeleteBouquetDialog";
import { publishSuffix } from "@/lib/danger-bouquet";
import type { Player } from "@/lib/use-danger-player";

import { listLocalDrafts } from "@/lib/drafts";
import { getBouquetTitle } from "@/lib/bouquet-title";

type LegacyOwner = { slug: string; secret: string };

async function readLegacyOwners() {
  const owners: LegacyOwner[] = [];
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith("linkbouquet:owner:")) continue;
    try {
      const row = JSON.parse(localStorage.getItem(key) || "null");
      const slug = key.slice("linkbouquet:owner:".length);
      if (row?.slug === slug && typeof row.secret === "string" &&
          slug.endsWith("-" + await publishSuffix(row.secret))) {
        owners.push({ slug, secret: row.secret });
      }
    } catch { /* An incomplete draft has no ownership proof. */ }
  }
  return owners;
}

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
  const [legacy, setLegacy] = useState<LegacyOwner[]>([]);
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
        const owners = await readLegacyOwners();
        if (request !== latestRequest.current) return;
        setLegacy(owners.filter(row => row.slug !== currentSave));
      }
      const page = await player.appSaves.listMine({ cursor: after });
      if (request !== latestRequest.current) return;
      const others = page.items.filter(card => card.kind === "bouquet");
      setCards(old => after ? [...old, ...others] : others);
      setCursor(page.nextCursor);
    } catch {
      if (request === latestRequest.current) setError("Could not load your bouquets.");
    } finally {
      if (request === latestRequest.current) setBusy(false);
    }
  }, [player, currentDraft, currentSave]);

  useEffect(() => {
    const refresh = () => { void load(); };
    const storageChanged = (event: StorageEvent) => {
      if (!event.key) return refresh();
      if (event.key.startsWith("linkbouquet:draft:")) {
        setDrafts(listLocalDrafts().filter(({ id }) => id !== currentDraft));
      } else if (event.key.startsWith("linkbouquet:owner:")) refresh();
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
  async function claimLegacy(row: LegacyOwner) {
    setBusy(true);
    setError("");
    try {
      if (!viewerId) {
        await player.signIn();
        return;
      }
      await player.appSaves.claim(row.slug, { proof: row.secret });
      localStorage.removeItem("linkbouquet:owner:" + row.slug);
      await load();
    } catch {
      setError("Could not claim this bouquet. Check your account and try again.");
    } finally {
      setBusy(false);
    }
  }
  const entries: BouquetEntry[] = [
    ...cards.filter(card => card.id !== currentSave)
      .map(card => ({ kind: "save" as const, id: card.id, title: card.title })),
    ...drafts.map(({ id, draft }) => ({ kind: "local" as const, id, title: getBouquetTitle(draft.fromName, draft.toName, draft.customTitle) })),
  ];
  if (!deleting && !children && freshBouquet && !entries.length && !legacy.length && !cursor) return null;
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
      {(entries.length > 0 || legacy.length > 0) && <hr className="mx-3 border-black/10" />}
      {entries.length > 0 && <ul>
        {entries.map(entry => <li key={entry.id} className="bouquet-library-row">
          <a href={entry.kind === "save" ? `/?save=${encodeURIComponent(entry.id)}&edit=1` : `/?bouquet=${entry.id}`}>{entry.title}</a>
          <button type="button" aria-label={`Delete ${entry.title}`} title="Delete bouquet" onClick={() => setDeleting(entry)}>
            <Trash2 aria-hidden="true" size={16} />
          </button>
        </li>)}
      </ul>}
      {legacy.length > 0 && <section>
        <h2>Earlier bouquets on this device</h2>
        <ul>{legacy.map((row) => <li key={row.slug}>
          <button type="button" disabled={busy} onClick={() => void claimLegacy(row)}>
            {viewerId ? "Claim" : "Sign in to claim"} {row.slug}
          </button>
        </li>)}</ul>
      </section>}
      {children && <>
        <hr className="mx-3 border-black/10" />
        {children}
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
