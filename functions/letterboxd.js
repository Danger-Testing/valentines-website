import { json, queryOf } from './search.js'

const filmKinds = new Set(['movie', 'tvMovie', 'short', 'video', 'tvSpecial'])

export default async function searchLetterboxd(input) {
  if (input?.resolve !== undefined) {
    if (typeof input.resolve !== 'string' || !/^tt\d{1,15}$/.test(input.resolve)) throw new Response(null, { status: 422 })
    const response = await fetch('https://letterboxd.com/imdb/' + input.resolve + '/', {
      redirect: 'manual', signal: AbortSignal.timeout(6000),
    })
    const location = response.headers.get('location')
    const url = location && URL.parse(location, 'https://letterboxd.com')
    if (!url || url.origin !== 'https://letterboxd.com' || !/^\/film\/[a-z0-9-]+\/?$/.test(url.pathname))
      throw new Response(null, { status: 404 })
    return url.origin + url.pathname
  }
  const query = encodeURIComponent(queryOf(input).toLowerCase())
  const data = await json('https://v3.sg.media-imdb.com/suggestion/x/' + query + '.json')
  return (data.d ?? []).filter(film => film.l && /^tt\d+$/.test(film.id) && filmKinds.has(film.qid))
    .slice(0, 6).map(film => ({ title: film.l, subtitle: [film.y, film.s].filter(Boolean).join(' · '), resolve: film.id }))
}
