import { useEffect, useState } from "react";
import type { Player } from "@/lib/use-danger-player";

type Save = Awaited<ReturnType<Player["saves"]["open"]>>;
type Link = Awaited<ReturnType<Save["sharing"]["listLinks"]>>[number];

export function BouquetAccess({ save, onRevoke }: { save: Save; onRevoke: (url: string) => void }) {
  const [links, setLinks] = useState<Link[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let current = true;
    if (open) void save.sharing.listLinks().then(list => {
      if (current) setLinks(list);
    }).catch(() => { if (current) setError("Could not load sharing links."); });
    return () => { current = false; };
  }, [open, save]);
  async function change(link?: Link) {
    setBusy(true);
    setError("");
    try {
      if (link) {
        await save.sharing.revokeLink(link.id);
        onRevoke(link.url);
      } else {
        await save.sharing.createLink({ role: "edit" });
      }
      setLinks(await save.sharing.listLinks());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update sharing links.");
    } finally { setBusy(false); }
  }
  return <details className="mt-4" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary className="cursor-pointer">Manage links</summary>
    <ul className="my-2 grid gap-2">
      {links.map(link => <li key={link.id} className="grid gap-1">
        <label className="grid gap-1 text-sm">Anyone with this link can {link.role}
          <input className="bouquet-field w-full" value={link.url} readOnly onFocus={e => e.currentTarget.select()} />
        </label>
        <button type="button" className="justify-self-start text-sm underline" disabled={busy}
          onClick={() => void change(link)}>Revoke link</button>
      </li>)}
    </ul>
    <button type="button" className="text-sm underline" disabled={busy} onClick={() => void change()}>Create editing link</button>
    {error && <p role="alert">{error}</p>}
  </details>;
}
