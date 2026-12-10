import { json, queryOf, requireUser, secret } from './search.js'

export default async function searchSpotify(input, ctx) {
  requireUser(ctx)
  const query = queryOf(input)
  const credentials = secret(ctx, 'SPOTIFY_CLIENT_ID') + ':' + secret(ctx, 'SPOTIFY_CLIENT_SECRET')
  const token = await json('https://accounts.spotify.com/api/token', {
    method: 'POST', headers: { authorization: 'Basic ' + btoa(credentials), 'content-type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=client_credentials',
  })
  const params = new URLSearchParams({ q: query, type: 'track', limit: '6' })
  const data = await json('https://api.spotify.com/v1/search?' + params, {
    headers: { authorization: 'Bearer ' + token.access_token },
  })
  return (data.tracks?.items ?? []).filter(track => track?.id).map(track => ({
    title: track.name, subtitle: track.artists?.map(artist => artist.name).join(', '),
    url: 'https://open.spotify.com/track/' + track.id,
  }))
}
