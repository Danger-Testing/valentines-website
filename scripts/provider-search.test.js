import { afterEach, expect, test } from 'bun:test'
import spotify from '../functions/spotify.js'
import twitter from '../functions/twitter.js'

const original = globalThis.fetch
afterEach(() => { globalThis.fetch = original })
const input = { query: 'night sky' }
const ctx = { authenticated: true, env: { SPOTIFY_CLIENT_ID: 'client', SPOTIFY_CLIENT_SECRET: 'test',
  X_API_BEARER_TOKEN: 'test' } }

test('paid search providers require a verified user before making requests', async () => {
  globalThis.fetch = () => { throw new Error('unexpected network request') }
  for (const search of [spotify, twitter]) {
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

test('X sends its server-side token and returns an addable URL', async () => {
  globalThis.fetch = async (target, options) => {
    expect(new URL(target).hostname).toBe('api.x.com')
    expect(options.headers.authorization).toBe('Bearer test')
    return Response.json({ data: [{ id: '42', text: 'Post', author_id: '1' }], includes: { users: [{ id: '1', username: 'maker' }] } })
  }
  expect((await twitter(input, ctx))[0].url).toBe('https://x.com/maker/status/42')
})
