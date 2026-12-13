import { useEffect, useEffectEvent, useState } from "react";
import { ArrowUpRight, Check, Link2, Palette, Sparkles } from "lucide-react";
import type { Scene, SceneProps } from "../src/app/use-scene";
import type { MediaItem } from "@/lib/bouquet";
import { createId } from "@/lib/utils";
import { CHRISTMAS_ARTWORK, needsLightInk } from "./artwork";
import { Customize } from "./Customize";
import { getLinkLabel, getMediaUrl } from "./links";
import { TREE_DECORATIONS, GIFT_WRAPS, decorationSource, getOrnament, giftStyle, isGift, getLinkOrnamentId, nextGiftPosition, nextTreeOrnamentPosition, type OrnamentId } from "./ornaments";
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
  const wrapped = (item: MediaItem) => isGift(item, gifts) && !unwrapped.has(item.id);
  const giftItems = items.filter(item => isGift(item, gifts));
  const pendingDecoration = pending && getOrnament(pending);
  const deselect = () => select(undefined);
  const create: Scene["create"] = (item, position) => {
    deselect();
    const choice = props.inputOpen ? pending : undefined;
    const wrapIndex = GIFT_WRAPS.findIndex(gift => gift.id === choice);
    return {
      ...item, ...(position ?? (gifts ? nextGiftPosition(items) : nextTreeOrnamentPosition(items))),
      ...(choice ? { ornamentId: choice } : {}),
      giftWrapIndex: wrapIndex >= 0 ? wrapIndex : items.length % GIFT_WRAPS.length,
    };
  };
  function choose(id: OrnamentId) {
    if (!active) {
      setPending(id);
      openInput();
      return;
    }
    const wrapIndex = GIFT_WRAPS.findIndex(gift => gift.id === id);
    if (id === getLinkOrnamentId(active.id, active.ornamentId)) return;
    update(items.map(item => item.id === active.id
      ? { ...item, ornamentId: id, ...(wrapIndex >= 0 ? { giftWrapIndex: wrapIndex } : {}) }
      : item));
  }
  const shortcut = useEffectEvent((event: KeyboardEvent) => {
    if (viewing || blocked || customizing || event.metaKey || event.altKey || event.ctrlKey ||
        (event.target instanceof Element && event.target.closest("input, textarea, [contenteditable], [popover]"))) return;
    if (event.key === "Escape") deselect();
    if (!/^[1-9]$/.test(event.key)) return;
    const index = Number(event.key) - 1;
    const choice = (gifts ? GIFT_WRAPS : TREE_DECORATIONS)[index];
    if (choice) choose(choice.id);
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
    ].filter(Boolean).join(" "),
    selected: active ? active.id : undefined,
    deselect, create,
    activate(item) {
      if (!viewing) return select(item.id);
      if (wrapped(item)) return unwrap(previous => new Set([...previous, item.id]));
      markOpened(previous => new Set([...previous, item.id]));
      preview(item);
    },
    wordmark: <span className="christmas-wordmark canvas-decoration block text-[clamp(1.75rem,5vw,4.5rem)] leading-[0.9] font-bold tracking-tight text-black">Merry<br />Linkmas</span>,
    inputDecoration: pendingDecoration && (
      <span className="inline-flex items-center gap-2 rounded-full bg-black/5 px-3 py-1 text-xs font-medium">
        <OrnamentIcon id={pendingDecoration.id} size={24} className="size-6 object-contain" />
        {pendingDecoration.label}
      </span>
    ),
    backdrop: <>
      <div className="absolute inset-0" onClick={deselect}>
        {!gifts && <img src={art.src} alt={art.label} className="size-full object-contain select-none" draggable={false} fetchPriority="high" />}
      </div>
      {viewing && items.length > 0 && !opened.size && (
        <p className="pointer-events-none absolute -bottom-6 left-1/2 z-10 w-max max-w-full -translate-x-1/2 rounded-full bg-[#fffaf4]/95 px-4 py-2 text-center text-sm text-black shadow-lg">
          {giftItems.length && !unwrapped.size ? "Tap a gift to unwrap" : "Tap an ornament to open a link"}
        </p>
      )}
    </>,
    label(item) {
      if (!viewing) return "Edit " + getLinkLabel(item) + (wrapped(item) ? " gift" : " ornament") + ". Use arrow keys to move.";
      return wrapped(item) ? "Unwrap gift " + (giftItems.indexOf(item) + 1) : "Open " + getLinkLabel(item);
    },
    marker: item => <span className="relative block motion-safe:transition-transform motion-safe:hover:-translate-y-1">
      <img key={wrapped(item) ? "wrap" : "ornament"} src={decorationSource(item, wrapped(item))} alt="" draggable={false}
        className={"gift-wrap-in object-contain drop-shadow-lg " + (wrapped(item) ? "size-[120px]" : "size-28")} />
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
      <div className="ornament-tools">
        {active && <LinkOrnamentActions label={getLinkLabel(active)} wrapped={wrapped(active)} onPreview={() => preview(active)} onDone={deselect} />}
        {gifts ? <GiftWrapHotbar selected={active ? giftStyle(active).id : null} onSelect={choose} />
          : <OrnamentHotbar selected={active ? getLinkOrnamentId(active.id, active.ornamentId) : null} restyling={!!active} onSelect={choose} />}
      </div>
      <button onClick={() => { deselect(); customize(true); }} aria-expanded={customizing}
        className="customize-button canvas-control inline-flex min-h-11 items-center justify-center gap-2 self-center rounded-lg px-3 text-sm font-medium md:bg-white/60">
        <Palette size={16} /> Customize {tree ? "tree" : gifts ? "gifts" : "globe"}
      </button>
    </>,
    panels: !viewing && customizing && <Customize {...props} suggest={media => {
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
