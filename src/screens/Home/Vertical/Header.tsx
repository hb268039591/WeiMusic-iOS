import { useMemo } from 'react'
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import { useNavActiveId, useStatusbarHeight } from '@/store/common/hook'
import { useSettingValue } from '@/store/setting/hook'
import { useI18n } from '@/lang'
import { setNavActiveId, goToRecommendation } from '@/core/common'
import { getEffectiveFlatOrder } from '@/config/constant'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import StatusBar from '@/components/common/StatusBar'
import SearchTypeSelector from '@/screens/Home/Views/Search/SearchTypeSelector'
import GlobalSearch from '@/components/GlobalSearch'
import { usePageBackground } from '@/components/PageBackgroundContext'

export default () => {
  const theme = useTheme()
  const hasBackgroundImage = usePageBackground()
  const activeId = useNavActiveId()
  const top = useStatusbarHeight()
  const t = useI18n()
  const status = useSettingValue('common.navStatus')
  const order = useSettingValue('common.navOrder')
  const flatOrder = useSettingValue('common.navFlatOrder')
  const tabs = useMemo(() => getEffectiveFlatOrder(flatOrder, order)
    .filter(id => !['nav_setting', 'nav_search', 'nav_play_history'].includes(id) && (status[id] ?? true)), [flatOrder, order, status])

  return (
    <View style={{ paddingTop: top, backgroundColor: hasBackgroundImage ? 'transparent' : theme['c-app-background'] }}>
      <StatusBar />
      <View style={styles.topRow}>
        <ScrollView horizontal style={styles.tabScroll} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
          {tabs.map(id => (
            <TouchableOpacity key={id} accessibilityRole="tab" accessibilityState={{ selected: activeId === id }}
              style={[styles.tab, { backgroundColor: hasBackgroundImage ? (theme.isDark ? 'rgba(0,0,0,0.14)' : 'rgba(255,255,255,0.35)') : theme['c-main-background'], borderColor: activeId === id ? theme['c-primary'] : 'transparent' }, activeId === id && { backgroundColor: theme['c-primary-background'] }]}
              onPress={() => id === 'nav_tx_daily_rec' ? goToRecommendation() : setNavActiveId(id)}>
              <Text size={15} numberOfLines={1} style={{ fontWeight: activeId === id ? '700' : '500', flexShrink: 0 }} color={activeId === id ? theme['c-primary'] : theme['c-font-label']}>
                {t(id)}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="设置" style={[styles.icon, { backgroundColor: hasBackgroundImage ? 'rgba(255,255,255,0.35)' : theme['c-main-background'] }]} onPress={() => setNavActiveId('nav_setting')}>
          <Icon name="setting" size={22} color={theme['c-font']} />
        </TouchableOpacity>
      </View>
      {activeId !== 'nav_search' && <View style={[styles.search, { backgroundColor: hasBackgroundImage ? (theme.isDark ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.35)') : theme['c-primary-input-background'] }]}>
        <GlobalSearch />
      </View>}
      {activeId === 'nav_search' && <SearchTypeSelector />}
    </View>
  )
}

const styles = StyleSheet.create({
  topRow: { minHeight: 64, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  tabScroll: { flex: 1, flexGrow: 1, minWidth: 0 },
  icon: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
  search: { marginHorizontal: 20, marginTop: 4, marginBottom: 12, height: 44, flexShrink: 0, borderRadius: 16, justifyContent: 'center' },
  tabs: { paddingVertical: 8, gap: 8, alignItems: 'center' },
  tab: { minHeight: 40, flexShrink: 0, paddingHorizontal: 16, paddingVertical: 8, borderWidth: 1, borderRadius: 20, justifyContent: 'center' },
})
