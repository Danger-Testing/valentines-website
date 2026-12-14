import { useEffect, useEffectEvent, useRef, useState } from "react";
import { ArrowLeft, ArrowUpRight, Link2, Palette, Plus, Sparkles } from "lucide-react";
import type { Scene, SceneProps } from "../src/app/use-scene";
import type { MediaItem } from "@/lib/bouquet";
import { createId } from "@/lib/utils";
import { CHRISTMAS_ARTWORK, needsLightInk } from "./artwork";
import { Customize } from "./Customize";
import { TreeLinkPreview } from "./TreeLinkPreview";
import { getLinkLabel, getMediaUrl } from "./links";
import { TREE_DECORATIONS, GIFT_WRAPS, decorationSource, getOrnament, giftStyle, isGift, getLinkOrnamentId, nextGiftPosition, nextTreeOrnamentPosition, type OrnamentId } from "./ornaments";
import { GiftWrapHotbar, LinkOrnamentActions, OrnamentHotbar, OrnamentIcon } from "./TreeOrnaments";

export function useScene(props: SceneProps): Scene {
  const { items, viewing, artwork, showLinks, customize, customizing, blocked, update, openInput, preview, sender, recipient, note } = props;
  const [selectedId, select] = useState<string>();
  const [pending, setPending] = useState<OrnamentId>();
  const [opened, markOpened] = useState(new Set<string>());
  const [expanded, expand] = useState<string>();
  const unwrapSound = useRef<HTMLAudioElement>(null);
  const art = CHRISTMAS_ARTWORK.find(option => option.id === artwork) ?? CHRISTMAS_ARTWORK[0];
  const gifts = art.id === "present";
  const tree = art.id === "tree";
  const active = !viewing && items.find(item => item.id === selectedId);
  const wrapped = (item: MediaItem) => isGift(item, gifts) && !(viewing && opened.has(item.id));
  const revealed = (item: MediaItem) => showLinks || expanded === item.id || (viewing && opened.has(item.id));
  const giftItems = items.filter(item => isGift(item, gifts));
  const pendingDecoration = !showLinks && pending && getOrnament(pending);
  const deselect = () => { select(undefined); expand(undefined); };
  function reveal(item: MediaItem) {
    const url = getMediaUrl(item);
    if (showLinks) return url ? preview(item) : undefined;
    if (expanded === item.id) return url ? preview(item) : expand(undefined);
    if (!url && !isGift(item, gifts)) return preview(item);
    if (viewing && !opened.has(item.id)) {
      const sound = unwrapSound.current;
      if (sound && isGift(item, gifts) && !blocked && !document.hidden) {
        sound.currentTime = 0;
        void sound.play().catch(() => {});
      }
      markOpened(previous => new Set([...previous, item.id]));
    }
    expand(item.id);
  }
  const create: Scene["create"] = (item, position) => {
    expand(undefined);
    select(item.id);
    const choice = !showLinks && props.inputOpen ? pending : undefined;
    const wrapIndex = GIFT_WRAPS.findIndex(gift => gift.id === choice);
    return {
      ...item, ...(position ?? (gifts ? nextGiftPosition(items) : nextTreeOrnamentPosition(items))),
      ...(choice ? { ornamentId: choice } : {}),
      giftWrapIndex: wrapIndex >= 0 ? wrapIndex : items.length % GIFT_WRAPS.length,
    };
  };
  function choose(id: OrnamentId) {
    expand(undefined);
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
    if (blocked || customizing || event.metaKey || event.altKey || event.ctrlKey ||
        (event.target instanceof Element && event.target.closest("input, textarea, [contenteditable], [popover]"))) return;
    if (event.key === "Escape") {
      if (props.recipientPreview && !expanded) props.recipientPreview.close();
      else deselect();
      return;
    }
    if (viewing || showLinks || !/^[1-9]$/.test(event.key)) return;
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
      showLinks && "tree-shows-links",
      active && !showLinks && "bouquet-tree-editing-item",
    ].filter(Boolean).join(" "),
    selected: active && !expanded ? active.id : undefined,
    deselect, create,
    resetReveals() {
      deselect();
      markOpened(new Set());
    },
    activate(item) {
      if (viewing || expanded === item.id) return reveal(item);
      expand(undefined);
      select(item.id);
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
        <p className="pointer-events-none absolute top-full left-1/2 z-10 mt-1 w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-full bg-[#fffaf4]/95 px-4 py-2 text-center text-sm text-black shadow-lg">
          {showLinks ? "Tap a link to open it" : giftItems.length === items.length ? "Tap a gift to unwrap" : giftItems.length ? "Tap a gift or ornament" : "Tap an ornament to preview"}
        </p>
      )}
    </>,
    label(item) {
      if (revealed(item) && !getMediaUrl(item)) return "Link unavailable";
      if (expanded === item.id || (showLinks && viewing)) return "Open " + getLinkLabel(item);
      if (!viewing) return "Edit " + getLinkLabel(item) + (showLinks ? " link" : wrapped(item) ? " gift" : " ornament") + ". Use arrow keys to move.";
      return wrapped(item) ? "Unwrap gift " + (giftItems.indexOf(item) + 1) : "Preview " + getLinkLabel(item);
    },
    markerStyle(item) {
      if (expanded !== item.id) return;
      // Keep the open card upright, readable and inside the centered player.
      const edge = "50vw - var(--preview-half) - .5rem";
      return {
        left: `clamp(calc(50% - (${edge})), ${item.x}%, calc(50% + (${edge})))`,
        top: `clamp(2.5rem, ${item.y}%, max(2.5rem, 100% - 2.5rem))`,
        transform: "translate(-50%, -50%)", zIndex: 35,
      };
    },
    marker(item) {
      if (revealed(item)) {
        const url = getMediaUrl(item);
        if (!url) return <span className="tree-link-preview gift-wrap-in text-sm" data-expanded={expanded === item.id}>Link unavailable</span>;
        return <TreeLinkPreview player={props.player} item={item} url={url} expanded={expanded === item.id} />;
      }
      return <span className="relative block motion-safe:transition-transform motion-safe:hover:-translate-y-1">
        <img src={decorationSource(item, gifts)} alt="" draggable={false}
          className={"gift-wrap-in object-contain drop-shadow-lg " + (wrapped(item) ? "size-[120px]" : "size-28")} />
        {!viewing && !wrapped(item) && <span aria-hidden="true" className="absolute bottom-0 left-0 grid size-8 place-items-center rounded-full bg-[#fff6e8] text-[#350811] shadow-md">
          <Link2 size={20} />
        </span>}
      </span>;
    },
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
        {active && <LinkOrnamentActions label={getLinkLabel(active)} kind={showLinks ? "link" : wrapped(active) ? "gift" : "ornament"}
          onPreview={() => reveal(active)} onDone={deselect} />}
        {showLinks ? !active && !props.inputOpen && (
          <button type="button" onClick={openInput}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#fffaf4] px-5 text-sm font-medium text-primary shadow-lg hover:bg-white">
            <Plus aria-hidden="true" size={16} />Add link
          </button>
        ) : gifts ? <GiftWrapHotbar selected={active ? giftStyle(active).id : null} onSelect={choose} />
          : <OrnamentHotbar selected={active ? getLinkOrnamentId(active.id, active.ornamentId) : null} restyling={!!active} onSelect={choose} />}
      </div>
      <button onClick={() => { deselect(); customize(true); }} aria-expanded={customizing}
        className="customize-button canvas-control inline-flex min-h-11 items-center justify-center gap-2 self-center rounded-lg px-3 text-sm font-medium md:bg-white/60">
        <Palette size={16} /><span>Customize<span className="tree-action-suffix"> {tree ? "tree" : gifts ? "gifts" : "globe"}</span></span>
      </button>
    </>,
    panels: viewing ? (!showLinks && giftItems.length > 0 && <audio ref={unwrapSound} src="/christmas/unwrap.mp3" preload="auto" />) : customizing && <Customize {...props} suggest={media => {
      update([...items, create({ ...media, id: createId(), scale: 0.8, rotation: 0, x: 50, y: 50 })]);
      customize(false);
    }} />,
    footer: viewing && <div className="pointer-events-none fixed bottom-4 inset-x-4 z-40 flex flex-col items-end gap-2.5 md:inset-x-auto md:right-6 md:bottom-6">
      {(sender || recipient || note) && <div className="tree-note pointer-events-auto max-h-[18dvh] max-w-full overflow-auto rounded-2xl border border-white/60 bg-[#fffaf4]/95 p-4 text-black shadow-xl backdrop-blur-xl">
        <div className="flex flex-wrap gap-x-3 text-xs font-medium text-black/65">
          {sender && <span>From {sender}</span>}{recipient && <span>To {recipient}</span>}
        </div>
        {note && <p className="mt-1 text-sm whitespace-pre-wrap wrap-anywhere">{note}</p>}
      </div>}
      {props.recipientPreview ? (
        <div className="pointer-events-auto flex items-center gap-3 rounded-full bg-[#fffaf4] py-1.5 pr-1.5 pl-4 text-sm shadow-lg">
          <span role="status" className="text-xs text-[#350811]">Recipient preview</span>
          <button type="button" autoFocus onClick={props.recipientPreview.close}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-primary px-3 font-medium text-white hover:bg-primary-hover">
            <ArrowLeft aria-hidden="true" size={16} /> {props.recipientPreview.backLabel}
          </button>
        </div>
      ) : <button type="button" onClick={props.startNew} className="pointer-events-auto inline-flex min-h-10 items-center gap-2 rounded-full bg-[#fffaf4]/95 px-4 py-2 text-xs text-primary shadow-lg">
        <Sparkles size={14} /> Make your own tree
      </button>}
    </div>,
  };
}
