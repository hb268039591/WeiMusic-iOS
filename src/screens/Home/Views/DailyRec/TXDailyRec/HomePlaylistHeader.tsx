import { memo } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'
import Image from '@/components/common/Image'
import Text from '@/components/common/Text'
import { useTheme } from '@/store/theme/hook'

export interface HomePlaylist {
  id: string
  name: string
  cover: string
  playCount: number
}

export const FEATURED_PLAYLIST_COUNT = 2

export default memo(({ playlists, onPress }: {
  playlists: HomePlaylist[]
  onPress: (playlist: HomePlaylist) => void
}) => {
  const theme = useTheme()
  const featured = playlists.slice(0, FEATURED_PLAYLIST_COUNT)
  if (!featured.length) return null

  return (
    <View style={styles.grid}>
      {Array.from({ length: Math.ceil(featured.length / 2) }, (_, row) => row * 2).map(start => (
        <View key={start} style={styles.row}>
          {featured.slice(start, start + 2).map(item => (
            <TouchableOpacity
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={item.name}
              accessibilityHint="打开推荐歌单"
              activeOpacity={0.8}
              onPress={() => onPress(item)}
              style={[styles.card, { backgroundColor: theme['c-main-background'] }]}
            >
              <Image url={item.cover} style={styles.cover} />
              <View pointerEvents="none" style={styles.shade} />
              <View pointerEvents="none" style={styles.heading}>
                <Text size={16} color="#ffffff" numberOfLines={2} style={styles.title}>{item.name}</Text>
                <Text size={11} color="rgba(255,255,255,0.88)" numberOfLines={1} style={styles.subtitle}>
                  {item.playCount > 0 ? `${(item.playCount / 10000).toFixed(1)}万次播放` : '为你推荐'}
                </Text>
              </View>
              <View pointerEvents="none" accessible={false} style={styles.openIndicator}>
                <View style={styles.triangle} />
              </View>
            </TouchableOpacity>
          ))}
          {featured.slice(start, start + 2).length === 1 && <View style={styles.emptyCell} />}
        </View>
      ))}
    </View>
  )
})

const styles = StyleSheet.create({
  grid: {
    width: '100%', maxWidth: 720, alignSelf: 'center',
    paddingHorizontal: 16, paddingTop: 2, paddingBottom: 12, gap: 12,
  },
  row: { flexDirection: 'row', gap: 12, alignItems: 'stretch' },
  card: { flex: 1, minWidth: 0, aspectRatio: 1, borderRadius: 16, overflow: 'hidden' },
  emptyCell: { flex: 1, minWidth: 0 },
  cover: { position: 'absolute', width: '100%', height: '100%' },
  shade: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.34)' },
  heading: { position: 'absolute', top: 12, left: 12, right: 12 },
  title: {
    fontWeight: '700',
    textShadowColor: 'rgba(0,0,0,0.55)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  subtitle: { marginTop: 5 },
  openIndicator: {
    position: 'absolute', bottom: 12, right: 12, width: 32, height: 32,
    borderRadius: 16, backgroundColor: 'rgba(0,0,0,0.28)',
    alignItems: 'center', justifyContent: 'center',
  },
  triangle: {
    marginLeft: 3, width: 0, height: 0,
    borderTopWidth: 6, borderBottomWidth: 6, borderLeftWidth: 10,
    borderTopColor: 'transparent', borderBottomColor: 'transparent', borderLeftColor: '#ffffff',
  },
})
