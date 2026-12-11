import { useEffect, useRef, useState } from "react";
import type { Player } from "@/lib/use-danger-player";

type Save = Awaited<ReturnType<Player["saves"]["open"]>>;
type Match = Awaited<ReturnType<Player["users"]["search"]>>[number];

export function BouquetDelivery({ danger, save }: { danger: Player; save: Save }) {
  const [recipient, setRecipient] = useState("");
  const [message, setMessage] = useState("");
  const [matches, setMatches] = useState<Match[]>([]);
  const [chosen, setChosen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [posted, setPosted] = useState(false);
  const request = useRef<{ key: string; id: string } | null>(null);
  const query = recipient.trim();
  const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(query);
  useEffect(() => {
    setMatches([]);
    if (chosen || isEmail || query.includes("@", 1) || query.replace(/^@/, "").length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      void danger.users.search(query, { limit: 6, signal: controller.signal }).then(people => {
        if (!controller.signal.aborted) setMatches(people);
      }).catch(() => { /* An exact handle or address can still be submitted. */ });
    }, 250);
    return () => { controller.abort(); clearTimeout(timer); };
  }, [danger, query, chosen, isEmail]);

  async function send() {
    if (busy || !query) return;
    setBusy(true);
    setStatus("");
    const key = JSON.stringify([save.id, query, message]);
    if (request.current?.key !== key) request.current = { key, id: crypto.randomUUID() };
    try {
      await save.send({ to: isEmail ? { email: query } : { handle: query }, message, requestId: request.current.id });
      setRecipient("");
      setMessage("");
      request.current = null;
      setStatus("Bouquet sent.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not send this bouquet.");
    } finally { setBusy(false); }
  }
  async function post() {
    setBusy(true);
    setStatus("");
    try {
      await danger.comments.post({ save: save.id });
      setPosted(true);
      setStatus("Posted to app chat.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not post this bouquet.");
    } finally { setBusy(false); }
  }
  return <div className="mt-4 grid gap-3">
    <details>
      <summary className="cursor-pointer">Send to someone</summary>
      <div className="mt-3 grid gap-2">
        <label className="grid gap-1 text-sm">Handle or email
          <input className="bouquet-field" autoComplete="off" value={recipient} maxLength={254}
            onChange={event => { setRecipient(event.target.value); setChosen(false); }} />
        </label>
        {matches.length > 0 && <ul aria-label="Matching profiles">
          {matches.map(person => <li key={person.id}><button type="button" className="w-full p-2 text-start"
            onClick={() => { setRecipient("@" + person.handle); setChosen(true); }}>
            {person.displayName} @{person.handle}
          </button></li>)}
        </ul>}
        <label className="grid gap-1 text-sm">Message
          <textarea className="bouquet-field" value={message} maxLength={1000} rows={2}
            onChange={event => setMessage(event.target.value)} />
        </label>
        <button type="button" className="rounded-lg bg-black/5 py-3" disabled={busy || !query}
          onClick={() => void send()}>Send bouquet</button>
      </div>
    </details>
    <button type="button" className="justify-self-start underline" disabled={busy || posted} onClick={() => void post()}>
      {posted ? "Posted to app chat" : "Post to app chat"}
    </button>
    {status && <p role="status" className="text-sm">{status}</p>}
  </div>;
}
