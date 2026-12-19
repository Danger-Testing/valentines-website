import type { MediaItem, MediaType } from "@/lib/bouquet";

const MEDIA_NAMES: Record<MediaType, string> = {
  ornament: "Decoration",
  youtube: "YouTube",
  spotify: "Spotify",
  instagram: "Instagram",
  twitter: "X",
  substack: "Substack",
  letterboxd: "Letterboxd",
  tiktok: "TikTok",
  link: "Link",
};

export function getMediaUrl(item: MediaItem): URL | null {
  if (item.type === "ornament") return null;
  const id = encodeURIComponent(item.mediaId);
  const spotifyPath = item.mediaId.split("/").map(encodeURIComponent).join("/");
  const fallback = {
    youtube: `https://www.youtube.com/watch?v=${id}`,
    spotify: `https://open.spotify.com/${spotifyPath}`,
    instagram: `https://www.instagram.com/reel/${id}/`,
    twitter: `https://x.com/i/web/status/${id}`,
    substack: item.mediaId,
    letterboxd: item.mediaId,
    link: item.mediaId,
    tiktok: item.mediaId,
  }[item.type];
  try {
    const url = new URL(fallback);
    return url.protocol === "https:" || url.protocol === "http:" ? url : null;
  } catch {
    return null;
  }
}

export function getLinkLabel(item: MediaItem, url?: URL | null): string {
  const platform = item.type === "ornament" || item.type === "link" ? undefined : MEDIA_NAMES[item.type];
  return item.label || platform || (url ?? getMediaUrl(item))?.hostname.replace(/^www\./, "") || "link";
}
