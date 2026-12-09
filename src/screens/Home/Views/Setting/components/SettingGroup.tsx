import { memo, useState } from 'react'
import { View, TouchableOpacity, StyleSheet } from 'react-native'
import Text from '@/components/common/Text'
import { SvgIcon } from '@/components/common/SvgIcon'
import { useTheme } from '@/store/theme/hook'

interface Props {
  title: string
  description: string
  children: React.ReactNode
}

export default memo(({ title, description, children }: Props) => {
  const theme = useTheme()
  const [expanded, setExpanded] = useState(false)
  const [opened, setOpened] = useState(false)
  return (
    <View style={[styles.card, { borderColor: theme['c-border-background'] }]}>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ expanded }}
        activeOpacity={0.7} style={styles.header} onPress={() => { setOpened(true); setExpanded(value => !value) }}>
        <View style={styles.heading}>
          <Text size={15} style={styles.title}>{title}</Text>
          <Text size={12} color={theme['c-font-label']} style={styles.description}>{description}</Text>
        </View>
        <SvgIcon name={expanded ? 'collapse' : 'expand'} size={18} color={theme['c-font-label']} />
      </TouchableOpacity>
      {opened && <View style={[styles.body, { display: expanded ? 'flex' : 'none', borderTopColor: theme['c-border-background'] }]}>
        {children}
      </View>}
    </View>
  )
})

const styles = StyleSheet.create({
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, marginBottom: 10, overflow: 'hidden' },
  header: { minHeight: 70, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  heading: { flex: 1 },
  title: { fontWeight: '600' },
  description: { marginTop: 4, lineHeight: 18 },
  body: { borderTopWidth: StyleSheet.hairlineWidth, padding: 12 },
})
