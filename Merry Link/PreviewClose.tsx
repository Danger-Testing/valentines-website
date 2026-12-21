import { useLayoutEffect, useRef } from "react";
import { X } from "lucide-react";
import type { Point } from "@/lib/bouquet";

type Bounds = Pick<DOMRect, "left" | "top" | "right" | "bottom">;
type Size = Pick<DOMRect, "width" | "height">;

// Start on the chosen branch. If it is crowded, fit the card against the
// nearest free edge of another marker. The saved positions never change.
export function previewPosition(anchor: Point, area: Bounds, card: Size, others: Bounds[]) {
  const gap = 6;
  const xs = [anchor.x - card.width / 2];
  const ys = [anchor.y - card.height / 2];
  for (const rect of others) {
    xs.push(rect.left - gap - card.width, rect.right + gap);
    ys.push(rect.top - gap - card.height, rect.bottom + gap);
  }
  let best: Point | undefined;
  let distance = Infinity;
  for (const left of xs) {
    const x = Math.max(area.left, Math.min(left, area.right - card.width));
    const obstacles = others.filter(r => x < r.right + gap && x + card.width > r.left - gap);
    for (const top of ys) {
      const y = Math.max(area.top, Math.min(top, area.bottom - card.height));
      const d = (x - xs[0]) ** 2 + (y - ys[0]) ** 2;
      if (d >= distance || obstacles.some(r => y < r.bottom + gap && y + card.height > r.top - gap)) continue;
      best = { x, y };
      distance = d;
      if (!d) return best;
    }
  }
  return best;
}

export function PreviewClose({ item, onClose }: { item: Point; onClose: () => void }) {
  const close = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const marker = close.current!.closest<HTMLElement>("[data-scene-marker]")!;
    const canvas = marker.closest<HTMLElement>(".bouquet-canvas")!;
    const stage = canvas.parentElement!;
    function place() {
      const tree = canvas.getBoundingClientRect();
      const viewport = stage.getBoundingClientRect();
      const area = { left: viewport.left + 8, right: viewport.right - 8, top: tree.top, bottom: tree.bottom };
      const anchor = { x: tree.left + tree.width * item.x / 100, y: tree.top + tree.height * item.y / 100 };
      const others = Array.from(canvas.querySelectorAll<HTMLElement>("[data-scene-marker]"))
        .filter(el => el !== marker).map(el => el.getBoundingClientRect());
      marker.removeAttribute("data-compact-preview");
      const card = marker.getBoundingClientRect();
      const position = previewPosition(anchor, area, card, others);
      // On a very full tree, keep a compact, dismissible card at the edge.
      marker.toggleAttribute("data-compact-preview", !position);
      const size = marker.getBoundingClientRect();
      const point = position ?? previewPosition(anchor, area, size, others)
        ?? { x: (area.left + area.right - size.width) / 2, y: area.bottom - size.height };
      marker.style.translate = (point.x + size.width / 2 - anchor.x) + "px " +
        (point.y + size.height / 2 - anchor.y) + "px";
    }
    place();
    const observer = new ResizeObserver(place);
    observer.observe(canvas);
    observer.observe(stage);
    return () => {
      observer.disconnect();
      marker.style.removeProperty("translate");
      marker.removeAttribute("data-compact-preview");
    };
  }, [item]);

  return <button ref={close} type="button" aria-label="Close link preview"
    className="absolute right-0 top-0 grid size-11 place-items-center rounded-full text-[#350811] hover:bg-black/5"
    onClick={event => {
      event.currentTarget.parentElement?.querySelector<HTMLElement>('[role="button"]')?.focus({ preventScroll: true });
      onClose();
    }}>
    <X size={18} aria-hidden="true" />
  </button>;
}
