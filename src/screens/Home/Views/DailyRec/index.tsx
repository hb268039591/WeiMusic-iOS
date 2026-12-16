import { memo, useRef, useState, useCallback, useEffect, useMemo } from 'react'
import { TouchableOpacity, View, BackHandler, StyleSheet, PanResponder } from 'react-native'
import Text from '@/components/common/Text'
import { useTheme } from '@/store/theme/hook'
import PagerView, { type PagerViewOnPageSelectedEvent } from 'react-native-pager-view'
import RecPlaylists from './RecPlaylists'
import PublicRecommendations from './PublicRecommendations'
import RecommendationChoices from './RecommendationChoices'
import RecSongs from './RecSongs'
import StylizedModal, { type StylizedSelection, loadStylizedSelection } from './StylizedModal'
import SonglistDetail from '../../../SonglistDetail'
import { type ListInfoItem } from '@/store/songlist/state'
import commonState from '@/store/common/state'
import { NAV_MENUS } from '@/config/constant'
import { useSettingValue } from '@/store/setting/hook'
import { useNavActiveId } from '@/store/common/hook'
import { setNavActiveId } from '@/core/common'

const PAGE_TABS = [
  { id: 'home', label: '主页推荐' },
  { id: 'songs', label: '每日推荐' },
  { id: 'playlists', label: '推荐歌单' },
] as const

type TabType = (typeof PAGE_TABS)[number]['id']

const Tabs = ({ activeTab, onTabChange, isStylized, setIsStylized, onOpenModal }: {
  activeTab: TabType, onTabChange: (tab: TabType) => void,
  isStylized: boolean, setIsStylized: (value: boolean) => void, onOpenModal: () => void,
}) => {
  const theme = useTheme()
  return <View>
    <RecommendationChoices options={PAGE_TABS} activeTab={activeTab} onTabChange={id => onTabChange(id as TabType)} />
    {activeTab === 'songs' ? <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 16, paddingBottom: 10 }}>
      <TouchableOpacity onPress={() => setIsStylized(false)}>
        <Text color={!isStylized ? theme['c-primary'] : theme['c-font-label']}>默认推荐</Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={() => { if (!isStylized) setIsStylized(true); else onOpenModal() }}>
        <Text color={isStylized ? theme['c-primary'] : theme['c-font-label']}>风格化推荐 ▾</Text>
      </TouchableOpacity>
    </View> : null}
  </View>
}

export default memo(() => {
  const [activeTab, setActiveTab] = useState<TabType>('home')
  const [isStylized, setIsStylized] = useState(false)
  const [showStylizedModal, setShowStylizedModal] = useState(false)
  const [stylizedSelection, setStylizedSelection] = useState<StylizedSelection>(null)

  useEffect(() => {
    loadStylizedSelection().then(data => {
      if (data) setStylizedSelection(data)
    })
  }, [])

  const pagerViewRef = useRef<PagerView>(null)
  const [selectedPlaylist, setSelectedPlaylist] = useState<ListInfoItem | null>(null)
  const selectedPlaylistRef = useRef(selectedPlaylist)
  selectedPlaylistRef.current = selectedPlaylist
  const isHomePageScrollEnabled = useSettingValue('common.homePageScroll')
  const navStatus = useSettingValue('common.navStatus')
  const visibleNavs = useMemo(() => {
    return NAV_MENUS.filter(
      menu => menu.id !== 'nav_play_history' && (menu.id === 'nav_search' || menu.id === 'nav_setting' || (navStatus[menu.id] ?? true))
    )
  }, [navStatus])
  const activeNavId = useNavActiveId()

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (evt, gestureState) => {
        if (!isHomePageScrollEnabled) return false
        return Math.abs(gestureState.dx) > Math.abs(gestureState.dy) * 1.5 && Math.abs(gestureState.dx) > 10
      },
      onPanResponderRelease: (evt, gestureState) => {
        const { dx } = gestureState
        const currentIndex = visibleNavs.findIndex(nav => nav.id === activeNavId)
        if (activeTab === 'songs' && dx > 50 && currentIndex > 0) {
          setNavActiveId(visibleNavs[currentIndex - 1].id)
        }
        if (activeTab === 'playlists' && dx < -50 && currentIndex < visibleNavs.length - 1) {
          setNavActiveId(visibleNavs[currentIndex + 1].id)
        }
      },
    })
  ).current

  const handleTabChange = (newTab: TabType) => {
    if (activeTab === newTab) return
    setActiveTab(newTab)
    pagerViewRef.current?.setPage(PAGE_TABS.findIndex(tab => tab.id === newTab))
  }

  const onPageSelected = useCallback((event: PagerViewOnPageSelectedEvent) => {
    const newTab = PAGE_TABS[event.nativeEvent.position]?.id || 'home'
    if (newTab !== activeTab) {
      setActiveTab(newTab)
    }
  }, [activeTab])

  const handleOpenDetail = useCallback((playlistInfo: ListInfoItem) => {
    setSelectedPlaylist(playlistInfo)
  }, [])

  const handleCloseDetail = useCallback(() => {
    setSelectedPlaylist(null)
  }, [])

  useEffect(() => {
    const onBackPress = () => {
      if (selectedPlaylistRef.current) {
        if (commonState.componentIds.length > 1) {
          return false
        }
        setSelectedPlaylist(null)
        return true
      }
      return false
    }

    const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress)
    return () => subscription.remove()
  }, [])

  return (
    <View style={{ flex: 1 }}>
      <View style={[{ flex: 1 }, selectedPlaylist ? { opacity: 0 } : null]} pointerEvents={selectedPlaylist ? 'none' : 'auto'} {...(isHomePageScrollEnabled ? panResponder.panHandlers : {})}>
        <Tabs
          activeTab={activeTab}
          onTabChange={handleTabChange}
          isStylized={isStylized}
          setIsStylized={setIsStylized}
          onOpenModal={() => setShowStylizedModal(true)}
        />
        <PagerView
          ref={pagerViewRef}
          style={{ flex: 1 }}
          initialPage={PAGE_TABS.findIndex(tab => tab.id === activeTab)}
          onPageSelected={onPageSelected}
          scrollEnabled={!isHomePageScrollEnabled}
        >
          <View key="home">
            <PublicRecommendations onOpenDetail={handleOpenDetail} />
          </View>
          <View key="1">
            {(activeTab === 'songs') && <RecSongs isStylized={isStylized} stylizedSelection={stylizedSelection} />}
          </View>
          <View key="2">
            {activeTab === 'playlists' && <RecPlaylists onOpenDetail={handleOpenDetail} />}
          </View>
        </PagerView>
        <StylizedModal
          visible={showStylizedModal}
          onClose={() => setShowStylizedModal(false)}
          onConfirm={(selection) => {
            setStylizedSelection(selection)
            setShowStylizedModal(false)
            setIsStylized(true)
          }}
        />
      </View>
      {selectedPlaylist && (
        <View style={[StyleSheet.absoluteFill]}>
          <SonglistDetail info={selectedPlaylist} onBack={handleCloseDetail} initialScrollToInfo={null} />
        </View>
      )}
    </View>
  )
})
