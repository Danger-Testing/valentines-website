import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import type { Point } from "@/lib/bouquet";
import { PointerDrag } from "@/lib/pointer-gestures";
import { ChevronLeft, ChevronRight, Grid2X2, Pencil, Plus, Trash2, X } from "lucide-react";
import type { Player } from "@/lib/use-appstar-player";
import { PaintOrnament } from "./PaintOrnament";
import { GIFT_WRAPS, TREE_DECORATIONS, TREE_ORNAMENTS, getOrnament, ornamentSource, type OrnamentId } from "./ornaments";

export function OrnamentIcon({ id, size = 40, className }: { id: OrnamentId; size?: number; className?: string }) {
  return (
    <img
      src={ornamentSource(id)}
      alt=""
      width={size}
      height={size}
      className={className}
      draggable={false}
    />
  );
}

type TrayProps = {
  canvasRect: () => DOMRect | undefined;
  onSelect: (id: OrnamentId, position?: Point) => void;
  selected: OrnamentId | null;
};

function dropPoint(event: PointerEvent, rect?: DOMRect): Point | undefined {
  if (!rect?.width || !rect.height) return;
  const x = (event.clientX - rect.left) / rect.width;
  const y = (event.clientY - rect.top) / rect.height;
  if (x < 0 || x > 1 || y < 0 || y > 1) return;
  const percent = (n: number) => Math.max(5, Math.min(95, n * 100));
  return { x: percent(x), y: percent(y) };
}

function TrayButton({ option: { id, label, painting }, index, selected, canvasRect, onSelect }: TrayProps & {
  option: NonNullable<ReturnType<typeof getOrnament>>;
  index: number;
}) {
  const gesture = useRef<PointerDrag | null>(null);
  const swipe = useRef<{ row: HTMLElement; start: number; bounds: DOMRect } | null>(null);
  const suppressClick = useRef(false);
  const [ghost, setGhost] = useState<{ x: number; y: number; over: boolean }>();

  function endSwipe(restore: boolean) {
    if (!swipe.current) return;
    const { row, start } = swipe.current;
    if (restore) row.scrollLeft = start;
    row.style.removeProperty("scroll-snap-type");
    swipe.current = null;
  }

  function finish(event: PointerEvent<HTMLButtonElement>) {
    const result = gesture.current?.end(event.pointerId);
    if (!result) return;
    endSwipe(event.type !== "pointerup");
    gesture.current = null;
    setGhost(undefined);
    if (!result.moved || event.type !== "pointerup") return;
    const position = dropPoint(event, canvasRect());
    if (position) onSelect(id, position);
  }

  return <>
    <button
      type="button"
      className="ornament-slot"
      aria-label={label}
      aria-pressed={selected === id}
      aria-keyshortcuts={index < 9 ? String(index + 1) : undefined}
      title={`${label}${index < 9 ? ` (${index + 1})` : ""}\nInspired by ${painting}`}
      onPointerDown={event => {
        if (!event.isPrimary || event.button !== 0) return;
        suppressClick.current = false;
        gesture.current = new PointerDrag(event);
        event.currentTarget.setPointerCapture(event.pointerId);
        // In landscape the tree and the scrollable tray share a horizontal
        // axis. Track the swipe until the finger leaves the row for the tree.
        const row = event.currentTarget.parentElement;
        if (event.pointerType === "touch" && row && getComputedStyle(event.currentTarget).touchAction === "pinch-zoom") {
          swipe.current = { row, start: row.scrollLeft, bounds: row.getBoundingClientRect() };
        }
      }}
      onPointerMove={event => {
        const delta = gesture.current?.move(event);
        if (!delta) return;
        suppressClick.current = true;
        if (swipe.current) {
          const { row, start, bounds } = swipe.current;
          if (event.clientX >= bounds.left && event.clientY >= bounds.top && event.clientY <= bounds.bottom) {
            row.style.scrollSnapType = "none";
            row.scrollLeft = start - delta.x;
            return;
          }
          endSwipe(true);
        }
        setGhost({ x: event.clientX, y: event.clientY, over: !!dropPoint(event, canvasRect()) });
      }}
      onPointerUp={finish}
      onPointerCancel={finish}
      onLostPointerCapture={finish}
      onKeyDown={event => {
        if (event.key === "Escape" && gesture.current) {
          event.stopPropagation();
          suppressClick.current = true;
          endSwipe(true);
          gesture.current = null;
          setGhost(undefined);
        }
      }}
      onClick={event => {
        if (!event.detail || !suppressClick.current) onSelect(id);
      }}
    >
      <OrnamentIcon id={id} className="ornament-slot-icon" />
    </button>
    {ghost && createPortal(
      <span className="tray-ghost" aria-hidden="true" data-over={ghost.over} style={{ left: ghost.x, top: ghost.y }}>
        <OrnamentIcon id={id} size={56} className="size-full object-contain" />
      </span>, document.body)}
  </>;
}

const showOrnamentGenerator = false;

export function OrnamentHotbar({
  selected,
  restyling,
  onSelect,
  canvasRect,
  player,
}: TrayProps & {
  player: Player | null;
  restyling: boolean;
}) {
  const [painting, setPainting] = useState(false);
  const [recent, setRecent] = useState<OrnamentId>();
  const custom = getOrnament(selected?.startsWith("glass1:") ? selected : recent ?? "");
  const slotsRef = useRef<HTMLDivElement>(null);
  const palette = useRef<HTMLDialogElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);
  const updateScrollButtons = useCallback(() => {
    const slots = slotsRef.current;
    if (!slots) return;
    setAtStart(slots.scrollLeft <= 1);
    setAtEnd(slots.scrollLeft + slots.clientWidth >= slots.scrollWidth - 1);
  }, []);

  useEffect(() => {
    const slots = slotsRef.current;
    if (!slots) return;
    const observer = new ResizeObserver(updateScrollButtons);
    observer.observe(slots);
    updateScrollButtons();
    return () => observer.disconnect();
  }, [updateScrollButtons, custom?.id]);

  useEffect(() => {
    if (!selected) return;
    const slots = slotsRef.current;
    const activeSlot = slots?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!slots || !activeSlot) return;
    activeSlot.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [selected]);

  const scroll = (direction: -1 | 1) => {
    const slots = slotsRef.current;
    if (slots) slots.scrollBy({ left: direction * slots.clientWidth, behavior: "smooth" });
  };

  return (
    <div id="tree-ornament-hotbar" className="ornament-hotbar" data-restyling={restyling ? "" : undefined} role="group" aria-labelledby="tree-ornament-hint">
      <span id="tree-ornament-hint" className="ornament-hint rounded-full px-3 py-1 text-xs font-medium" aria-live="polite">
        {restyling ? "Change the gift or ornament" : "Tap or drag a decoration, or paste a link"}
      </span>
      <div className="ornament-carousel">
        <button type="button" className="ornament-scroll" aria-label="Previous decorations" disabled={atStart} onClick={() => scroll(-1)}>
          <ChevronLeft aria-hidden="true" size={20} />
        </button>
      <div ref={slotsRef} className="ornament-slots ornament-slots-scroll" onScroll={updateScrollButtons}>
        {custom && <TrayButton key={custom.id} option={custom} index={TREE_DECORATIONS.length}
          {...{ selected, canvasRect, onSelect }} />}
        {TREE_DECORATIONS.map((option, index) => (
          <TrayButton key={option.id} {...{ option, index, selected, canvasRect, onSelect }} />
        ))}
      </div>
        <button type="button" className="ornament-scroll" aria-label="Next decorations" disabled={atEnd} onClick={() => scroll(1)}>
          <ChevronRight aria-hidden="true" size={20} />
        </button>
        <button type="button" className="decoration-grid-button" aria-label="All decorations" aria-haspopup="dialog"
          onClick={() => palette.current?.showModal()}>
          <Grid2X2 aria-hidden="true" size={20} />
        </button>
        {showOrnamentGenerator && (
          <button type="button" className="paint-button" aria-label="Generate ornament" title="Generate ornament with Appstar" aria-haspopup="dialog"
            onClick={() => setPainting(true)}>
            <Plus aria-hidden="true" size={21} />
          </button>
        )}
      </div>
      {showOrnamentGenerator && painting && <PaintOrnament key={player?.auth.current?.id} player={player} restyling={restyling}
        onClose={() => setPainting(false)} onUse={id => {
          setRecent(id);
          setPainting(false);
          slotsRef.current?.scrollTo({ left: 0 });
          onSelect(id);
        }} />}
      <dialog ref={palette} aria-labelledby="decoration-title" className="decoration-sheet"
        onClick={event => { if (event.target === event.currentTarget) palette.current?.close(); }}>
        <div className="px-4 pb-4">
          <div className="sticky top-0 flex items-center justify-between bg-[#fffaf4] py-2">
            <h2 id="decoration-title" className="font-medium">{restyling ? "Change decoration" : "Choose a decoration"}</h2>
            <button type="button" className="grid size-11 place-items-center rounded-full bg-black/5"
              aria-label="Close decorations" onClick={() => palette.current?.close()}><X size={20} /></button>
          </div>
          {([["Ornaments", custom ? [custom, ...TREE_ORNAMENTS] : TREE_ORNAMENTS], ["Gifts", GIFT_WRAPS]] as const).map(([name, options]) => (
            <fieldset key={name} className="min-w-0 mb-3">
              <legend className="mb-2 text-sm text-black/65">{name}</legend>
              <div className="decoration-grid">
                {options.map(({ id, label }) => (
                  <button type="button" key={id} aria-label={label} aria-pressed={id === selected}
                    className="grid min-h-14 place-items-center rounded-xl bg-black/5 aria-pressed:bg-primary/10 aria-pressed:ring-2 aria-pressed:ring-primary"
                    onClick={() => { palette.current?.close(); onSelect(id); }}>
                    <OrnamentIcon id={id} size={44} className="size-11 object-contain" />
                  </button>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
      </dialog>
    </div>
  );
}

export function GiftWrapHotbar({ selected, onSelect, canvasRect }: TrayProps) {
  return (
    <div id="tree-ornament-hotbar" className="ornament-hotbar" data-restyling="" role="group" aria-labelledby="gift-wrap-hint">
      <span id="gift-wrap-hint" className="ornament-hint rounded-full px-3 py-1 text-xs font-medium" aria-live="polite">
        {selected === null ? "Pick a gift to add a link" : "Change the wrapping"}
      </span>
      <div className="ornament-slots">
        {GIFT_WRAPS.map((option, index) => (
          <TrayButton key={option.id} {...{ option, index, selected, canvasRect, onSelect }} />
        ))}
      </div>
    </div>
  );
}

const EDIT_ACTION = "inline-flex min-h-11 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2.5 font-medium hover:bg-current/10 transition-colors cursor-pointer";

export function LinkOrnamentActions({
  label,
  kind,
  onPreview,
  onChangeLink,
  onRemove,
  onDone,
}: {
  label: string;
  kind: "gift" | "ornament" | "link";
  onPreview: () => void;
  onChangeLink: () => void;
  onRemove: () => void;
  onDone: () => void;
}) {
  return (
    <div className="ornament-actions flex max-w-full items-center gap-0.5 rounded-xl border border-transparent px-1.5 text-xs" role="group" aria-label={`Edit ${kind} for ${label}`}>
      <button type="button" className="remove-decoration shrink-0 size-11 place-items-center rounded-xl" aria-label="Remove item" onClick={onRemove}>
        <Trash2 aria-hidden="true" size={17} />
      </button>
      <button type="button" onClick={onChangeLink} aria-label={`Change link for ${label}`} title="Change link"
        className="change-link flex min-h-11 min-w-0 max-w-[14rem] items-center gap-1.5 rounded-xl px-2 hover:bg-white/10">
        <Pencil aria-hidden="true" size={14} className="shrink-0" />
        <span className="truncate font-medium">{label}</span>
      </button>
      <span aria-hidden="true" className="h-5 w-px shrink-0 bg-current/20" />
      <button type="button" className={EDIT_ACTION} onClick={onPreview}>
        Preview link
      </button>
      <button type="button" className={EDIT_ACTION} onClick={onDone}>
        Done
      </button>
    </div>
  );
}
