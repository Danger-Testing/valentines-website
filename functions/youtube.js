import { json, queryOf, requireUser, secret } from './search.js'

export default async function searchYouTube(input, ctx) {
  requireUser(ctx)
  const params = new URLSearchParams({ q: queryOf(input), type: 'video', part: 'snippet', maxResults: '6' })
  const data = await json('https://www.googleapis.com/youtube/v3/search?' + params, {
    headers: { 'X-Goog-Api-Key': secret(ctx, 'YOUTUBE_API_KEY') },
  })
  return (data.items ?? []).filter(video => video.id?.videoId).map(video => ({
    title: video.snippet.title, subtitle: video.snippet.channelTitle,
    url: 'https://www.youtube.com/watch?v=' + video.id.videoId,
  }))
}
