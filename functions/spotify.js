import { requireUser } from './search.js'
import searchTracks from './spotify-tracks.js'

export default async function searchSpotify(input, ctx) {
  requireUser(ctx)
  return searchTracks(input, ctx)
}
