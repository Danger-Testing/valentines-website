import { useEffect, useRef, useState } from "react";
import { Sparkles, X } from "lucide-react";
import type { Player } from "@/lib/use-appstar-player";
import type { startPainter } from "./generateGlass";
import { glassId, glassImage, type GlassId } from "./paintedGlass";

const example = glassId({
  glass: "midnight",
  back: [
    { shape: "crescent", color: "gold", x: 65, y: 24, w: 22, h: 23, angle: -26 },
    { shape: "star", color: "ivory", x: 35, y: 22, w: 7, h: 8, angle: 0 },
    { shape: "star", color: "gold", x: 47, y: 12, w: 4, h: 5, angle: 0 },
    { shape: "star", color: "white", x: 84, y: 39, w: 6, h: 7, angle: 0 },
    { shape: "oval", color: "ivory", x: 50, y: 94, w: 100, h: 54, angle: 0 },
    { shape: "triangle", color: "pine", x: 78, y: 56, w: 26, h: 46, angle: 0 },
    { shape: "triangle", color: "mint", x: 78, y: 48, w: 19, h: 29, angle: 0 },
    { shape: "triangle", color: "white", x: 78, y: 42, w: 12, h: 17, angle: 0 },
  ],
  middle: [
    { shape: "box", color: "wine", x: 54, y: 44, w: 7, h: 14, angle: 0 },
    { shape: "box", color: "scarlet", x: 42, y: 64, w: 40, h: 25, angle: 0 },
    { shape: "triangle", color: "ivory", x: 42, y: 43, w: 54, h: 25, angle: 0 },
    { shape: "triangle", color: "wine", x: 42, y: 47, w: 42, h: 20, angle: 0 },
    { shape: "oval", color: "gold", x: 42, y: 48, w: 7, h: 7, angle: 0 },
    { shape: "box", color: "wine", x: 42, y: 68, w: 9, h: 17, angle: 0 },
    { shape: "box", color: "gold", x: 30, y: 64, w: 7, h: 8, angle: 0 },
    { shape: "box", color: "gold", x: 54, y: 64, w: 7, h: 8, angle: 0 },
  ],
  front: [
    { shape: "oval", color: "white", x: 58, y: 99, w: 100, h: 44, angle: -8 },
    { shape: "triangle", color: "pine", x: 16, y: 61, w: 23, h: 38, angle: 0 },
    { shape: "triangle", color: "white", x: 16, y: 51, w: 12, h: 18, angle: 0 },
  ],
});

type Props = {
  player: Player | null;
  restyling: boolean;
  onUse: (id: GlassId) => void;
  onClose: () => void;
};

export function PaintOrnament({ player, restyling, onUse, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const painter = useRef<ReturnType<typeof startPainter> | null>(null);
  const [prompt, setPrompt] = useState("");
  const [result, setResult] = useState<GlassId>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const preview = !!player?.selection.current.previewVersion;
  const standalone = !player?.player;
  const guest = player?.auth.current?.kind !== "account";
  const canPaint = !preview && !standalone && !guest && player.player?.supportsBehaviors;

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => {
      element.close();
      painter.current?.close();
      painter.current = null;
    };
  }, []);

  async function generate() {
    if (!canPaint || !player || busy || !prompt.trim()) return;
    setBusy(true);
    setError("");
    try {
      const { startPainter } = await import("./generateGlass");
      if (!dialog.current?.open) return;
      painter.current ??= startPainter(player);
      const next = await painter.current.paint(prompt.trim(), !!result);
      if (next) {
        setResult(next);
        setPrompt("");
      }
    } catch {
      setError("Couldn’t paint this ornament. Try a simpler description or check your Appstar connection.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog ref={dialog} className="paint-ornament" aria-labelledby="paint-title"
      onCancel={onClose} onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
      <form onSubmit={event => { event.preventDefault(); void generate(); }}>
        <header className="flex items-center justify-between">
          <h2 id="paint-title" className="text-xl font-semibold">Paint an ornament</h2>
          <button type="button" aria-label="Close ornament painter" onClick={onClose}
            className="grid size-11 place-items-center rounded-full bg-black/5"><X size={18} /></button>
        </header>
        <figure>
          <img src={glassImage(result ?? example)} alt={result ? "Your custom ornament" : "Example of a cottage in the snow"} />
          <figcaption aria-live="polite">{busy ? "Waiting for Appstar…" : result ? "Your ornament" : "Example"}</figcaption>
        </figure>
        {canPaint ? <>
          <label htmlFor="paint-description" className="text-sm font-medium">{result ? "What would you change?" : "What should we paint on the glass?"}</label>
          <input id="paint-description" maxLength={240} value={prompt} disabled={busy} autoFocus
            onChange={event => setPrompt(event.target.value)}
            placeholder={result ? "Give it a golden sky" : "A red cottage under a crescent moon"} />
          <p>Appstar will ask you to confirm before using AI credits.</p>
          <button type="submit" className={result ? "secondary" : "primary"} disabled={busy || !prompt.trim()}>
            <Sparkles size={16} />{result ? "Refine" : "Generate ornament"}
          </button>
        </> : <>
          <p>{preview ? "AI painting is available in the live Appstar player. Try this example in preview." :
            standalone ? "Open this tree in Appstar to paint your own ornament with AI." :
            guest ? "Sign in to Appstar to paint a glass ornament with AI credits." :
            "Open the Appstar web player to paint with AI, or try this example."}</p>
          {!preview && !standalone && guest && <button type="button" className="primary"
            onClick={() => void player.auth.signIn().catch(() => setError("Couldn’t start sign-in. Please try again."))}>Sign in to Appstar</button>}
          {!preview && standalone && player?.selection.current.listingSlug &&
            <a className="primary" href={`https://appstar.so/apps/${encodeURIComponent(player.selection.current.listingSlug)}`} target="_blank" rel="noopener noreferrer">Open in Appstar</a>}
        </>}
        {error && <p role="alert" className="text-red-800">{error}</p>}
        {(result || !canPaint) && <button type="button" disabled={busy} className={result || preview ? "primary" : "secondary"}
          onClick={() => {
            onUse(result ?? example);
          }}>
          {result ? restyling ? "Use ornament" : "Choose a link" : "Use example ornament"}
        </button>}
      </form>
    </dialog>
  );
}
