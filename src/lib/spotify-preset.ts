import { theme } from "@/lib/theme";
import type { Player } from "./use-danger-player";

type Track = NonNullable<typeof theme.spotifySearch>["tracks"][number];
type Preset = { viewerId: number; tracks: Promise<Track[]> };
const requests = new WeakMap<Player, Preset>();

// Warm only the known first search. Keep the first rows in place if the
// drawer opens before the network finishes, so a tap can't change targets.
export function spotifyPreset(player: Player, viewerId: number | null) {
  const preset = theme.spotifySearch;
  if (!preset || viewerId === null) return;
  const cached = requests.get(player);
  if (cached?.viewerId === viewerId) return cached.tracks;

  const tracks = player.functions.call<Track[]>("searchSpotify", { query: preset.query })
    .then(rows => {
      const unique = new Map(preset.tracks.map(track => [track.url, track]));
      for (const row of rows) {
        if (!unique.has(row.url)) unique.set(row.url, row);
      }
      return [...unique.values()].slice(0, 6);
    }).catch(() => {
      if (requests.get(player)?.tracks === tracks) requests.delete(player);
      return preset.tracks;
    });
  requests.set(player, { viewerId, tracks });
  return tracks;
}
