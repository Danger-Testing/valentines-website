import { json, queryOf, requireUser, secret } from './search.js'

export default async function searchX(input, ctx) {
  requireUser(ctx)
  const query = queryOf(input).replace(/["\\]/g, ' ').trim()
  const token = secret(ctx, 'X_API_BEARER_TOKEN')
  const params = new URLSearchParams({
    query: '"' + query + '" -is:retweet', max_results: '10', expansions: 'author_id', 'user.fields': 'name,username',
  })
  const data = await json('https://api.x.com/2/tweets/search/recent?' + params, {
    headers: { authorization: 'Bearer ' + decodeURIComponent(token) },
  })
  const authors = new Map((data.includes?.users ?? []).map(user => [user.id, user]))
  return (data.data ?? []).slice(0, 6).map(tweet => {
    const author = authors.get(tweet.author_id)
    return { title: tweet.text, subtitle: author?.name, url: 'https://x.com/' + (author?.username ?? 'i') + '/status/' + tweet.id }
  })
}
