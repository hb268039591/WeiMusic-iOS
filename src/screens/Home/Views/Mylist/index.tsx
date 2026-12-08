import { useEffect, useState } from 'react'
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native'
import LocalLists from './LocalLists'
import QQPlaylists from '../TxPlaylist'
import KugouPlaylists from '../KgPlaylist'
import NeteasePlaylists from '../MyPlaylist'
import Text from '@/components/common/Text'
import { useTheme } from '@/store/theme/hook'
import { getLibraryTab, selectLibraryTab, subscribeLibraryTab } from '@/core/libraryNavigation'

const tabs = [
  { id: 'local', label: '本地列表', Component: LocalLists },
  { id: 'tx', label: 'QQ音乐歌单', Component: QQPlaylists },
  { id: 'kg', label: '酷狗歌单', Component: KugouPlaylists },
  { id: 'wy', label: '网易歌单', Component: NeteasePlaylists },
] as const

export default () => {
  const [selected, setSelected] = useState(getLibraryTab)
  const theme = useTheme()
  useEffect(() => subscribeLibraryTab(setSelected), [])
  const Component = tabs.find(tab => tab.id === selected)!.Component
  return (
    <View style={styles.container}>
      <ScrollView horizontal style={styles.tabBar} contentContainerStyle={styles.tabs} showsHorizontalScrollIndicator={false}>
        {tabs.map(tab => (
          <TouchableOpacity key={tab.id} accessibilityRole="tab" accessibilityState={{ selected: selected === tab.id }}
            onPress={() => selectLibraryTab(tab.id)} style={[styles.tab, selected === tab.id && { borderBottomColor: theme['c-primary'] }]}>
            <Text size={14} color={selected === tab.id ? theme['c-primary'] : theme['c-font-label']}>{tab.label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
      <View style={styles.content}><Component /></View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  tabBar: { height: 48, flexGrow: 0, flexShrink: 0 },
  tabs: { paddingHorizontal: 12, alignItems: 'center', gap: 12 },
  tab: { height: 44, paddingHorizontal: 6, justifyContent: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent' },
  content: { flex: 1 },
})
