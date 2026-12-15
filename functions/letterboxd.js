import { json, queryOf } from './search.js'

const filmKinds = new Set(['movie', 'tvMovie', 'short', 'video', 'tvSpecial'])
const origin = 'https://letterboxd.com'

async function resolveFilm({ resolve: id, title, year }) {
  if (typeof id !== 'string' || !/^tt\d{1,15}$/.test(id)) throw new Response(null, { status: 422 })
  const options = { redirect: 'manual', signal: AbortSignal.timeout(6000) }
  const response = await fetch(origin + '/imdb/' + id + '/', options)
  const location = response.headers.get('location')
  if (location) {
    const url = new URL(location, origin)
    if (url.origin === origin && /^\/film\/[a-z0-9-]+\/?$/.test(url.pathname)) return origin + url.pathname
  }

  // The ID redirect can be unavailable even for a listed film. A title alone
  // is ambiguous, so require the film page's IMDb link to match the selection.
  if (typeof title === 'string' && title.length <= 250 && !response.ok && !location) {
    const slug = title.normalize('NFKD').replace(/\p{M}|['’]/gu, '').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    if (slug) {
      const candidates = [slug]
      if (Number.isInteger(year) && year >= 1800 && year <= 2200) candidates.push(slug + '-' + year)
      for (const candidate of candidates) {
        const filmUrl = origin + '/film/' + candidate + '/'
        const page = await fetch(filmUrl, options)
        if (!page.ok) continue
        const imdb = (await page.text()).match(/href=["']https?:\/\/(?:www\.)?imdb\.com\/title\/(tt\d+)(?:\/|["'])/i)
        if (imdb?.[1] === id) return filmUrl
      }
    }
  }
  throw new Response(null, { status: 404 })
}

export default async function searchLetterboxd(input) {
  if (input?.resolve !== undefined) return resolveFilm(input)
  const query = encodeURIComponent(queryOf(input).toLowerCase())
  const data = await json('https://v3.sg.media-imdb.com/suggestion/x/' + query + '.json')
  return (data.d ?? []).filter(film => film.l && /^tt\d+$/.test(film.id) && filmKinds.has(film.qid))
    .slice(0, 6).map(film => ({ title: film.l, year: film.y, subtitle: [film.y, film.s].filter(Boolean).join(' · '), resolve: film.id }))
}
