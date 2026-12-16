import { memo, useEffect, useRef, useState } from 'react'
import { BackHandler, StyleSheet, View } from 'react-native'
import PublicRecommendations from '../DailyRec/PublicRecommendations'
import RecommendationChoices from '../DailyRec/RecommendationChoices'
import RecSongs from './RecSongs'
import SonglistDetail from '../../../SonglistDetail'
import { type ListInfoItem } from '@/store/songlist/state'
import commonState from '@/store/common/state'
import { getPublicPlaylists } from '@/utils/musicSdk/kg/publicRecommendations'

const TABS = [{ id: 'home', label: '主页推荐' }, { id: 'recommend', label: '每日推荐' }, { id: 'everyday', label: '新歌速递' }] as const
export default memo(() => {
  const [tab, setTab] = useState('home')
  const [selected, setSelected] = useState<ListInfoItem | null>(null)
  const selectedRef = useRef(selected)
  selectedRef.current = selected
  useEffect(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!selectedRef.current || commonState.componentIds.length > 1) return false
      setSelected(null)
      return true
    })
    return () => listener.remove()
  }, [])
  return <View style={{ flex: 1 }}>
    <View style={[{ flex: 1 }, selected ? { opacity: 0 } : null]} pointerEvents={selected ? 'none' : 'auto'}>
      <RecommendationChoices options={TABS} activeTab={tab} onTabChange={setTab} />
      {tab === 'home' ? <PublicRecommendations source="kg" fetchPlaylists={getPublicPlaylists} onOpenDetail={setSelected} />
        : <RecSongs key={tab} type={tab === 'recommend' ? 'recommend' : 'everyday'} />}
    </View>
    {selected ? <View style={StyleSheet.absoluteFill}>
      <SonglistDetail info={selected} onBack={() => setSelected(null)} initialScrollToInfo={null} />
    </View> : null}
  </View>
})
