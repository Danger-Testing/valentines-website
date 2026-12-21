import { theme } from "@/lib/theme";
import { useEffect, useRef, useState } from "react";
import { AppstarError } from "@appstar/sdk";
import type { ArtworkInput } from "@/lib/bouquet-artwork";
import { playerOrigin } from "@/lib/appstar-bouquet";
import { renderBouquetPreview } from "@/lib/render-bouquet-preview";
import type { Player } from "@/lib/use-appstar-player";

type Save = Awaited<ReturnType<Player["saves"]["open"]>>;
type Profile = Awaited<ReturnType<Player["users"]["search"]>>[number];

type Delivery = { to: { email: string } | { handle: string }; message: string };

async function sendBouquet(save: Save, viewerId: number, delivery: Delivery) {
  try {
    // Retain only an opaque retry key if the response is lost or the composer reopens.
    const recipient = "email" in delivery.to ? delivery.to.email : "@" + delivery.to.handle;
    const payload = JSON.stringify([viewerId, save.id, recipient, delivery.message]);
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(payload)));
    const key = `${theme.storage}:delivery:` + Array.from(digest, byte => byte.toString(16).padStart(2, "0")).join("");
    const requestId = sessionStorage.getItem(key) || crypto.randomUUID();
    sessionStorage.setItem(key, requestId);
    await save.send({ ...delivery, requestId });
    sessionStorage.removeItem(key);
  } catch (error) {
    if (error instanceof AppstarError && (error.status === 403 || error.status === 404)) {
      throw new Error("Direct delivery is unavailable for this recipient. You can still share a link.");
    }
    throw new Error("Could not send this bouquet. Try again or share a link.");
  }
}

export function BouquetShareHeader({ artwork, title, sender, editor }: {
  artwork: ArtworkInput; title: string; sender?: Player["auth"]["current"]; editor?: { value: string; onChange: (name: string) => void };
}) {
  const [preview, setPreview] = useState("");
  useEffect(() => {
    let cancelled = false;
    let url = "";
    void renderBouquetPreview(artwork).then(blob => {
      if (!cancelled) {
        url = URL.createObjectURL(blob);
        setPreview(url);
      }
    }).catch(() => { /* Keep the flower artwork if rendering is unavailable. */ });
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url); };
  }, [artwork]);
  return (
      <div className="mb-4 flex items-center gap-3">
        <img alt="" className="size-12 shrink-0 rounded-lg object-contain" src={preview || artwork.image_url || theme.artwork[0].src} />
        <div className="min-w-0 flex-1">
          {editor ? <>
            <h2 id="save-modal-title" className="sr-only">Share your {theme.itemName}</h2>
            <label className="grid gap-1 text-sm text-black/65">
              Title (optional)
              <input className="bouquet-field w-full" maxLength={200} placeholder={title}
                value={editor.value} onChange={event => editor.onChange(event.target.value)} />
            </label>
          </> : <strong className="wrap-anywhere">{title}</strong>}
          {sender?.handle && <p className="text-sm">From <a className="underline"
            href={new URL(`/@${encodeURIComponent(sender.handle)}`, playerOrigin).href} target="_blank" rel="noopener noreferrer">@{sender.handle}</a></p>}
        </div>
      </div>
  );
}

export function BouquetDelivery({ appstar, save, recipientName, note, onSent }: {
  appstar: Player; save: Save; recipientName: string; note: string; onSent: (recipient: string) => void;
}) {
  const section = useRef<HTMLElement>(null);
  const sending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [recipient, setRecipient] = useState("");
  const [chosen, setChosen] = useState<Profile | null>(null);
  const [matches, setMatches] = useState<Profile[]>([]);
  const [lookupFeedback, setLookupFeedback] = useState("");
  const query = recipient.trim();
  const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(query);
  useEffect(() => {
    if (chosen || !query.startsWith("@") || query.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const people = await appstar.users.search(query.slice(1), { limit: 6, signal: controller.signal });
        if (!controller.signal.aborted) {
          setMatches(people);
          setLookupFeedback(people.length ? "" : "No matching profile. Try an email address or copy the link.");
        }
      } catch {
        if (!controller.signal.aborted) setLookupFeedback("Could not look up that profile. Try an email address or copy the link.");
      }
    }, 250);
    return () => { controller.abort(); clearTimeout(timer); };
  }, [appstar, query, chosen]);


  async function send() {
    const viewer = appstar.auth.current;
    if (sending.current || viewer?.kind !== "account" || (!isEmail && !chosen)) return;
    sending.current = true;
    setBusy(true);
    setStatus("");
    try {
      await sendBouquet(save, viewer.id, { to: chosen ? { handle: chosen.handle } : { email: query }, message: note });
      if (section.current) onSent(query);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not send this bouquet.");
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  const recipientPrompt = recipientName ? `Send it to ${recipientName}!` : "Want to send it to someone?";
  const noteTooLong = note.trim().length > 2000;
  return <section ref={section} aria-label="Send bouquet">
    <fieldset disabled={busy} className="grid gap-2">
      <label className="mt-2 grid gap-2 text-sm"><span className="font-medium wrap-anywhere">{recipientPrompt}</span>
        <input className="bouquet-field" autoComplete="off" aria-describedby={lookupFeedback ? "recipient-feedback" : undefined} placeholder="@username or email address" value={recipient} maxLength={254}
          onChange={event => { setRecipient(event.target.value); setStatus(""); setChosen(null); setMatches([]); setLookupFeedback(""); }} />
      </label>
      {lookupFeedback && <p id="recipient-feedback" role="status" className="text-sm text-black/65">{lookupFeedback}</p>}
      {matches.length > 0 && (
        <ul aria-label="Matching profiles" className="divide-y divide-black/5 rounded-xl border border-black/10 bg-white/70 p-1">
          {matches.map(person => (
            <li key={person.id}>
              <button type="button"
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-start hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-[#DB234F]"
                onClick={() => { setChosen(person); setRecipient("@" + person.handle); setMatches([]); }}>
                <span aria-hidden="true" className="relative grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-rose-100 text-sm font-medium text-rose-900">
                  {Array.from(person.displayName?.trim() || person.handle)[0]?.toLocaleUpperCase()}
                  {person.avatarUrl && <img key={person.avatarUrl} alt=""
                    src={person.avatarUrl.startsWith("/") ? new URL(person.avatarUrl, playerOrigin).href : person.avatarUrl}
                    className="absolute inset-0 size-full object-cover"
                    onError={event => { event.currentTarget.hidden = true; }} />}
                </span>
                <span className="grid min-w-0">
                  {person.displayName && <span className="truncate text-sm font-medium">{person.displayName}</span>}
                  <span className={person.displayName ? "truncate text-xs text-black/65" : "truncate text-sm font-medium"}>@{person.handle}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {noteTooLong && <p className="text-sm">To send this bouquet directly, shorten the bouquet note to 2,000 characters or fewer.</p>}
      <button type="button" disabled={noteTooLong || (!isEmail && !chosen)} onClick={() => void send()}
        className="mt-3 rounded-lg bg-[var(--action-color,#DB234F)] py-3 text-white disabled:opacity-50">
        {busy ? "Sending…" : chosen || isEmail ? "Send to " + query : "Send bouquet"}
      </button>
    </fieldset>
    {status && <p role="status" className="mt-2 text-sm">{status}</p>}
  </section>;
}
