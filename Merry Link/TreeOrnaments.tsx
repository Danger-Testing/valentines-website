import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Link2 } from "lucide-react";
import { GIFT_WRAP_IMAGES } from "./artwork";
import { TREE_DECORATIONS, ornamentSource, type OrnamentId } from "./ornaments";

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
    activeSlot.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
  }, [selected]);

  const scroll = (direction: -1 | 1) => {
    const slots = slotsRef.current;
    if (slots) slots.scrollBy({ left: direction * slots.clientWidth, behavior: "smooth" });
  };

  return (
    <div id="tree-ornament-hotbar" className="ornament-hotbar" data-restyling={restyling ? "" : undefined} role="group" aria-labelledby="tree-ornament-hint">
      <span id="tree-ornament-hint" className="ornament-hint rounded-full px-3 py-1 text-xs font-medium" aria-live="polite">
        {restyling ? "Choose a decoration" : "Choose a decoration, then add a link"}
      </span>
      <div className="ornament-carousel">
        <button type="button" className="ornament-scroll canvas-control" aria-label="Previous decorations" disabled={atStart} onClick={() => scroll(-1)}>
          <ChevronLeft aria-hidden="true" size={20} />
        </button>
      <div ref={slotsRef} className="ornament-slots ornament-slots-scroll" onScroll={updateScrollButtons}>
        {TREE_DECORATIONS.map(({ id, label }, index) => (
          <button
            key={id}
            type="button"
            className="ornament-slot canvas-control bg-[#E6E6E6]/50 backdrop-blur-md"
            aria-label={label}
            aria-pressed={selected === id}
            aria-keyshortcuts={index < 9 ? String(index + 1) : undefined}
            title={index < 9 ? `${label} (${index + 1})` : label}
            onClick={() => onSelect(id)}
          >
            <OrnamentIcon id={id} className="ornament-slot-icon" />
          </button>
        ))}
      </div>
        <button type="button" className="ornament-scroll canvas-control" aria-label="Next decorations" disabled={atEnd} onClick={() => scroll(1)}>
          <ChevronRight aria-hidden="true" size={20} />
        </button>
      </div>
    </div>
  );
}

const GIFT_WRAP_LABELS = ["Classic", "Evergreen", "Cranberry", "Snowflake", "Candy stripe"];

export function GiftWrapHotbar({ selected, onSelect }: { selected: number; onSelect: (index: number) => void }) {
  return (
    <div id="tree-ornament-hotbar" className="ornament-hotbar" data-restyling="" role="group" aria-labelledby="gift-wrap-hint">
      <span id="gift-wrap-hint" className="ornament-hint rounded-full px-3 py-1 text-xs font-medium" aria-live="polite">
        Choose wrapping
      </span>
      <div className="ornament-slots">
        {GIFT_WRAP_IMAGES.map((src, index) => (
          <button
            key={src}
            type="button"
            className="ornament-slot canvas-control bg-[#E6E6E6]/50 backdrop-blur-md"
            aria-label={`${GIFT_WRAP_LABELS[index]} wrapping`}
            aria-pressed={selected === index}
            aria-keyshortcuts={String(index + 1)}
            title={`${GIFT_WRAP_LABELS[index]} wrapping (${index + 1})`}
            onClick={() => onSelect(index)}
          >
            <img src={src} alt="" width={40} height={40} className="ornament-slot-icon" draggable={false} />
          </button>
        ))}
      </div>
    </div>
  );
}

const EDIT_ACTION = "inline-flex min-h-11 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2.5 font-medium hover:bg-black/10 transition-colors cursor-pointer aria-pressed:bg-black/10";

export function LinkOrnamentActions({
  label,
  wrapped,
  onPreview,
  onDone,
}: {
  label: string;
  wrapped: boolean;
  onPreview: () => void;
  onDone: () => void;
}) {
  return (
    <div className="flex max-w-full items-center gap-0.5 rounded-xl border border-white/60 bg-[#fffaf4]/92 px-1.5 text-xs text-black shadow-lg backdrop-blur-md" role="group" aria-label={`Edit ${wrapped ? "gift" : "ornament"} for ${label}`}>
      <span className="flex min-w-0 max-w-[10rem] items-center gap-1.5 pl-2 pr-1 text-black/70 sm:max-w-[14rem]">
        <Link2 aria-hidden="true" className="size-3.5 shrink-0 text-primary" />
        <span className="truncate font-medium text-black">{label}</span>
      </span>
      <span aria-hidden="true" className="h-5 w-px shrink-0 bg-black/10" />
      <button type="button" className={EDIT_ACTION} onClick={onPreview}>
        Preview
      </button>
      <button type="button" className={`${EDIT_ACTION} text-primary`} onClick={onDone}>
        Done
      </button>
    </div>
  );
}
