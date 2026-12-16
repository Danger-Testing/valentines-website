import { useEffect, useState, type ButtonHTMLAttributes } from "react";
import { ArrowLeft, ArrowUpRight, Check, Gift, PanelsTopLeft, Link2, Sparkles, X } from "lucide-react";
import type { SceneProps } from "../src/app/use-scene";
import type { MediaItem } from "@/lib/bouquet";
import { DEFAULT_BOUQUET_BACKGROUND, isTreeArtwork, TREE_ARTWORK } from "./artwork";
import { CURATED_BUCKETS } from "./suggestions";

const BACKGROUND_PRESETS = [
  { color: DEFAULT_BOUQUET_BACKGROUND, label: "Cranberry velvet background" },
  { color: "#112b22", label: "Evergreen night background" },
  { color: "#f6efe2", label: "Warm cream background" },
  { color: "#F77196", label: "Pink background" },
] as const;

type Suggestion = Pick<MediaItem, "mediaId" | "type" | "label">;

const DISPLAY_OPTIONS = [
  { label: "Decorations", links: false, Icon: Gift },
  { label: "Links", links: true, Icon: PanelsTopLeft },
];

export type StylePreview = { artwork?: string; background?: string };
type Preview = (sample?: StylePreview) => void;

function previewEvents(onPreview: Preview, sample: StylePreview): ButtonHTMLAttributes<HTMLButtonElement> {
  return {
    onPointerEnter: event => { if (event.pointerType !== "touch") onPreview(sample); },
    onPointerLeave: () => onPreview(),
    onFocus: event => { if (event.currentTarget.matches(":focus-visible")) onPreview(sample); },
    onBlur: () => onPreview(),
  };
}

function TreePicker({ artwork, setArtwork, onPreview }: Pick<SceneProps, "artwork" | "setArtwork"> & { onPreview: Preview }) {
  const active = TREE_ARTWORK.find(({ id }) => id === artwork);
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-medium">Tree style</legend>
      <div className="grid grid-cols-5 gap-1.5">
        {TREE_ARTWORK.map(({ id, src, label }) => (
          <button
            key={id}
            type="button"
            aria-label={label}
            aria-pressed={id === artwork}
            title={label}
            {...previewEvents(onPreview, { artwork: id })}
            onClick={() => setArtwork(id)}
            className="relative grid place-items-center rounded-lg border-2 border-transparent bg-black/5 py-1 hover:bg-black/10 focus-visible:outline-2 focus-visible:outline-offset-2 aria-pressed:border-primary aria-pressed:bg-primary/10"
          >
            <img src={src} alt="" width={42} height={56} className="h-14 w-[42px] object-contain" />
            {id === artwork && <Check aria-hidden="true" className="absolute right-0.5 top-0.5 size-4 rounded-full bg-primary p-0.5 text-white" />}
          </button>
        ))}
      </div>
      <p className="mt-2 min-h-10 text-xs leading-5 text-black/75" aria-live="polite">
        {active ? (
          <>
            <strong>{active.label}</strong> · Inspired by{" "}
            <a className="underline underline-offset-2" href={active.source.url} target="_blank" rel="noopener noreferrer">
              {active.source.title}<ArrowUpRight aria-hidden="true" className="inline size-3" />
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </>
        ) : "Choose a tree style inspired by a painting or photograph."}
      </p>
    </fieldset>
  );
}

export function Customize({ artwork, setArtwork, background: bgColor, setBackground: setBgColor,
  showLinks, setShowLinks, customize, suggest, onPreview }: SceneProps & {
    onPreview: Preview;
    suggest: (media: Suggestion) => void;
  }) {
  const [browse, setBrowse] = useState(false);
  const [bucket, setBucket] = useState(3);
  useEffect(() => () => onPreview(), [onPreview]);
  const backgroundColors = (
    <div className="flex flex-wrap justify-center gap-2 md:py-1">
      {BACKGROUND_PRESETS.map((preset) => {
        const isSelected = bgColor.toLowerCase() === preset.color.toLowerCase();
        return (
          <button
            key={preset.color}
            type="button"
            {...previewEvents(onPreview, { background: preset.color })}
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
    <button type="button" tabIndex={-1} className="fixed inset-0 z-[45] bg-black/20"
      aria-label="Dismiss customization" onClick={() => customize(false)} />
    <div id="bouquet-style" role="dialog" aria-modal="true" aria-labelledby="tree-style-title" tabIndex={-1}
      className="tree-customize-panel fixed z-50 flex flex-col gap-4 overflow-y-auto overscroll-contain rounded-2xl border border-white/60 bg-[#fffaf4] p-4 text-black shadow-2xl">
      <div className="flex items-center justify-between">
        {browse && <button aria-label="Back" className="p-3" onClick={() => setBrowse(false)}><ArrowLeft size={18} /></button>}
        <h2 id="tree-style-title" className="font-medium">{browse ? "Inspiration from our friends." : "Customize"}</h2>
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
        {isTreeArtwork(artwork) && (
          <TreePicker artwork={artwork} setArtwork={setArtwork} onPreview={onPreview} />
        )}
        <div role="group" aria-labelledby="tree-display-label">
          <p id="tree-display-label" className="mb-2 text-sm font-medium">Show on the tree</p>
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-black/5 p-1">
            {DISPLAY_OPTIONS.map(({ label, links, Icon }) => (
              <button key={label} type="button" aria-pressed={showLinks === links}
                onClick={() => setShowLinks(links)}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg text-sm font-medium text-primary hover:bg-black/5 aria-pressed:bg-primary aria-pressed:text-white">
                <Icon aria-hidden="true" size={16} />{label}
              </button>
            ))}
          </div>
          <p aria-live="polite" className="mt-2 text-xs text-black/65">
            {showLinks ? "Everyone sees the link previews right away." : "Tap a gift or ornament to reveal its link."}
          </p>
        </div>
        <div role="group" aria-label="Background color">
          <p className="mb-2 text-sm font-medium">Background color</p>
          {backgroundColors}
        </div>
        <button type="button" onClick={() => setBrowse(true)} className="inline-flex min-h-11 items-center gap-2 self-start rounded-lg bg-black/5 px-3 text-sm font-medium hover:bg-black/10">
          <Sparkles aria-hidden="true" className="size-4" /> Browse suggested links
        </button>
      </>}
    </div>
  </>;
}
