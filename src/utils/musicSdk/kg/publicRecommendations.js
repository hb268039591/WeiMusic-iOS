import { httpFetch } from '../../request'
import { decodeName } from '../../index'

const text = value => decodeName(value.replace(/<[^>]*>/g, '').trim())

// Read only the public curated-playlist section. Never execute webpage scripts.
export const parsePublicPlaylists = html => {
  if (typeof html !== 'string') throw new Error('酷狗公开推荐返回格式异常')
  const start = html.indexOf('精选歌单新')
  const end = html.indexOf('<!-- 新歌首发', start)
  if (start < 0 || end < 0) throw new Error('酷狗公开推荐页面结构已变化')
  const section = html.slice(start, end)
  const items = new Map()
  const links = /<a\b[^>]*href=['"](https:\/\/www\.kugou\.com\/songlist\/gcid_[a-zA-Z0-9]+\/)['"][^>]*>([\s\S]*?)<\/a>/g
  for (const match of section.matchAll(links)) {
    const id = match[1]
    const content = match[2]
    const item = items.get(id) || { id, name: '', cover: '', playCount: 0, author: '', description: '', trackCount: 0 }
    const image = content.match(/_src=['"](https:\/\/[^'"]+)['"]/)
    if (image) item.cover = decodeName(image[1])
    const count = content.match(/class=['"]homep_cm_item_st1_sp2['"]>([^<]+)</)
    if (count) {
      const raw = text(count[1])
      item.playCount = (Number.parseFloat(raw) || 0) * (raw.includes('亿') ? 100000000 : raw.includes('万') ? 10000 : 1)
    }
    if (!/<(?:img|span|div)\b/i.test(content)) item.name = text(content)
    items.set(id, item)
  }
  const result = [...items.values()].filter(item => item.name && item.cover)
  if (!result.length) throw new Error('酷狗暂无公开推荐，请稍后刷新')
  return result
}

export const getPublicPlaylists = async () => {
  const { statusCode, body } = await httpFetch('https://www.kugou.com/', {
    headers: { 'User-Agent': 'Mozilla/5.0', Referer: 'https://www.kugou.com/' },
  }).promise
  if (statusCode !== 200) throw new Error('酷狗公开推荐加载失败')
  return parsePublicPlaylists(body)
}
