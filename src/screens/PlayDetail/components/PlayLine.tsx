import { forwardRef, useImperativeHandle, useRef, useState } from 'react'
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  View,
  TouchableOpacity,
  Animated,
} from 'react-native'
import Text from '@/components/common/Text'
import { createStyle } from '@/utils/tools'
import { type Lines } from 'lrc-file-parser'
import { useTheme } from '@/store/theme/hook'
import { BorderWidths } from '@/theme'
import { formatPlayTime2 } from '@/utils'
import { Icon } from '@/components/common/Icon'
import { findLyricLineAtOffset } from '@/utils/lyricScroll'

export interface PlayLineLayoutInfo {
  spaceHeight: number
  lineHeights: number[]
  /**
   * 每行行首相对内容顶部的偏移（含 spaceHeight），由 LyricScrollLayout.getLineOffsets 生成。
   * 有它时按其二分定位拖拽引导线所在行；没有时退回按行高累加（缺失行高按平均值补齐）。
   */
  lineOffsets?: number[]
}

export interface PlayLineType {
  updateScrollInfo: (
    scrollInfo: NativeSyntheticEvent<NativeScrollEvent>['nativeEvent'] | null
  ) => void
  updateLayoutInfo: (listLayoutInfo: PlayLineLayoutInfo) => void
  updateLyricLines: (lyricLines: Lines) => void
  setVisible: (visible: boolean) => void
}

export interface PlayLineProps {
  onPlayLine: (time: number) => void
}

const ANIMATION_DURATION = 300

export default forwardRef<PlayLineType, PlayLineProps>(({ onPlayLine }, ref) => {
  const theme = useTheme()
  const [scrollInfo, setScrollInfo] = useState<
    NativeSyntheticEvent<NativeScrollEvent>['nativeEvent'] | null
  >(null)
  const [listLayoutInfo, setListLayoutInfo] = useState<PlayLineLayoutInfo>({
    spaceHeight: 0,
    lineHeights: [],
  })
  const [lyricLines, setLyricLines] = useState<Lines>([])
  const [visible, setVisible] = useState(false)
  const opsAnim = useRef<Animated.Value>(new Animated.Value(0)).current

  const setShow = (visible: boolean) => {
    Animated.timing(opsAnim, {
      toValue: visible ? 1 : 0,
      duration: ANIMATION_DURATION,
      useNativeDriver: true,
    }).start(() => {
      if (!visible) setVisible(false)
    })
  }

  useImperativeHandle(ref, () => ({
    updateScrollInfo(scrollInfo) {
      setScrollInfo(scrollInfo)
    },
    updateLayoutInfo(listLayoutInfo) {
      setListLayoutInfo(listLayoutInfo)
    },
    updateLyricLines(lyricLines) {
      setLyricLines(lyricLines)
    },
    setVisible(visible) {
      if (visible) {
        setVisible(true)
      }
      requestAnimationFrame(() => {
        setShow(visible)
      })
      // setVisible()
    },
  }))

  const handlePlayLine = () => {
    onPlayLine(time / 1000)
  }

  if (!scrollInfo || !visible) return null
  // 引导线位置：列表内容坐标下视口 40% 处（与组件 top:'40%' 对齐）。
  const guideOffset = scrollInfo.contentOffset.y + scrollInfo.layoutMeasurement.height * 0.4
  // 用行首偏移表反查所在行，缺失行高不会再让累加变成 NaN 而选中错误的一行。
  const targetLineNum = findLyricLineAtOffset({
    offset: guideOffset,
    lineCount: lyricLines.length,
    spaceHeight: listLayoutInfo.spaceHeight,
    lineHeights: listLayoutInfo.lineHeights,
    lineOffsets: listLayoutInfo.lineOffsets,
  })
  const time = lyricLines[targetLineNum]?.time ?? 0
  const timeLabel = formatPlayTime2(time / 1000)
  return (
    <Animated.View style={{ ...styles.playLine, opacity: opsAnim }}>
      <Text style={styles.label} color={theme['c-primary-font']} size={13}>
        {timeLabel}
      </Text>
      <View style={styles.lineContent}>
        <View style={{ ...styles.line, borderBottomColor: theme['c-primary-alpha-700'] }} />
        <TouchableOpacity style={styles.button} onPress={handlePlayLine}>
          <Icon name="play" color={theme['c-button-font']} size={18} />
        </TouchableOpacity>
      </View>
    </Animated.View>
  )
})

const styles = createStyle({
  playLine: {
    position: 'absolute',
    width: '100%',
    top: '40%',
    left: 0,
    height: 2,
    // paddingTop: 5,
    // paddingBottom: 5,
    // backgroundColor: 'rgba(0,0,0,0.1)',
  },
  label: {
    position: 'absolute',
    right: 45,
    bottom: 3,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  lineContent: {
    // backgroundColor: 'rgba(0,0,0,0.1)',
    position: 'absolute',
    width: '100%',
    height: 20,
    top: -10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  line: {
    marginLeft: 30,
    borderBottomWidth: BorderWidths.normal2,
    borderStyle: 'dashed',
    flex: 1,
  },
  button: {
    flex: 0,
    paddingLeft: 5,
    paddingRight: 15,
  },
})
