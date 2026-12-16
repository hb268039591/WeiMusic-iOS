import { memo, useCallback, useEffect, useRef, useState } from 'react'
import { FlatList, RefreshControl, TouchableOpacity, View } from 'react-native'
import Text from '@/components/common/Text'
import Image from '@/components/common/Image'
import { useTheme } from '@/store/theme/hook'
import { getPublicPlaylists } from '@/utils/musicSdk/wy/publicRecommendations'
import { type ListInfoItem } from '@/store/songlist/state'
import HomePlaylistHeader, { type HomePlaylist } from './TXDailyRec/HomePlaylistHeader'

type Playlist = HomePlaylist & { author: string, description: string, trackCount: number }

export default memo(({ onOpenDetail, source = 'wy', fetchPlaylists = getPublicPlaylists }: {
  onOpenDetail: (info: ListInfoItem) => void
  source?: 'wy' | 'kg'
  fetchPlaylists?: () => Promise<Playlist[]>
}) => {
  const platformName = source === 'kg' ? '酷狗音乐' : '网易云音乐'
  const theme = useTheme()
  const [playlists, setPlaylists] = useState<Playlist[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const requestId = useRef(0)
  const load = useCallback(async () => {
    const id = ++requestId.current
    setLoading(true)
    setError('')
    try {
      const list = await fetchPlaylists()
      if (id === requestId.current) setPlaylists(list)
    } catch {
      if (id === requestId.current) setError(platformName + '公开推荐加载失败，点击重试')
    } finally {
      if (id === requestId.current) setLoading(false)
    }
  }, [fetchPlaylists, platformName])
  useEffect(() => {
    void load()
    return () => { requestId.current++ }
  }, [load])
  const open = (item: HomePlaylist) => {
    const playlist = item as Playlist
    onOpenDetail({ id: playlist.id, name: playlist.name, img: playlist.cover,
      author: playlist.author, desc: playlist.description, total: playlist.trackCount,
      play_count: String(playlist.playCount), source })
  }
  return (
    <View style={{ flex: 1 }}>
      <FlatList
        data={playlists.slice(2)}
        keyExtractor={item => item.id}
        ListHeaderComponent={<View>
          <View style={{ paddingHorizontal: 16, paddingBottom: 10 }}>
            <Text size={18} style={{ fontWeight: '700' }}>{source === 'kg' ? '精选歌单' : '热门推荐'}</Text>
            <Text size={12} color={theme['c-font-label']} style={{ marginTop: 4 }}>{'来自' + platformName + '公开推荐'}</Text>
          </View>
          <HomePlaylistHeader playlists={playlists} onPress={open} />
          {error ? <TouchableOpacity accessibilityRole="button" onPress={() => { void load() }} style={{ padding: 16 }}>
            <Text color={theme['c-primary']} style={{ textAlign: 'center' }}>{error}</Text>
          </TouchableOpacity> : null}
        </View>}
        ListEmptyComponent={!loading && !error && !playlists.length
          ? <Text style={{ padding: 16, textAlign: 'center' }}>暂无公开推荐，请下拉刷新</Text> : null}
        renderItem={({ item }) => <TouchableOpacity accessibilityRole="button" accessibilityLabel={item.name}
          onPress={() => open(item)} style={{ flexDirection: 'row', alignItems: 'center', padding: 15, gap: 12 }}>
          <Image url={item.cover} style={{ width: 60, height: 60, borderRadius: 8 }} />
          <View style={{ flex: 1 }}>
            <Text numberOfLines={2}>{item.name}</Text>
            <Text size={12} color={theme['c-font-label']} style={{ marginTop: 4 }}>
              {item.playCount > 0 ? (item.playCount / 10000).toFixed(1) + '万次播放' : '推荐歌单'}
            </Text>
          </View>
        </TouchableOpacity>}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => { void load() }} colors={[theme['c-primary']]} />}
      />
    </View>
  )
})
