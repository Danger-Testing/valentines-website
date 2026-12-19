export interface Point {
  x: number;
  y: number;
}

export type MediaType =
  | "instagram"
  | "youtube"
  | "spotify"
  | "substack"
  | "letterboxd"
  | "twitter"
  | "tiktok"
  | "ornament"
  | "link";

export interface MediaItem {
  id: string;
  type: MediaType;
  mediaId: string;
  label?: string;
  ornamentId?: string;
  giftWrapIndex?: number;
  x: number;
  y: number;
  rotation: number;
  scale: number;
}

export interface BouquetData {
  show_links?: boolean;
  legacyLikes?: number;
  custom_title?: string | null;
  image_url: string | null;
  paths: Point[][];
  items: MediaItem[];
  note?: string | null;
  bg_color?: string | null;
  from_name?: string | null;
  to_name?: string | null;
}
