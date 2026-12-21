import { afterEach, expect, test } from 'bun:test'
import spotify from '../functions/spotify.js'
import tracks from '../functions/spotify-tracks.js'
import tree from '../Merry Link/appstar.json'
import twitter from '../functions/twitter.js'
import youtube from '../functions/youtube.js'
import letterboxd from '../functions/letterboxd.js'

const original = globalThis.fetch
afterEach(() => { globalThis.fetch = original })
const input = { query: 'night sky' }
const ctx = { authenticated: true, env: { SPOTIFY_CLIENT_ID: 'client', SPOTIFY_CLIENT_SECRET: 'test',
  X_API_BEARER_TOKEN: 'test' } }

test('Link Bouquet requires a verified user for Spotify and X', async () => {
  globalThis.fetch = () => { throw new Error('unexpected network request') }
  for (const search of [spotify, twitter]) {
    await expect(search(input, { ...ctx, authenticated: false })).rejects.toMatchObject({ status: 401 })
    await expect(search({ query: 'a' }, ctx)).rejects.toMatchObject({ status: 422 })
    await expect(search(input, { ...ctx, env: {} })).rejects.toMatchObject({ status: 503 })
  }
})

test('Linkmas accepts guest Spotify queries but still validates input and server credentials', async () => {
  expect(tree.functions.searchSpotify).toBe('functions/spotify-tracks.js')
  const guest = { ...ctx, authenticated: false }
  globalThis.fetch = () => { throw new Error('unexpected network request') }
  await expect(tracks({ query: ' ' }, guest)).rejects.toMatchObject({ status: 422 })
  await expect(tracks(input, { ...guest, env: {} })).rejects.toMatchObject({ status: 503 })
})

test('Spotify exchanges client credentials and maps tracks to bouquet links', async () => {
  globalThis.fetch = async (target, options) => {
    const url = new URL(target)
    if (url.hostname === 'accounts.spotify.com') {
      expect(options.headers.authorization).toBe('Basic ' + btoa('client:test'))
      expect(options.body).toBe('grant_type=client_credentials')
      return Response.json({ access_token: 'access' })
    }
    expect(url.searchParams.get('q')).toBe(input.query)
    expect(options.headers.authorization).toBe('Bearer access')
    return Response.json({ tracks: { items: [{ id: 'abc', name: 'Song', artists: [{ name: 'Artist' }] }] } })
  }
  const expected = [{ url: 'https://open.spotify.com/track/abc', title: 'Song', subtitle: 'Artist' }]
  expect(await spotify(input, ctx)).toEqual(expected)
  expect(await tracks(input, { ...ctx, authenticated: false })).toEqual(expected)
})

test('X sends its server-side token and returns an addable URL', async () => {
  globalThis.fetch = async (target, options) => {
    expect(new URL(target).hostname).toBe('api.x.com')
    expect(options.headers.authorization).toBe('Bearer test')
    return Response.json({ data: [{ id: '42', text: 'Post', author_id: '1' }], includes: { users: [{ id: '1', username: 'maker' }] } })
  }
  expect((await twitter(input, ctx))[0].url).toBe('https://x.com/maker/status/42')
})

test('a guest can select a film and resolve its canonical Letterboxd page', async () => {
  globalThis.fetch = async (target, options) => {
    const url = new URL(target)
    if (url.hostname === 'letterboxd.com') {
      expect(options.redirect).toBe('manual')
      return Response.redirect('https://letterboxd.com/film/night-sky/')
    }
    return Response.json({ d: [{ id: 'tt23', qid: 'movie', l: 'Night Sky' }, { id: 'nm1', l: 'Director' }] })
  }
  const guest = { authenticated: false, env: {} }
  const rows = await letterboxd(input, guest)
  expect(rows).toHaveLength(1)
  expect(await letterboxd({ resolve: rows[0].resolve }, guest)).toBe('https://letterboxd.com/film/night-sky/')
  globalThis.fetch = async () => Response.redirect('https://example.com/film/night-sky/')
  await expect(letterboxd({ resolve: 'tt23' }, guest)).rejects.toMatchObject({ status: 404 })
})

test('Letterboxd verifies IMDb IDs when a movie title has multiple releases', async () => {
  const film = { resolve: 'tt8623904', title: 'Last Christmas', year: 2019 }
  const requests = []
  globalThis.fetch = async target => {
    const path = new URL(target).pathname
    requests.push(path)
    if (path.startsWith('/imdb/')) return new Response(null, { status: 403 })
    const imdbId = path === '/film/last-christmas-2019/' ? 'tt8623904' : 'tt0223623'
    return new Response(`<a href="http://www.imdb.com/title/${imdbId}/maindetails">IMDb</a>`)
  }
  expect(await letterboxd(film)).toBe('https://letterboxd.com/film/last-christmas-2019/')
  expect(requests).toEqual(['/imdb/tt8623904/', '/film/last-christmas/', '/film/last-christmas-2019/'])
  await expect(letterboxd({ ...film, resolve: 'tt862390' })).rejects.toMatchObject({ status: 404 })
})

test('a guest can search YouTube without credentials', async () => {
  globalThis.fetch = async (target, options) => {
    expect(new URL(target).hostname).toBe('www.youtube.com')
    expect(JSON.parse(options.body).query).toBe(input.query)
    expect(options.headers).toEqual({ 'content-type': 'application/json' })
    const videoRenderer = { videoId: '01234ABCdef', title: { runs: [{ text: 'Night Sky' }] } }
    return Response.json({ contents: { items: [{ videoRenderer }, { videoRenderer }] } })
  }
  const rows = await youtube(input, { authenticated: false, env: {} })
  expect(rows).toHaveLength(1)
  expect(rows[0].url).toBe('https://www.youtube.com/watch?v=01234ABCdef')
})
