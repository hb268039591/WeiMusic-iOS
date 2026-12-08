import { useEffect, useRef } from 'react'
import { Animated, AppState, Easing, StyleSheet, TouchableOpacity, View } from 'react-native'
import Svg, { Circle } from 'react-native-svg'
import { useKeyboard } from '@/utils/hooks'
import { useTheme } from '@/store/theme/hook'
import { useNavActiveId } from '@/store/common/hook'
import { useIsPlay, usePlayerMusicInfo, useProgress } from '@/store/player/hook'
import { setNavActiveId, goToRecommendation } from '@/core/common'
import { playNext, togglePlay } from '@/core/player/player'
import { navigations } from '@/navigation'
import commonState from '@/store/common/state'
import Image from '@/components/common/Image'
import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import PlayerPlaylist, { type PlayerPlaylistType } from '@/components/player/PlayerPlaylist'

const HOME_IDS = ['nav_daily_rec', 'nav_songlist', 'nav_top', 'nav_tx_daily_rec', 'nav_kg_daily_rec']

export default () => {
  const theme = useTheme()
  const activeId = useNavActiveId()
  const music = usePlayerMusicInfo()
  const isPlay = useIsPlay()
  const progress = useProgress()
  const { keyboardShown } = useKeyboard()
  const playlist = useRef<PlayerPlaylistType>(null)
  const navigating = useRef(false)
  const rotation = useRef(new Animated.Value(0)).current
  const isHome = HOME_IDS.includes(activeId)
  useEffect(() => {
    let animation: Animated.CompositeAnimation | undefined
    let disposed = false
    const sync = () => {
      animation?.stop()
      if (disposed || !isPlay || AppState.currentState !== 'active') return
      rotation.stopAnimation((value) => {
        if (disposed) return
        animation = Animated.timing(rotation, { toValue: 1, duration: (1 - value) * 24000, easing: Easing.linear, useNativeDriver: true })
        animation.start(({ finished }) => {
          if (finished) { rotation.setValue(0); sync() }
        })
      })
    }
    sync()
    const subscription = AppState.addEventListener('change', sync)
    return () => { disposed = true; animation?.stop(); subscription.remove() }
  }, [isPlay, rotation])

  const openPlayer = () => {
    if (!music.id || navigating.current) return
    navigating.current = true
    navigations.pushPlayDetailScreen(commonState.componentIds[commonState.componentIds.length - 1]?.id!)
    setTimeout(() => { navigating.current = false }, 600)
  }
  const selectSection = (home: boolean) => {
    if (home) goToRecommendation()
    else setNavActiveId('nav_love')
  }
  const fraction = Math.max(0, Math.min(1, progress.maxPlayTime ? progress.nowPlayTime / progress.maxPlayTime : 0))
  return (
    <>
      {!keyboardShown && (
        <View style={styles.footer}>
          <View style={[styles.bar, { backgroundColor: theme['c-main-background'], borderColor: theme['c-border-background'] }]}>
            <TouchableOpacity accessibilityRole="tab" accessibilityLabel="首页" accessibilityState={{ selected: isHome }} style={styles.tab} onPress={() => selectSection(true)}>
              <View style={styles.tabIcon}><Icon name="home" rawSize={23} color={isHome ? theme['c-primary'] : theme['c-font-label']} /></View>
              <Text size={11} color={isHome ? theme['c-primary'] : theme['c-font-label']}>首页</Text>
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel={music.id ? `${music.name}，打开播放器` : '尚未播放'} style={styles.disc} onPress={openPlayer} onLongPress={() => playlist.current?.show()}>
              <Svg width={54} height={54} style={StyleSheet.absoluteFill}>
                <Circle cx={27} cy={27} r={25} stroke={theme['c-border-background']} strokeWidth={2} fill="none" />
                <Circle cx={27} cy={27} r={25} stroke={theme['c-primary']} strokeWidth={2} fill="none" strokeDasharray={[157.08 * fraction, 157.08]} rotation={-90} origin="27, 27" />
              </Svg>
              <Animated.View style={{ transform: [{ rotate: rotation.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }}>
                <Image url={music.pic} style={styles.artwork} />
              </Animated.View>
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel={isPlay ? '暂停' : '播放'} disabled={!music.id} style={styles.play} onPress={togglePlay}>
              <Icon name={isPlay ? 'pause' : 'play'} size={23} color={music.id ? theme['c-primary'] : theme['c-font-label']} />
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="下一首" disabled={!music.id} style={styles.play} onPress={() => { void playNext() }}>
              <Icon name="nextMusic" size={22} color={music.id ? theme['c-primary'] : theme['c-font-label']} />
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="tab" accessibilityLabel="我的" accessibilityState={{ selected: !isHome }} style={styles.tab} onPress={() => selectSection(false)}>
              <View style={styles.tabIcon}><Icon name="love" rawSize={30} color={!isHome ? theme['c-primary'] : theme['c-font-label']} /></View>
              <Text size={11} color={!isHome ? theme['c-primary'] : theme['c-font-label']}>我的</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
      <PlayerPlaylist ref={playlist} />
    </>
  )
}

const styles = StyleSheet.create({
  footer: { paddingHorizontal: 28, paddingTop: 8, paddingBottom: 14, alignItems: 'center' },
  bar: { width: '100%', maxWidth: 380, height: 64, borderRadius: 32, borderWidth: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, shadowColor: '#000000', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.10, shadowRadius: 18 },
  tab: { flex: 1, height: 54, alignItems: 'center', justifyContent: 'center', gap: 2 },
  tabIcon: { width: 32, height: 30, alignItems: 'center', justifyContent: 'center' },
  disc: { width: 54, height: 54, alignItems: 'center', justifyContent: 'center' },
  artwork: { width: 44, height: 44, borderRadius: 22 },
  play: { width: 44, height: 54, alignItems: 'center', justifyContent: 'center' },
})
