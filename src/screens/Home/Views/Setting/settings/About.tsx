import { memo, useState } from 'react'
import { Image, Modal, SafeAreaView, ScrollView, View, TouchableOpacity } from 'react-native'
import { createStyle, openUrl } from '@/utils/tools'
import Text from '@/components/common/Text'
import { APP_NAME, APP_VERSION, APP_AUTHOR, APP_GITHUB } from '@/config/weiMusic'
import { WEI_RELEASES } from '@/config/weiReleases'
import { useTheme } from '@/store/theme/hook'
import { Icon } from '@/components/common/Icon'

export const AboutContent = () => {
  const theme = useTheme()
  const [expanded, setExpanded] = useState<string[]>([APP_VERSION])
  const muted = theme['c-font-label']
  const surface = theme['c-content-background']
  return <View style={styles.container}>
    <View style={styles.identity}>
      <Image accessibilityLabel="薇Music 图标" source={require('@/resources/wei-music-icon.png')} style={styles.logo} />
      <Text style={styles.appName}>{APP_NAME}</Text>
      <Text color={muted} style={styles.version}>版本 {APP_VERSION}</Text>
      <Text color={muted} style={styles.tagline}>一个专注播放体验的音乐应用。</Text>
    </View>
    <View accessibilityState={{ disabled: true }} style={[styles.update, { borderColor: muted }]}>
      <Icon name="download-2" size={19} color={muted} /><Text color={muted}>暂不支持检查更新</Text>
    </View>
    <View style={[styles.details, { backgroundColor: surface }]}>
      {[['应用名称', APP_NAME], ['当前版本', APP_VERSION], ['作者', APP_AUTHOR]].map(([label, value]) =>
        <View key={label} style={styles.row}><Text color={muted} style={styles.label}>{label}</Text><Text selectable style={styles.value}>{value}</Text></View>
      )}
      <TouchableOpacity accessibilityRole="link" accessibilityLabel="打开薇Music GitHub 仓库" onPress={() => { void openUrl(APP_GITHUB) }} style={styles.row}>
        <Text color={muted} style={styles.label}>GitHub</Text><Text color="#1682ed" style={styles.value}>hb268039591/WeiMusic-IPA</Text><Icon name="chevron-right" size={16} color="#1682ed" />
      </TouchableOpacity>
    </View>
    <View style={styles.logHeading}><Icon name="music_time" size={23} color="#1682ed" /><Text style={styles.logTitle}>更新日志</Text></View>
    {WEI_RELEASES.map(release => {
      const open = expanded.includes(release.version)
      return <View key={release.version} style={[styles.release, { backgroundColor: surface, borderColor: open ? '#82b6ef' : muted }]}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={`v${release.version} 更新日志`} accessibilityState={{ expanded: open }} onPress={() => setExpanded(current => open ? current.filter(v => v !== release.version) : [...current, release.version])} style={styles.releaseHeader}>
          <View style={styles.badge}><Text color="#ffffff" style={styles.badgeText}>v{release.version}</Text></View>
          <Text color={muted} style={styles.date}>{release.date}</Text>
          <View style={{ transform: [{ rotate: open ? '90deg' : '0deg' }] }}><Icon name="chevron-right" size={18} color={muted} /></View>
        </TouchableOpacity>
        {open && <View style={styles.changes}>{release.changes.map(change => <View key={change} style={styles.change}><View style={styles.dot} /><Text style={styles.changeText}>{change}</Text></View>)}</View>}
      </View>
    })}
    <Text color={muted} style={styles.note}>历史版本按修改记录整理，重复打包不计入版本次数。</Text>
    <Text style={styles.thanksTitle}>致谢</Text>
    {[
      ['LX-Y-Music-IOS', 'https://github.com/1970905901/LX-Y-Music-IOS'],
      ['kgka_Music_hl', 'https://github.com/umr-xiaomai/kgka_Music_hl'],
      ['lx-music-mobile', 'https://github.com/lyswhut/lx-music-mobile'],
      ['Q-1515/lx-music-mobile', 'https://github.com/Q-1515/lx-music-mobile/tree/ios-adaptation'],
      ['WalnutBai/lx-lxwalnut-music-mobile', 'https://github.com/WalnutBai/lx-lxwalnut-music-mobile/tree/main-debug'],
    ].map(([name, url]) => <TouchableOpacity key={url} accessibilityRole="link" onPress={() => { void openUrl(url) }} style={styles.credit}><Text color="#1682ed" style={styles.creditText}>{name}</Text></TouchableOpacity>)}
  </View>
}

export default memo(() => {
  const [visible, setVisible] = useState(false)
  const theme = useTheme()
  return <>
    <TouchableOpacity accessibilityRole="button" style={styles.entry} onPress={() => setVisible(true)}>
      <Text size={16}>关于 {APP_NAME}</Text><Text size={14} color={theme['c-font-label']}>v{APP_VERSION}</Text><Icon name="chevron-right" size={16} />
    </TouchableOpacity>
    <Modal visible={visible} animationType="slide" onRequestClose={() => setVisible(false)} presentationStyle="fullScreen">
      <SafeAreaView style={{ flex: 1, backgroundColor: theme['c-main-background'] }}>
        <View style={styles.titleBar}><TouchableOpacity accessibilityRole="button" accessibilityLabel="返回" style={styles.back} onPress={() => setVisible(false)}><Icon name="chevron-left" size={26} /></TouchableOpacity><Text style={styles.heading}>关于</Text></View>
        <ScrollView contentContainerStyle={styles.page}><AboutContent /></ScrollView>
      </SafeAreaView>
    </Modal>
  </>
})

const styles = createStyle({
  entry: { minHeight: 56, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 14, gap: 12 },
  titleBar: { minHeight: 62, justifyContent: 'center', paddingLeft: 66 },
  back: { position: 'absolute', left: 4, width: 52, height: 48, justifyContent: 'center', alignItems: 'center' },
  heading: { fontSize: 24, fontWeight: '700' },
  page: { flexGrow: 1 },
  container: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 22, paddingBottom: 36 },
  identity: { alignItems: 'center', paddingTop: 24, paddingBottom: 28 },
  logo: { width: 108, height: 108, borderRadius: 8 },
  appName: { fontSize: 28, fontWeight: '800', marginTop: 18 },
  version: { fontSize: 17, fontWeight: '600', marginTop: 10 },
  tagline: { fontSize: 15, lineHeight: 24, textAlign: 'center', marginTop: 10 },
  update: { minHeight: 44, borderWidth: 1, borderRadius: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, opacity: 0.6, padding: 8, marginBottom: 24 },
  details: { paddingVertical: 8, paddingHorizontal: 16 },
  row: { minHeight: 49, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 },
  label: { fontSize: 15, width: 70 },
  value: { flex: 1, flexShrink: 1, textAlign: 'right', fontSize: 15, lineHeight: 22, fontWeight: '600' },
  logHeading: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 30, marginBottom: 14 },
  logTitle: { fontSize: 23, fontWeight: '700' },
  release: { borderWidth: 1, borderRadius: 8, marginBottom: 12, overflow: 'hidden' },
  releaseHeader: { minHeight: 66, paddingHorizontal: 14, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  badge: { backgroundColor: '#1682ed', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 },
  badgeText: { fontSize: 16, fontWeight: '700' },
  date: { flex: 1, fontSize: 12, textAlign: 'right' },
  changes: { paddingHorizontal: 15, paddingBottom: 14 },
  change: { flexDirection: 'row', gap: 10, marginTop: 10 },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#66aceb', marginTop: 9 },
  changeText: { flex: 1, fontSize: 15, lineHeight: 24 },
  note: { fontSize: 12, lineHeight: 20, marginTop: 4 },
  thanksTitle: { fontSize: 17, fontWeight: '600', marginTop: 24, marginBottom: 8 },
  credit: { paddingVertical: 9 },
  creditText: { fontSize: 13, lineHeight: 20 },
})

