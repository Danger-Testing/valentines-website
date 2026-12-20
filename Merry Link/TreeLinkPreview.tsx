import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { useLinkPreview } from "@/components/embeds";
import { LetterboxdIcon, SpotifyIcon, XIcon, YouTubeIcon } from "@/components/icons";
import type { MediaItem } from "@/lib/bouquet";
import type { Player } from "@/lib/use-appstar-player";
import { getLinkLabel } from "./links";

const icons = new Map([
  ["spotify", SpotifyIcon], ["youtube", YouTubeIcon],
  ["letterboxd", LetterboxdIcon], ["twitter", XIcon],
]);

// Mount when a card is visible so wrapped gifts don't request previews.
export function TreeLinkPreview({ player, item, url, expanded }: {
  player: Player | null;
  item: MediaItem;
  url: URL;
  expanded: boolean;
}) {
  const card = useLinkPreview(player, url.href);
  const [failed, setFailed] = useState<string>();
  const videoCover = item.type === "youtube" && /^[\w-]{11}$/.test(item.mediaId)
    ? `https://i.ytimg.com/vi/${item.mediaId}/mqdefault.jpg` : null;
  const thumbnail = card?.thumbnailUrl || card?.imageUrl || videoCover;
  const image = thumbnail && thumbnail !== failed ? thumbnail : null;
  const host = url.hostname.replace(/^www\./, "");
  const title = item.label || card?.title || getLinkLabel(item, url);
  const Icon = icons.get(item.type);

  return (
    <span className="tree-link-preview gift-wrap-in" data-expanded={expanded} title={title}>
      <span className="tree-link-cover">
        {image ? <img src={image} alt="" draggable={false} referrerPolicy="no-referrer"
          onError={() => setFailed(image)} className="size-full object-cover" />
          : Icon ? <Icon className="size-8" />
          : <span aria-hidden="true" className="text-3xl font-semibold">{title.charAt(0).toUpperCase()}</span>}
      </span>
      {expanded ? <span className="min-w-0 flex-1">
        <span className="line-clamp-2 text-sm font-semibold leading-tight">{title}</span>
        <span className="mt-1 flex items-center gap-1 text-xs text-primary">
          <span className="truncate">{title === host ? (url.pathname === "/" ? "Open link" : url.pathname) : host}</span>
          <ArrowUpRight aria-hidden="true" className="size-3.5 shrink-0" />
        </span>
      </span> : <span className="block w-full truncate px-1 text-center text-base font-medium">{title}</span>}
    </span>
  );
}
