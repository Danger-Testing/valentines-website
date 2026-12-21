import { useEffect, useEffectEvent, useRef, useState } from "react";
import { ArrowLeft, ArrowUpRight, Link2, Palette, Plus } from "lucide-react";
import type { Scene, SceneProps } from "../src/app/use-scene";
import type { MediaItem, Point } from "@/lib/bouquet";
import { createId } from "@/lib/utils";
import { CHRISTMAS_ARTWORK, isTreeArtwork, needsLightInk } from "./artwork";
import { Customize, type StylePreview } from "./Customize";
import { PreviewClose } from "./PreviewClose";
import { TreeLinkPreview } from "./TreeLinkPreview";
import { getLinkLabel, getMediaUrl } from "./links";
import { TREE_DECORATIONS, TREE_ORNAMENTS, GIFT_WRAPS, decorationSource, getOrnament, giftStyle, isGift, getLinkOrnamentId, nextGiftPosition, nextTreeOrnamentPosition, revealSound, type OrnamentId } from "./ornaments";
import { GiftWrapHotbar, LinkOrnamentActions, OrnamentHotbar, OrnamentIcon } from "./TreeOrnaments";

// Lights climb the tree from its lower branches to its tip.
const LIGHTS = [
  [23, 87], [40, 90], [62, 89], [77, 84], [69, 76], [54, 79], [37, 77],
  [29, 70], [44, 66], [60, 68], [71, 62], [56, 56], [40, 53], [34, 48],
  [50, 45], [62, 42], [55, 35], [43, 32], [51, 23], [50, 13],
];

export function useScene(props: SceneProps): Scene {
  const { items, viewing, artwork, showLinks, customize, customizing, blocked, update, openInput, preview, sender, recipient, note } = props;
  const [selectedId, select] = useState<string>();
  const [pending, setPending] = useState<{ id: OrnamentId; position?: Point }>();
  const [stylePreview, setStylePreview] = useState<StylePreview>();
  const sample = customizing ? stylePreview : undefined;
  const [opened, markOpened] = useState(new Set<string>());
  const [expanded, expand] = useState<string>();
  const sounds = useRef(new Map<string, HTMLAudioElement>());
  const art = CHRISTMAS_ARTWORK.find(option => option.id === (sample?.artwork ?? artwork)) ?? CHRISTMAS_ARTWORK[0];
  const gifts = art.id === "present";
  const tree = isTreeArtwork(art.id);
  const active = !viewing && items.find(item => item.id === selectedId);
  const wrapped = (item: MediaItem) => isGift(item, gifts) && !(viewing && opened.has(item.id));
  const revealed = (item: MediaItem) => showLinks || expanded === item.id || (viewing && opened.has(item.id));
  const giftItems = items.filter(item => isGift(item, gifts));
  const clips = viewing && !showLinks ? new Set(items.map(item => revealSound(item, gifts))) : null;
  const pendingDecoration = !showLinks && (active
    ? gifts ? giftStyle(active) : getOrnament(getLinkOrnamentId(active.id, active.ornamentId))
    : pending && getOrnament(pending.id));
  const complete = viewing && !showLinks && items.length > 0 && items.every(item => opened.has(item.id));
  const waiting = viewing && !showLinks && items.length > 0 && !complete;
  const [swing, setSwing] = useState<{ id: string }>();
  const swingingImage = useRef<HTMLImageElement>(null);
  function settle(item: MediaItem) {
    if (!showLinks && !isGift(item, gifts)) setSwing({ id: item.id });
  }
  useEffect(() => {
    if (!swing || !swingingImage.current || !matchMedia("(prefers-reduced-motion: no-preference)").matches) return;
    const motion = swingingImage.current.animate(
      [0, 12, -8, 5, -3, 1, 0].map(angle => ({
        transform: `rotate(${angle}deg)`, transformOrigin: "50% 6%", easing: "ease-in-out",
      })), 1100);
    return () => motion.cancel();
  }, [swing]);
  const deselect = () => { select(undefined); expand(undefined); };
  function reveal(item: MediaItem) {
    const url = getMediaUrl(item);
    if (showLinks) return url ? preview(item) : undefined;
    if (expanded === item.id) return url ? preview(item) : expand(undefined);
    if (!url && !viewing && !isGift(item, gifts)) return preview(item);
    if (viewing && !opened.has(item.id)) {
      const sound = sounds.current.get(revealSound(item, gifts));
      if (sound && !blocked && !document.hidden) {
        // A quick sequence of taps should never pile up several effects.
        for (const other of sounds.current.values()) {
          if (other !== sound && !other.paused) other.pause();
        }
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
    const placement = !showLinks && props.inputOpen ? pending : undefined;
    // Direct pastes skip the picker. Store the choice so it survives a reload.
    const pasted = !props.inputOpen && !position && !customizing && !gifts && !showLinks;
    const choice = pasted ? TREE_ORNAMENTS[Math.floor(Math.random() * TREE_ORNAMENTS.length)].id : placement?.id;
    const wrapIndex = GIFT_WRAPS.findIndex(gift => gift.id === choice);
    const placed = {
      ...item, ...(position ?? placement?.position ?? (gifts ? nextGiftPosition(items) : nextTreeOrnamentPosition(items))),
      ...(choice ? { ornamentId: choice } : {}),
      giftWrapIndex: wrapIndex >= 0 ? wrapIndex : items.length % GIFT_WRAPS.length,
    };
    settle(placed);
    return placed;
  };
  function choose(id: OrnamentId, position?: Point) {
    expand(undefined);
    if (!active || position) {
      select(undefined);
      setPending({ id, position });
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
        (event.target instanceof Element && event.target.closest("input, textarea, [contenteditable], [popover], dialog"))) return;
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
      needsLightInk(sample?.background ?? props.background) && "bouquet-dark-canvas",
      showLinks && "tree-shows-links",
      viewing && items.some(item => item.y >= 90) && "tree-low-decorations",
    ].filter(Boolean).join(" "),
    previewBackground: sample?.background,
    onMoveEnd: settle,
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
    wordmark: <span className="christmas-wordmark block text-[clamp(1.5rem,4vw,3.5rem)] leading-[0.9] font-bold tracking-tight">Merry<br />Linkmas</span>,
    inputDecoration: pendingDecoration && (
      <span className="inline-flex items-center gap-2 rounded-full bg-black/5 px-3 py-1 text-xs font-medium">
        <OrnamentIcon id={pendingDecoration.id} size={24} className="size-6 object-contain" />
        {pendingDecoration.label}
      </span>
    ),
    backdrop: <div className="absolute inset-0" data-lit={complete && tree || undefined} onClick={deselect}>
      {!gifts && <img src={art.src} alt={tree ? `${art.label} Christmas tree` : art.label} className="size-full object-contain select-none" draggable={false} fetchPriority="high" />}
      {complete && tree && LIGHTS.map(([x, y], index) => (
        <span key={index} aria-hidden="true" className="tree-light"
          style={{ left: x + "%", top: y + "%", animationDelay: index * 36 + "ms" }} />
      ))}
    </div>,
    label(item) {
      if (revealed(item) && !getMediaUrl(item)) return "Link unavailable";
      if (expanded === item.id || (showLinks && viewing)) return "Open " + getLinkLabel(item);
      if (!viewing) return "Edit " + getLinkLabel(item) + (showLinks ? " link" : wrapped(item) ? " gift" : " ornament") + ". Use arrow keys to move.";
      return wrapped(item) ? "Unwrap gift " + (giftItems.indexOf(item) + 1) : "Preview " + getLinkLabel(item);
    },
    markerStyle(item) {
      if (expanded !== item.id) return;
      return { transform: "translate(-50%, -50%)", zIndex: 35 };
    },
    markerControls(item) {
      return expanded === item.id && <PreviewClose item={item} onClose={() => expand(undefined)} />;
    },
    marker(item) {
      if (revealed(item)) {
        const url = getMediaUrl(item);
        if (!url) return <span className="tree-link-preview gift-wrap-in text-sm" data-expanded={expanded === item.id}>Link unavailable</span>;
        return <TreeLinkPreview player={props.player} item={item} url={url} expanded={expanded === item.id} />;
      }
      return <span className="relative block motion-safe:transition-transform motion-safe:hover:-translate-y-1">
        <img ref={swing?.id === item.id ? swingingImage : undefined} src={decorationSource(item, gifts)} alt="" draggable={false}
          className={"tree-decoration gift-wrap-in object-contain drop-shadow-lg " + (wrapped(item) ? "size-[120px]" : "size-28")} />
        {!viewing && !wrapped(item) && <span aria-hidden="true" className="ornament-link-badge absolute bottom-0 left-0 grid size-8 place-items-center rounded-full bg-[#fff6e8] text-[#350811] shadow-md">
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
      <div className="ornament-tools" data-has-items={items.length > 0 || undefined}>
        {active && <LinkOrnamentActions label={getLinkLabel(active)} kind={showLinks ? "link" : wrapped(active) ? "gift" : "ornament"}
          onRemove={() => { update(items.filter(item => item.id !== active.id)); deselect(); }}
          onChangeLink={() => props.changeLink(active.id, getMediaUrl(active)?.href ?? "")}
          onPreview={() => reveal(active)} onDone={deselect} />}
        {showLinks ? !active && !props.inputOpen && (
          <button type="button" onClick={openInput}
            className="tree-add-link inline-flex min-h-11 items-center gap-2 rounded-xl px-5 text-sm font-medium">
            <Plus aria-hidden="true" size={16} />Add link
          </button>
        ) : gifts ? <GiftWrapHotbar canvasRect={props.canvasRect} selected={active ? giftStyle(active).id : null} onSelect={choose} />
          : <OrnamentHotbar key={props.player?.auth.current?.id} player={props.player} canvasRect={props.canvasRect} selected={active ? getLinkOrnamentId(active.id, active.ornamentId) : null} restyling={!!active} onSelect={choose} />}
      </div>
      <button onClick={() => { deselect(); customize(true); }} aria-expanded={customizing}
        className="customize-button inline-flex min-h-11 items-center justify-center gap-2 self-center rounded-lg px-3 text-sm font-medium">
        <Palette size={16} /><span>Customize<span className="tree-action-suffix"> {tree ? "tree" : gifts ? "gifts" : "globe"}</span></span>
      </button>
    </>,
    panels: viewing ? (clips && [...clips].map(src => (
      <audio key={src} src={src} preload="auto" ref={node => {
        if (node) sounds.current.set(src, node);
        else sounds.current.delete(src);
      }} />
    ))) : customizing && <Customize {...props} onPreview={setStylePreview} suggest={media => {
      update([...items, create({ ...media, id: createId(), scale: 0.8, rotation: 0, x: 50, y: 50 })]);
      customize(false);
    }} />,
    footer: viewing && <div className="tree-footer">
      {items.length > 0 && (
        <p className="tree-hint text-center text-sm" aria-live="polite">
          {complete ? "Merry Christmas!" : opened.size ? `${opened.size} of ${items.length} opened` :
            showLinks ? "Tap a link to open it" : giftItems.length === items.length ? "Tap a gift to unwrap" : giftItems.length ? "Tap a gift or ornament" : "Tap an ornament to preview"}
        </p>
      )}
      {(sender || recipient || note) && <div className="tree-note">
        <div className="flex flex-wrap gap-x-3 text-sm font-medium">
          {sender && <span>From {sender}</span>}{recipient && <span>To {recipient}</span>}
        </div>
        {note && <p className="mt-1 text-sm whitespace-pre-wrap wrap-anywhere" aria-live="polite">
          {waiting ? "Open everything for a message" : <span className={complete ? "tree-message" : undefined}>{note}</span>}
        </p>}
      </div>}
      {props.recipientPreview && (
        <div className="tree-return flex items-center gap-3 text-sm">
          <span role="status" className="sr-only lg:not-sr-only text-xs opacity-75">Recipient preview</span>
          <button type="button" autoFocus onClick={props.recipientPreview.close}
            aria-label={props.recipientPreview.backLabel}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-primary px-4 font-medium text-white hover:bg-primary-hover">
            <ArrowLeft aria-hidden="true" size={16} /><span>{props.recipientPreview.backLabel}</span>
          </button>
        </div>
      )}
    </div>,
  };
}
