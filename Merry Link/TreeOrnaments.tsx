import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Grid2X2, Link2, Trash2, X } from "lucide-react";
import { GIFT_WRAPS, TREE_DECORATIONS, TREE_ORNAMENTS, ornamentSource, type OrnamentId } from "./ornaments";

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

export function OrnamentHotbar({
  selected,
  restyling,
  onSelect,
}: {
  selected: OrnamentId | null;
  restyling: boolean;
  onSelect: (id: OrnamentId) => void;
}) {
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
  }, [updateScrollButtons]);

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
        {restyling ? "Change the gift or ornament" : "Pick a gift or ornament to add a link"}
      </span>
      <div className="ornament-carousel">
        <button type="button" className="ornament-scroll" aria-label="Previous decorations" disabled={atStart} onClick={() => scroll(-1)}>
          <ChevronLeft aria-hidden="true" size={20} />
        </button>
      <div ref={slotsRef} className="ornament-slots ornament-slots-scroll" onScroll={updateScrollButtons}>
        {TREE_DECORATIONS.map(({ id, label, painting }, index) => (
          <button
            key={id}
            type="button"
            className="ornament-slot"
            aria-label={label}
            aria-pressed={selected === id}
            aria-keyshortcuts={index < 9 ? String(index + 1) : undefined}
            title={`${label}${index < 9 ? ` (${index + 1})` : ""}\nInspired by ${painting}`}
            onClick={() => onSelect(id)}
          >
            <OrnamentIcon id={id} className="ornament-slot-icon" />
          </button>
        ))}
      </div>
        <button type="button" className="ornament-scroll" aria-label="Next decorations" disabled={atEnd} onClick={() => scroll(1)}>
          <ChevronRight aria-hidden="true" size={20} />
        </button>
        <button type="button" className="decoration-grid-button" aria-label="All decorations" aria-haspopup="dialog"
          onClick={() => palette.current?.showModal()}>
          <Grid2X2 aria-hidden="true" size={20} />
        </button>
      </div>
      <dialog ref={palette} aria-labelledby="decoration-title" className="decoration-sheet"
        onClick={event => { if (event.target === event.currentTarget) palette.current?.close(); }}>
        <div className="px-4 pb-4">
          <div className="sticky top-0 flex items-center justify-between bg-[#fffaf4] py-2">
            <h2 id="decoration-title" className="font-medium">{restyling ? "Change decoration" : "Choose a decoration"}</h2>
            <button type="button" className="grid size-11 place-items-center rounded-full bg-black/5"
              aria-label="Close decorations" onClick={() => palette.current?.close()}><X size={20} /></button>
          </div>
          {([["Ornaments", TREE_ORNAMENTS], ["Gifts", GIFT_WRAPS]] as const).map(([name, options]) => (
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

export function GiftWrapHotbar({ selected, onSelect }: { selected: OrnamentId | null; onSelect: (id: OrnamentId) => void }) {
  return (
    <div id="tree-ornament-hotbar" className="ornament-hotbar" data-restyling="" role="group" aria-labelledby="gift-wrap-hint">
      <span id="gift-wrap-hint" className="ornament-hint rounded-full px-3 py-1 text-xs font-medium" aria-live="polite">
        {selected === null ? "Pick a gift to add a link" : "Change the wrapping"}
      </span>
      <div className="ornament-slots">
        {GIFT_WRAPS.map(({ id, src, label, painting }, index) => (
          <button
            key={src}
            type="button"
            className="ornament-slot"
            aria-label={label}
            aria-pressed={selected === id}
            aria-keyshortcuts={String(index + 1)}
            title={`${label} (${index + 1})\nInspired by ${painting}`}
            onClick={() => onSelect(id)}
          >
            <img src={src} alt="" width={40} height={40} className="ornament-slot-icon" draggable={false} />
          </button>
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
  onRemove,
  onDone,
}: {
  label: string;
  kind: "gift" | "ornament" | "link";
  onPreview: () => void;
  onRemove: () => void;
  onDone: () => void;
}) {
  return (
    <div className="ornament-actions flex max-w-full items-center gap-0.5 rounded-xl border border-transparent px-1.5 text-xs" role="group" aria-label={`Edit ${kind} for ${label}`}>
      <button type="button" className="remove-decoration shrink-0 size-11 place-items-center rounded-xl" aria-label="Remove item" onClick={onRemove}>
        <Trash2 aria-hidden="true" size={17} />
      </button>
      <span className="flex min-w-0 max-w-[10rem] items-center gap-1.5 pl-2 pr-1 sm:max-w-[14rem]">
        <Link2 aria-hidden="true" className="size-3.5 shrink-0" />
        <span className="truncate font-medium">{label}</span>
      </span>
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
