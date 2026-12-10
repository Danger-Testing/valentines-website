import { afterEach, expect, test } from 'bun:test'
import spotify from '../functions/spotify.js'
import twitter from '../functions/twitter.js'
import youtube from '../functions/youtube.js'
import letterboxd from '../functions/letterboxd.js'

const original = globalThis.fetch
afterEach(() => { globalThis.fetch = original })
const input = { query: 'night sky' }
const ctx = { authenticated: true, env: { SPOTIFY_CLIENT_ID: 'client', SPOTIFY_CLIENT_SECRET: 'test',
  X_API_BEARER_TOKEN: 'test', YOUTUBE_API_KEY: 'test' } }

test('paid search providers require a verified user before making requests', async () => {
  globalThis.fetch = () => { throw new Error('unexpected network request') }
  for (const search of [spotify, twitter, youtube]) {
    await expect(search(input, { ...ctx, authenticated: false })).rejects.toMatchObject({ status: 401 })
    await expect(search({ query: 'a' }, ctx)).rejects.toMatchObject({ status: 422 })
    await expect(search(input, { ...ctx, env: {} })).rejects.toMatchObject({ status: 503 })
  }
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
  expect(await spotify(input, ctx)).toEqual([{ url: 'https://open.spotify.com/track/abc', title: 'Song', subtitle: 'Artist' }])
})

test('X and YouTube send server-side keys and return addable URLs', async () => {
  globalThis.fetch = async (target, options) => {
    const url = new URL(target)
    if (url.hostname === 'api.x.com') {
      expect(options.headers.authorization).toBe('Bearer test')
      return Response.json({ data: [{ id: '42', text: 'Post', author_id: '1' }], includes: { users: [{ id: '1', username: 'maker' }] } })
    }
    expect(url.pathname).toBe('/youtube/v3/search')
    expect(options.headers['X-Goog-Api-Key']).toBe('test')
    return Response.json({ items: [{ id: { videoId: 'abc' }, snippet: { title: 'Video', channelTitle: 'Maker' } }] })
  }
  expect((await twitter(input, ctx))[0].url).toBe('https://x.com/maker/status/42')
  expect((await youtube(input, ctx))[0].url).toBe('https://www.youtube.com/watch?v=abc')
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
