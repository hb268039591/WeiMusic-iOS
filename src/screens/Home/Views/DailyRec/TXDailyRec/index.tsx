import { memo, useEffect, useState } from 'react'
import { View } from 'react-native'
import QQRecommendation from './QQRecommendation'
import NeteaseRecommendation from '../index'
import RecommendationChoices from '../RecommendationChoices'
import { subscribeRecommendationReset } from '@/core/homeNavigation'

const PLATFORMS = [{ id: 'tx', label: 'QQ音乐' }, { id: 'wy', label: '网易云音乐' }] as const

export default memo(() => {
  const [platform, setPlatform] = useState('tx')
  useEffect(() => subscribeRecommendationReset(() => setPlatform('tx')), [])
  return <View style={{ flex: 1 }}>
    <RecommendationChoices options={PLATFORMS} activeTab={platform} onTabChange={setPlatform} />
    {platform === 'tx' ? <QQRecommendation /> : <NeteaseRecommendation />}
  </View>
})
