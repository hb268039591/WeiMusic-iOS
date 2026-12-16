import { memo } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'
import Text from '@/components/common/Text'
import { useTheme } from '@/store/theme/hook'
import { usePageBackground } from '@/components/PageBackgroundContext'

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
}) => {
  const theme = useTheme()
  const hasBackgroundImage = usePageBackground()
  const surface = hasBackgroundImage
    ? theme.isDark ? 'rgba(0,0,0,0.14)' : 'rgba(255,255,255,0.35)'
    : theme['c-main-background']

  return (
    <View style={styles.container}>
      {RECOMMENDATION_TABS.map(tab => {
        const selected = activeTab === tab.id
        return (
          <TouchableOpacity
            key={tab.id}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected }}
            activeOpacity={0.7}
            style={[styles.tab, {
              backgroundColor: selected ? theme['c-primary-background'] : surface,
              borderColor: selected ? theme['c-primary'] : 'transparent',
            }]}
            onPress={() => onTabChange(tab.id)}
          >
            <Text
              size={13}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              style={[styles.label, { fontWeight: selected ? '700' : '500' }]}
              color={selected ? theme['c-primary'] : theme['c-font-label']}
            >{tab.label}</Text>
          </TouchableOpacity>
        )
      })}
    </View>
  )
})

const styles = StyleSheet.create({
  container: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 2,
    paddingBottom: 12,
    gap: 8,
  },
  tab: {
    flex: 1,
    minWidth: 0,
    minHeight: 40,
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 4,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { textAlign: 'center', flexShrink: 1 },
})
