import { useEffect, useRef, useState } from 'react'
import { View } from 'react-native'
import { createStyle, toast } from '@/utils/tools'

import MusicList, { type MusicListType } from '../MusicList'
import { getLeaderboardSetting, saveLeaderboardSetting } from '@/utils/data'
import DrawerLayoutFixed, {
  type DrawerLayoutFixedType,
} from '@/components/common/DrawerLayoutFixed'
import HeaderBar, { type HeaderBarType, type HeaderBarProps } from './HeaderBar'
import { scaleSizeW } from '@/utils/pixelRatio'
import { useTheme } from '@/store/theme/hook'
// import { BorderWidths } from '@/theme'
// import { useTheme } from '@/store/theme/hook'
import BoardsList, { type BoardsListType, type BoardsListProps } from '../BoardsList'
import type { InitState as CommonState } from '@/store/common/state'
import settingState from '@/store/setting/state'
import { getBoardsList } from '@/core/leaderboard'
import { COMPONENT_IDS } from '@/config/constant'
import { handleCollect, handlePlay } from '../listAction'
import boardState, { type BoardItem } from '@/store/leaderboard/state'

const MAX_WIDTH = scaleSizeW(200)

export default () => {
  const [selection, setSelection] = useState<{ list: BoardItem[], activeId: string }>()
  const sourceRequest = useRef(0)
  const drawer = useRef<DrawerLayoutFixedType>(null)
  const theme = useTheme()
  const musicListRef = useRef<MusicListType>(null)
  const isUnmountedRef = useRef(false)
  const boardsListRef = useRef<BoardsListType>(null)
  const headerBarRef = useRef<HeaderBarType>(null)
  const boundInfo = useRef<{ source: LX.OnlineSource; id: string | null }>({
    source: 'kw',
    id: null,
  })
  // const [width, setWidth] = useState(0)

  const handleBoundChange = (source: LX.OnlineSource, id: string) => {
    musicListRef.current?.loadList(source, id)
    void saveLeaderboardSetting({
      source,
      boardId: id,
    })
  }
  const onBoundChange: BoardsListProps['onBoundChange'] = (id) => {
    boundInfo.current.id = id
    setSelection(current => current ? { ...current, activeId: id } : current)
    const source = boundInfo.current.source
    const request = sourceRequest.current
    void getBoardsList(source).then((list) => {
      if (isUnmountedRef.current || request !== sourceRequest.current) return
      requestAnimationFrame(() => {
        const bound = list.find((l) => l.id == id)
        headerBarRef.current?.setBound(source, id, bound?.name ?? 'Unknown')
      })
    }).catch(() => toast('榜单分类加载失败，请稍后重试'))
    handleBoundChange(boundInfo.current.source, id)
    requestAnimationFrame(() => {
      drawer.current?.closeDrawer()
    })
  }
  const onPlay: BoardsListProps['onPlay'] = (id) => {
    boundInfo.current.id = id
    void handlePlay(id, boardState.listDetailInfo.list)
  }
  const onCollect: BoardsListProps['onCollect'] = (id, name) => {
    boundInfo.current.id = id
    void handleCollect(id, name, boundInfo.current.source)
  }
  const onShowBound = () => {
    requestAnimationFrame(() => {
      drawer.current?.openDrawer()
    })
  }
  const onSourceChange: HeaderBarProps['onSourceChange'] = (source) => {
    boundInfo.current.source = source
    const request = ++sourceRequest.current
    void getBoardsList(source).then((list) => {
      if (isUnmountedRef.current || request !== sourceRequest.current || !list.length) return
      const id = list[0].id
      const name = list[0].name
      boundInfo.current.id = id
      setSelection({ list, activeId: id })
      headerBarRef.current?.setBound(source, id, name ?? 'Unknown')
      handleBoundChange(source, id)
    }).catch(() => {
      if (!isUnmountedRef.current && request === sourceRequest.current) toast('榜单分类加载失败，请稍后重试')
    })
  }

  const navigationView = () => {
    return (
      <BoardsList
        ref={boardsListRef}
        selection={selection}
        onBoundChange={onBoundChange}
        onCollect={onCollect}
        onPlay={onPlay}
      />
    )
  }

  // const theme = useTheme()

  useEffect(() => {
    const handleFixDrawer = (id: CommonState['navActiveId']) => {
      if (id == 'nav_top') drawer.current?.fixWidth()
    }
    global.state_event.on('navActiveIdUpdated', handleFixDrawer)

    isUnmountedRef.current = false
    void getLeaderboardSetting().then(({ source, boardId }) => {
      if (isUnmountedRef.current || sourceRequest.current) return
      boundInfo.current.source = source
      boundInfo.current.id = boardId
      const request = ++sourceRequest.current
      void getBoardsList(source).then((list) => {
        if (isUnmountedRef.current || request !== sourceRequest.current) return
        const bound = list.find((l) => l.id == boardId)
        setSelection({ list, activeId: boardId })
        headerBarRef.current?.setBound(source, boardId, bound?.name ?? 'Unknown')
      }).catch(() => {
        if (!isUnmountedRef.current && request === sourceRequest.current) toast('榜单分类加载失败，请稍后重试')
      })
      musicListRef.current?.loadList(source, boardId)
    }).catch(() => {
      if (!isUnmountedRef.current) toast('读取榜单设置失败，请稍后重试')
    })

    return () => {
      global.state_event.off('navActiveIdUpdated', handleFixDrawer)
      isUnmountedRef.current = true
      sourceRequest.current++
    }
  }, [])

  return (
    <DrawerLayoutFixed
      ref={drawer}
      visibleNavNames={[COMPONENT_IDS.home]}
      // drawerWidth={width}
      widthPercentage={0.82}
      widthPercentageMax={MAX_WIDTH}
      drawerPosition={settingState.setting['common.drawerLayoutPosition']}
      renderNavigationView={navigationView}
      drawerBackgroundColor={theme['c-content-background']}
      style={{ elevation: 1 }}
    >
      <View style={styles.container}>
        <HeaderBar ref={headerBarRef} onShowBound={onShowBound} onSourceChange={onSourceChange} />
        <MusicList ref={musicListRef} />
      </View>
    </DrawerLayoutFixed>
    // <View style={styles.container}>
    //   <LeftBar
    //     ref={leftBarRef}
    //     onChangeList={handleChangeBound}
    //   />
    //   <MusicList
    //     ref={musicListRef}
    //   />
    // </View>
  )
}

const styles = createStyle({
  container: {
    width: '100%',
    flex: 1,
    flexDirection: 'column',
    // borderTopWidth: BorderWidths.normal,
  },
  // content: {
  //   flex: 1,
  // },
})
