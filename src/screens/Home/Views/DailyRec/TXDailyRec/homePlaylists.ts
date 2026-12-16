import { type HomePlaylist } from './HomePlaylistHeader'

// Match stable playlist IDs first; titles cover feeds that use another daily ID.
const featuredKind = (item: HomePlaylist) => {
  if (item.id === '4908060790' || item.name.trim() === '每日30首') return 'daily'
  if (item.id === '211207' || item.name.trim() === '新歌推荐') return 'new'
  return null
}
const hidden = (item: HomePlaylist) =>
  item.id === '99' || item.id === '211111' || /猜你喜欢|百万收藏/.test(item.name)

export const splitHomePlaylists = (playlists: HomePlaylist[]) => {
  const seen = new Set<string>()
  const visible = playlists.filter(item => {
    if (hidden(item) || seen.has(item.id)) return false
    seen.add(item.id)
    return true
  })
  const featured = ['daily', 'new'].flatMap(kind => {
    const item = visible.find(item => featuredKind(item) === kind)
    return item ? [item] : []
  })
  return { featured, remaining: visible.filter(item => !featuredKind(item)) }
}
