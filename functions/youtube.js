import { json, queryOf } from './search.js'

export default async function searchYouTube(input) {
  const data = await json('https://www.youtube.com/youtubei/v1/search?prettyPrint=false', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      context: { client: { clientName: 'WEB', clientVersion: '2.20240101.00.00', hl: 'en' } },
      query: queryOf(input),
      params: 'EgIQAQ%3D%3D',
    }),
  })
  const results = new Map()
  function collect(node) {
    if (!node || typeof node !== 'object' || results.size >= 6) return
    const video = node.videoRenderer
    if (video) {
      const title = video.title?.runs?.map(run => run.text).join('')
      if (title && /^[A-Za-z0-9_-]{11}$/.test(video.videoId)) {
        results.set(video.videoId, {
          title, subtitle: video.ownerText?.runs?.[0]?.text,
          url: 'https://www.youtube.com/watch?v=' + video.videoId,
        })
      }
    } else {
      for (const child of Object.values(node)) collect(child)
    }
  }
  collect(data.contents)
  return [...results.values()]
}
