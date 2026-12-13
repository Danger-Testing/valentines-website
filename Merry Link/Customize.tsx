import { useState } from "react";
import { ArrowLeft, Link2, Sparkles, X } from "lucide-react";
import type { SceneProps } from "../src/app/use-scene";
import type { MediaItem } from "@/lib/bouquet";
import { CHRISTMAS_ARTWORK, DEFAULT_BOUQUET_BACKGROUND } from "./artwork";
import { OrnamentHotbar } from "./TreeOrnaments";
import type { OrnamentId } from "./ornaments";
import { CURATED_BUCKETS } from "./suggestions";

const BACKGROUND_PRESETS = [
  { color: DEFAULT_BOUQUET_BACKGROUND, label: "Cranberry velvet background" },
  { color: "#112b22", label: "Evergreen night background" },
  { color: "#f6efe2", label: "Warm cream background" },
  { color: "#F77196", label: "Pink background" },
] as const;

type Suggestion = Pick<MediaItem, "mediaId" | "type" | "label">;

export function Customize({ artwork, background: bgColor, setBackground: setBgColor, setArtwork,
  customize, choose, suggest }: SceneProps & {
    choose: (id: OrnamentId) => void;
    suggest: (media: Suggestion) => void;
  }) {
  const [browse, setBrowse] = useState(false);
  const [bucket, setBucket] = useState(3);
  const backgroundColors = (
    <div className="flex flex-wrap justify-center gap-2 md:py-1">
      {BACKGROUND_PRESETS.map((preset) => {
        const isSelected = bgColor.toLowerCase() === preset.color.toLowerCase();
        return (
          <button
            key={preset.color}
            type="button"
            onClick={() => setBgColor(preset.color)}
            className={`canvas-control flex size-11 cursor-pointer items-center justify-center rounded-lg bg-[#E6E6E6]/50 backdrop-blur-md transition-transform hover:scale-110 md:size-9 ${
              isSelected ? "ring-2 ring-primary ring-offset-1" : ""
            }`}
            aria-label={preset.label}
            aria-pressed={isSelected}
            title={preset.label}
          >
            <span className="size-5 rounded ring-1 ring-black/15" style={{ backgroundColor: preset.color }} />
          </button>
        );
      })}
      <div className="canvas-control relative flex size-11 items-center justify-center rounded-lg bg-[#E6E6E6]/50 backdrop-blur-md focus-within:ring-2 focus-within:ring-primary md:size-9">
        <input
          type="color"
          value={bgColor}
          onChange={(e) => setBgColor(e.target.value)}
          className="absolute inset-0 size-full cursor-pointer rounded-lg opacity-0"
          aria-label="Custom background color"
          title="Custom color"
        />
        <span className="pointer-events-none size-5 rounded" style={{ background: "conic-gradient(red, yellow, lime, aqua, blue, magenta, red)" }} />
      </div>
    </div>
  );


  return <>
    <button type="button" tabIndex={-1} className="fixed inset-0 z-[45] bg-black/20 backdrop-blur-sm"
      aria-label="Dismiss customization" onClick={() => customize(false)} />
    <div id="bouquet-style" role="dialog" aria-modal="true" aria-labelledby="tree-style-title" tabIndex={-1}
      className="tree-customize-panel fixed z-50 flex flex-col gap-4 overflow-y-auto overscroll-contain rounded-2xl border border-white/60 bg-[#fffaf4] p-4 text-black shadow-2xl">
      <div className="flex items-center justify-between">
        {browse && <button aria-label="Back" className="p-3" onClick={() => setBrowse(false)}><ArrowLeft size={18} /></button>}
        <h2 id="tree-style-title" className="font-medium">{browse ? "Inspiration from our friends." : "Customize your bouquet"}</h2>
        <button type="button" onClick={() => customize(false)} aria-label="Close customization" className="grid size-11 place-items-center rounded-full bg-black/5">
          <X aria-hidden="true" className="size-5" />
        </button>
      </div>
      {browse ? <>
        <div className="flex flex-wrap justify-center gap-1">
          {CURATED_BUCKETS.map(({ name, pfp }, i) => (
            <button key={name} aria-pressed={bucket === i} onClick={() => setBucket(i)}
              className="rounded-full p-1 opacity-60 hover:opacity-100 aria-pressed:opacity-100 aria-pressed:ring-2 ring-primary">
              <img src={pfp} alt={name} className="size-10 rounded-full object-cover" />
            </button>
          ))}
        </div>
        <div className="grid gap-2 overflow-y-auto">
          {CURATED_BUCKETS[bucket].media.map((media, i) => (
            <button key={i} className="flex items-center gap-3 rounded-lg bg-white p-3 text-left text-sm hover:bg-black/5"
              onClick={() => suggest(media)}>
              <Link2 className="size-4 shrink-0 text-primary" />{media.label}
            </button>
          ))}
        </div>
      </> : <>
        <div className="grid grid-cols-3 gap-2" role="group" aria-label="Artwork">
          {CHRISTMAS_ARTWORK.map(({ id, src, label }) => (
            <button key={id} aria-pressed={artwork === id} className="rounded-lg bg-black/5 p-2 text-xs aria-pressed:ring-2 ring-primary" onClick={() => setArtwork(id)}>
              <img src={src} alt="" className="mx-auto mb-1 size-14 object-contain" />{label}
            </button>
          ))}
        </div>
        <div role="group" aria-label="Background color">
          <p className="mb-2 text-sm font-medium">Background color</p>
          {backgroundColors}
        </div>
        {artwork !== "present" && <OrnamentHotbar selected={null} restyling={false} onSelect={choose} />}
        <button type="button" onClick={() => setBrowse(true)} className="inline-flex min-h-11 items-center gap-2 self-start rounded-lg bg-black/5 px-3 text-sm font-medium hover:bg-black/10">
          <Sparkles aria-hidden="true" className="size-4" /> Browse suggested links
        </button>
      </>}
    </div>
  </>;
}
