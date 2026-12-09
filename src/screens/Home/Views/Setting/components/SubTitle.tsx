import { memo, useCallback, useState, useEffect, useRef, useMemo } from 'react'

import { View, TouchableOpacity, Animated } from 'react-native'
import { createStyle } from '@/utils/tools'
import Text from '@/components/common/Text'
import { SvgIcon } from '@/components/common/SvgIcon'
import { useTheme } from '@/store/theme/hook'

interface Props {
  title: string
  children: React.ReactNode | React.ReactNode[]
  collapsible?: boolean
  compact?: boolean
  sectionId?: keyof LX.AppSetting['common.sectionExpandedStatus']
}

export default memo(
  ({ title, children, collapsible = false, compact = false, sectionId }: Props) => {
    const theme = useTheme()
    const initialExpanded = false
    
    const rotateAnimRef = useRef(new Animated.Value(initialExpanded ? 0 : 1))
    const rotateInterpolate = useMemo(() => 
      rotateAnimRef.current.interpolate({
        inputRange: [0, 1],
        outputRange: ['0deg', '180deg'],
      }),
    []
    )
    
    const [expanded, setExpanded] = useState(initialExpanded)

    useEffect(() => {
      if (!collapsible) return
      Animated.spring(rotateAnimRef.current, {
        toValue: expanded ? 0 : 1,
        useNativeDriver: true,
        friction: 7,
        tension: 40,
      }).start()
    }, [expanded, collapsible])

    const toggleExpanded = useCallback(() => {
      setExpanded(value => !value)
    }, [])

    if (!collapsible) {
      return (
        <View style={[styles.container, compact && { paddingLeft: 0, marginBottom: 12 }]}>
          <Text style={[styles.title, compact && { marginLeft: 0 }]} size={compact ? 14 : 15}>{title}</Text>
          {children}
        </View>
      )
    }

    return (
      <View style={styles.container}>
        <TouchableOpacity testID={sectionId === undefined ? undefined : String(sectionId)} accessibilityRole="button" accessibilityState={{ expanded }} style={styles.titleRow} onPress={toggleExpanded} activeOpacity={0.7}>
          <Text style={styles.title}>{title}</Text>
          <View style={styles.iconContainer}>
            <Animated.View style={{ transform: [{ rotate: rotateInterpolate }] }}>
              <SvgIcon 
                name="collapse" 
                size={16} 
                color={theme['c-font-label']} 
              />
            </Animated.View>
          </View>
        </TouchableOpacity>
        {expanded ? children : null}
      </View>
    )
  }
)

const styles = createStyle({
  container: {
    paddingLeft: 25,
    marginBottom: 18,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  title: {
    marginLeft: -10,
    marginBottom: 10,
    flex: 1,
  },
  iconContainer: {
    paddingHorizontal: 8,
  },
})
