import { useEffect, useEffectEvent, useState } from "react";
import { ArrowUpRight, Check, Link2, Palette, Sparkles } from "lucide-react";
import type { Scene, SceneProps } from "../src/app/use-scene";
import type { MediaItem } from "@/lib/bouquet";
import { createId } from "@/lib/utils";
import { CHRISTMAS_ARTWORK, GIFT_WRAP_IMAGES, needsLightInk } from "./artwork";
import { Customize } from "./Customize";
import { getLinkLabel, getMediaUrl } from "./links";
import { TREE_DECORATIONS, decorationSource, getLinkOrnamentId, nextGiftPosition, nextTreeOrnamentPosition, type OrnamentId } from "./ornaments";
import { GiftWrapHotbar, LinkOrnamentActions, OrnamentHotbar, OrnamentIcon } from "./TreeOrnaments";

export function useScene(props: SceneProps): Scene {
  const { items, viewing, artwork, customize, customizing, blocked, update, openInput, preview, sender, recipient, note } = props;
  const [selectedId, select] = useState<string>();
  const [pending, setPending] = useState<OrnamentId>();
  const [unwrapped, unwrap] = useState(new Set<string>());
  const [opened, markOpened] = useState(new Set<string>());
  const art = CHRISTMAS_ARTWORK.find(option => option.id === artwork) ?? CHRISTMAS_ARTWORK[0];
  const gifts = art.id === "present";
  const tree = art.id === "tree";
  const active = !viewing && items.find(item => item.id === selectedId);
  const wrapped = (item: MediaItem) => gifts && !unwrapped.has(item.id);
  const deselect = () => select(undefined);
  const add = (choice?: OrnamentId) => {
    deselect();
    setPending(choice);
    openInput();
  };
  const create: Scene["create"] = (item, position) => {
    select(gifts ? item.id : undefined);
    return {
      ...item, ...(position ?? (gifts ? nextGiftPosition(items) : nextTreeOrnamentPosition(items))),
      ...(pending && props.inputOpen ? { ornamentId: pending } : {}),
      giftWrapIndex: items.length % GIFT_WRAP_IMAGES.length,
    };
  };
  function restyle(changes: Partial<MediaItem>) {
    if (active) update(items.map(item => item.id === active.id ? { ...item, ...changes } : item));
  }
  function choose(id: OrnamentId) {
    if (!active) add(id);
    else if (id !== getLinkOrnamentId(active.id, active.ornamentId)) restyle({ ornamentId: id });
  }
  const shortcut = useEffectEvent((event: KeyboardEvent) => {
    if (viewing || blocked || event.metaKey || event.altKey || event.ctrlKey ||
        (event.target instanceof Element && event.target.closest("input, textarea, [contenteditable], [popover]"))) return;
    if (event.key === "Escape") deselect();
    if (!/^[1-9]$/.test(event.key)) return;
    const index = Number(event.key) - 1;
    if (!gifts) choose(TREE_DECORATIONS[index].id);
    else if (active && index < GIFT_WRAP_IMAGES.length) restyle({ giftWrapIndex: index });
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => shortcut(event);
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);

  return {
    className: [
      needsLightInk(props.background) && "bouquet-dark-canvas",
      active && "bouquet-tree-editing-item",
      !viewing && !items.length && tree && "bouquet-empty-tree",
    ].filter(Boolean).join(" "),
    selected: active ? active.id : undefined,
    deselect, create, add: () => add(),
    activate(item) {
      if (!viewing) return select(item.id);
      if (wrapped(item)) return unwrap(previous => new Set([...previous, item.id]));
      markOpened(previous => new Set([...previous, item.id]));
      preview(item);
    },
    wordmark: <span className="christmas-wordmark canvas-decoration block text-[clamp(1.75rem,5vw,4.5rem)] leading-[0.9] font-bold tracking-tight text-black">Merry<br />Linkmas</span>,
    inputIcon: pending && <OrnamentIcon id={pending} />,
    backdrop: <>
      <div className="absolute inset-0" onClick={deselect}>
        {!gifts && <img src={art.src} alt={art.label} className="size-full object-contain select-none" draggable={false} fetchPriority="high" />}
      </div>
      {!viewing && !items.length && <div className="bouquet-welcome pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
        <div className="pointer-events-auto max-w-sm rounded-2xl border border-white/60 bg-[#fffaf4]/92 px-6 py-5 text-center shadow-2xl backdrop-blur-xl">
          <h1 className="text-fluid-lg mb-1.5 font-medium">{tree ? "Make a Christmas tree for someone" : gifts ? "Add your first gift" : "Make a snow globe for someone"}</h1>
          <p className="mb-4 text-sm leading-relaxed text-black/70">{gifts ? "Wrap a song, a film, or a favorite link for them to open." : "Add links they’ll love. Each one becomes an ornament they can open."}</p>
          <button onClick={() => add()} className="min-h-11 rounded-xl bg-primary px-5 py-3 text-sm font-medium text-white hover:bg-primary-hover">Add a link</button>
        </div>
      </div>}
      {viewing && items.length > 0 && !opened.size && !unwrapped.size && (
        <p className="pointer-events-none absolute bottom-2 left-1/2 z-10 w-max max-w-full -translate-x-1/2 rounded-full bg-[#fffaf4]/95 px-4 py-2 text-center text-sm text-black shadow-lg">
          {gifts ? "Tap a gift to unwrap" : "Tap an ornament to open a link"}
        </p>
      )}
    </>,
    label: item => (viewing ? wrapped(item) ? "Unwrap gift" : "Open " + getLinkLabel(item) : "Edit " + getLinkLabel(item) + ". Use arrow keys to move."),
    marker: item => <span className="relative block motion-safe:transition-transform motion-safe:hover:-translate-y-1">
      <img src={decorationSource(item, wrapped(item))} alt="" draggable={false}
        className={wrapped(item) ? "gift-wrap-in size-[120px] object-contain drop-shadow-lg" : "size-28 object-contain drop-shadow-lg"} />
      {!wrapped(item) && <span aria-hidden="true" className={"absolute bottom-0 left-0 grid size-8 place-items-center rounded-full shadow-md " +
        (opened.has(item.id) ? "bg-primary text-white" : "bg-[#fff6e8] text-[#350811]")}>
        {opened.has(item.id) ? <Check size={16} /> : <Link2 size={20} />}
      </span>}
    </span>,
    details(item) {
      const url = getMediaUrl(item);
      return <div className="flex items-center gap-3 bg-[#fff6e8] px-4 py-3 text-[#350811]">
        <Link2 size={18} /><h2 className="min-w-0 flex-1 truncate font-medium">{getLinkLabel(item)}</h2>
        {url && <a href={url.href} target="_blank" rel="noopener noreferrer" className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-primary px-3 py-2 text-sm text-white">
          Open link <ArrowUpRight size={16} />
        </a>}
      </div>;
    },
    tools: <>
      {active && <div className="ornament-tools">
        <LinkOrnamentActions label={getLinkLabel(active)} wrapped={gifts} onPreview={() => preview(active)} onDone={deselect} />
        {gifts ? <GiftWrapHotbar selected={active.giftWrapIndex ?? 0} onSelect={giftWrapIndex => restyle({ giftWrapIndex })} />
          : <OrnamentHotbar selected={getLinkOrnamentId(active.id, active.ornamentId)} restyling onSelect={choose} />}
      </div>}
      <button onClick={() => { deselect(); customize(true); }} aria-expanded={customizing}
        className="canvas-control inline-flex min-h-11 items-center justify-center gap-2 self-center rounded-lg px-3 text-sm font-medium md:bg-white/60">
        <Palette size={16} /> Customize {tree ? "tree" : gifts ? "gifts" : "globe"}
      </button>
    </>,
    panels: !viewing && customizing && <Customize {...props} choose={choose} suggest={media => {
      update([...items, create({ ...media, id: createId(), scale: 0.8, rotation: 0, x: 50, y: 50 })]);
      customize(false);
    }} />,
    footer: viewing && <div className="pointer-events-none fixed bottom-4 inset-x-4 z-40 flex flex-col items-end gap-2.5 md:inset-x-auto md:right-6 md:bottom-6">
      {(sender || recipient || note) && <div className="pointer-events-auto max-h-[18dvh] max-w-full overflow-auto rounded-2xl border border-white/60 bg-[#fffaf4]/95 p-4 text-black shadow-xl backdrop-blur-xl md:max-w-sm">
        <div className="flex flex-wrap gap-x-3 text-xs font-medium text-black/65">
          {sender && <span>From {sender}</span>}{recipient && <span>To {recipient}</span>}
        </div>
        {note && <p className="mt-1 text-sm whitespace-pre-wrap wrap-anywhere">{note}</p>}
      </div>}
      <button type="button" onClick={props.startNew} className="pointer-events-auto inline-flex min-h-10 items-center gap-2 rounded-full bg-[#fffaf4]/95 px-4 py-2 text-xs text-primary shadow-lg">
        <Sparkles size={14} /> Make your own tree
      </button>
    </div>,
  };
}
