import type { CSSProperties, ReactNode } from "react";
import type { MediaItem, Point } from "../lib/bouquet";
import type { Player } from "../lib/use-appstar-player";

export type SceneProps = {
  player: Player | null;
  items: MediaItem[];
  artwork: string;
  setArtwork: (id: string) => void;
  background: string;
  showLinks: boolean;
  setShowLinks: (enabled: boolean) => void;
  viewing: boolean;
  recipientPreview?: { backLabel: string; close: () => void };
  customizing: boolean;
  blocked: boolean;
  inputOpen: boolean;
  canvasRect: () => DOMRect | undefined;
  setBackground: (color: string) => void;
  customize: (open: boolean) => void;
  openInput: () => void;
  changeLink: (id: string, url: string) => void;
  preview: (item: MediaItem) => void;
  update: (items: MediaItem[]) => void;
  sender: string | null;
  recipient: string | null;
  note: string | null;
};

export type Scene = {
  className: string;
  previewBackground?: string;
  onMoveEnd?: (item: MediaItem) => void;
  wordmark: ReactNode;
  backdrop: ReactNode;
  tools: ReactNode;
  panels: ReactNode;
  footer: ReactNode;
  selected?: string;
  create: (item: MediaItem, position?: Point) => MediaItem;
  activate: (item: MediaItem) => void;
  deselect: () => void;
  resetReveals: () => void;
  marker: (item: MediaItem) => ReactNode;
  markerControls?: (item: MediaItem) => ReactNode;
  markerStyle?: (item: MediaItem) => CSSProperties | undefined;
  label: (item: MediaItem) => string;
  details: (item: MediaItem) => ReactNode;
  inputDecoration: ReactNode;
};

// The flower editor is the default. A separate build can supply a scene
// without duplicating the editor's SDK, gestures, or sharing lifecycle.
export const useScene: (props: SceneProps) => Scene | null = () => null;
