import { httpFetch } from '../../request'

// Public recommendations do not require an account Cookie or shared SDK state.
export const normalizePublicPlaylists = (items) => {
  const seen = new Set()
  return items.flatMap(item => {
    if (!item || !/^\d+$/.test(String(item.id)) || !item.name || seen.has(String(item.id))) return []
    seen.add(String(item.id))
    return [{
      id: String(item.id), name: String(item.name),
      cover: typeof item.picUrl === 'string' ? item.picUrl.replace(/^http:/, 'https:') : '',
      playCount: Math.max(0, Number(item.playCount) || 0),
      author: String(item.creator?.nickname || ''), description: String(item.copywriter || ''),
      trackCount: Math.max(0, Number(item.trackCount) || 0),
    }]
  })
}

export const getPublicPlaylists = async () => {
  const { body, statusCode } = await httpFetch('https://music.163.com/api/personalized/playlist?limit=30', {
    headers: { Referer: 'https://music.163.com/', 'User-Agent': 'Mozilla/5.0' },
  }).promise
  if (statusCode !== 200 || body?.code !== 200 || !Array.isArray(body.result)) {
    throw new Error('网易公开推荐暂时不可用，请稍后刷新')
  }
  return normalizePublicPlaylists(body.result)
}
