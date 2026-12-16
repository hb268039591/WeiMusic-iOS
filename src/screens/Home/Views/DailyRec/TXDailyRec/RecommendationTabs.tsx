import { memo } from 'react'
import RecommendationChoices from '../RecommendationChoices'

export const RECOMMENDATION_TABS = [
  { id: 'home', label: '主页推荐' },
  { id: 'radar', label: '雷达推荐' },
  { id: 'songlist', label: '推荐歌单' },
  { id: 'newsong', label: '推荐新歌' },
] as const

export type RecommendationTab = (typeof RECOMMENDATION_TABS)[number]['id']

export default memo(({ activeTab, onTabChange }: {
  activeTab: RecommendationTab
  onTabChange: (tab: RecommendationTab) => void
}) => <RecommendationChoices options={RECOMMENDATION_TABS} activeTab={activeTab}
  onTabChange={id => onTabChange(id as RecommendationTab)} />)
