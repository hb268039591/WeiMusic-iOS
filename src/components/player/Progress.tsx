import { memo, useCallback, useEffect, useRef, useState } from 'react'
import { Animated, Easing, View, PanResponder } from 'react-native'
import { useDrag } from '@/utils/hooks'
import { createStyle } from '@/utils/tools'
import { useTheme } from '@/store/theme/hook'
// import { scaleSizeW } from '@/utils/pixelRatio'
// import { AppColors } from '@/theme'

const DefaultBar = memo(() => {
  // const theme = useTheme()

  return (
    <View
      style={{
        ...styles.progressBar,
        // backgroundColor: theme['c-primary-light-200-alpha-900'],
        position: 'absolute',
        width: '100%',
        left: 0,
        top: 0,
      }}
    ></View>
  )
})

const BufferedBar = memo(({ progress }: { progress: number }) => {
  // console.log(bufferedProgress)
  const theme = useTheme()
  return (
    <View
      style={{
        ...styles.progressBar,
        backgroundColor: theme['c-primary-light-600-alpha-900'],
        position: 'absolute',
        width: `${progress * 100}%`,
        left: 0,
        top: 0,
      }}
    ></View>
  )
})

const PreassBar = memo(
  ({
    onDragState,
    setDragProgress,
    onSetProgress,
    onPreview,
  }: {
    onDragState: (drag: boolean) => void
    setDragProgress: (progress: number) => void
    onSetProgress: (progress: number) => void
    onPreview?: (progress: number) => void
  }) => {
    const { onLayout, onDragStart, onDragEnd, onDrag } = useDrag(
      onSetProgress,
      onDragState,
      setDragProgress,
      onPreview
    )
    // const handlePress = useCallback((event: GestureResponderEvent) => {
    //   onPress(event.nativeEvent.locationX)
    // }, [onPress])

    const panResponder = useRef(
      PanResponder.create({
        onStartShouldSetPanResponderCapture: () => true,
        onMoveShouldSetPanResponderCapture: () => true,

        // onMoveShouldSetPanResponder: () => true,
        onPanResponderMove: (evt, gestureState) => {
          onDrag(gestureState.dx)
        },
        onPanResponderGrant: (evt, gestureState) => {
          // console.log(evt.nativeEvent.locationX, gestureState)
          // 通知播放进度模块进入拖动态：否则每秒校准会用引擎旧位置把歌词时钟拽回，
          // 拖动时高亮行与手指位置不同步。
          global.app_event.progressDragState(true)
          onDragStart(gestureState.dx, evt.nativeEvent.locationX)
        },
        onPanResponderRelease: () => {
          global.app_event.progressDragState(false)
          onDragEnd()
        },
        // 手势被父级抢走时也必须结束拖动并放开进度：否则歌词时钟会一直停在预览位置。
        onPanResponderTerminate: () => {
          global.app_event.progressDragState(false)
          onDragEnd()
        },
        onPanResponderTerminationRequest: () => false,
      })
    ).current

    return <View onLayout={onLayout} style={styles.pressBar} {...panResponder.panHandlers} />
  }
)

const Progress = ({
  progress,
  duration,
  buffered,
  paddingTop,
}: {
  progress: number
  duration: number
  buffered: number
  paddingTop?: number
}) => {
  // const { progress } = usePlayTimeBuffer()
  const theme = useTheme()
  const [draging, setDraging] = useState(false)
  const [dragProgress, setDragProgress] = useState(0)
  // console.log(progress)
  // 播放中 playProgressChanged 约每 1s 触发一次，进度条原本是秒级跳变。
  // 非拖动时用 Animated 在两次更新之间做线性补间，让进度条连续平滑滑动。
  const animProgress = useRef(new Animated.Value(progress)).current
  const lastUpdateTimeRef = useRef(0)
  useEffect(() => {
    if (draging) return
    const now = Date.now()
    const dt = lastUpdateTimeRef.current ? now - lastUpdateTimeRef.current : 1000
    lastUpdateTimeRef.current = now
    const target = progress
    const current = animProgress.__getValue()
    // 切歌 / 后退 seek 等进度回退时直接跳到目标，避免反向补间
    if (target < current - 1e-6) {
      animProgress.setValue(target)
      return
    }
    const anim = Animated.timing(animProgress, {
      toValue: target,
      duration: Math.min(Math.max(dt, 250), 1500),
      easing: Easing.linear,
      useNativeDriver: false,
    })
    anim.start()
    return () => anim.stop()
  }, [progress, draging, animProgress])

  const durationRef = useRef(duration)
  useEffect(() => {
    durationRef.current = duration
  }, [duration])
  const onSetProgress = useCallback((progress: number) => {
    global.app_event.setProgress(progress * durationRef.current)
  }, [])
  // bug③: 拖动中实时把歌词时钟重锚到手指位置（毫秒），不 seek 音频，避免高亮行错位
  const onPreview = useCallback((progress: number) => {
    global.app_event.progressDragPreview(progress * durationRef.current * 1000)
  }, [])

  return (
    <View style={{ ...styles.progress, paddingTop }}>
      <View style={{ flex: 1 }}>
        <DefaultBar />
        <BufferedBar progress={buffered} />
        {draging ? (
          // 拖动期间只渲染拖动进度条：左右拖动都实时跟随手指。
          // 原实现在这里还渲染了一条 width: progressStr 的当前进度条，但 progressStr 从未声明，
          // 一旦开始拖动就会抛 ReferenceError，整个播放页直接崩溃。
          <View
            style={{
              ...styles.progressBar,
              backgroundColor: theme['c-primary-light-100-alpha-800'],
              width: `${dragProgress * 100}%`,
              position: 'absolute',
              left: 0,
              top: 0,
            }}
          />
        ) : (
          <Animated.View
            style={{
              ...styles.progressBar,
              backgroundColor: theme['c-primary-alpha-900'],
              width: animProgress.interpolate({
                inputRange: [0, 1],
                outputRange: ['0%', '100%'],
              }),
              position: 'absolute',
              left: 0,
              top: 0,
            }}
          />
        )}
      </View>
      <PreassBar
        onDragState={setDraging}
        setDragProgress={setDragProgress}
        onSetProgress={onSetProgress}
        onPreview={onPreview}
      />
      {/* <View style={{ ...styles.progressBar, height: '100%', width: progressStr }}><Pressable style={styles.progressDot}></Pressable></View> */}
    </View>
  )
}

// const progressContentPadding = 9
// const progressHeight = 3
const styles = createStyle({
  progress: {
    flex: 1,
    // backgroundColor: 'rgba(0,0,0,0.2)',
    zIndex: 1,
  },
  progressBar: {
    height: '100%',
    borderRadius: 3,
  },
  pressBar: {
    position: 'absolute',
    // backgroundColor: 'rgba(0,0,0,0.5)',
    left: 0,
    top: 0,
    // height: progressContentPadding * 2 + progressHeight,
    height: '100%',
    width: '100%',
  },
})

export default Progress
