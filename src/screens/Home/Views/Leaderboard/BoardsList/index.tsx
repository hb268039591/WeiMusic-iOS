import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import { StyleSheet, View } from 'react-native'
import List, { type ListType, type ListProps } from './List'
import ListMenu, { type ListMenuType, type Position } from './ListMenu'
import { type BoardItem } from '@/store/leaderboard/state'

export interface BoardsListProps {
  selection?: { list: BoardItem[], activeId: string }
  onBoundChange: (listId: string) => void
  onPlay: (listId: string) => void
  onCollect: (listId: string, name: string) => void
}
export interface BoardsListType {
  setList: (list: BoardItem[], activeId: string) => void
}

export default forwardRef<BoardsListType, BoardsListProps>(
  ({ onBoundChange, onPlay, onCollect, selection }, ref) => {
    const listRef = useRef<ListType>(null)
    const listMenuRef = useRef<ListMenuType>(null)

    // iOS mounts the drawer after measuring its width; replay the retained data on mount.
    useEffect(() => {
      if (selection) listRef.current?.setList(selection.list, selection.activeId)
    }, [selection])

    useImperativeHandle(
      ref,
      () => ({
        setList(list, listId) {
          listRef.current?.setList(list, listId)
        },
      }),
      []
    )

    const handleShowMenu: ListProps['onShowMenu'] = (
      { listId, name, index },
      position: Position
    ) => {
      listMenuRef.current?.show(
        {
          listId,
          index,
          name,
        },
        position
      )
    }

    return (
      <View style={styles.container}>
        <List ref={listRef} onBoundChange={onBoundChange} onShowMenu={handleShowMenu} />
        <ListMenu
          ref={listMenuRef}
          onHideMenu={() => listRef.current?.hideMenu()}
          onPlay={({ listId }) => {
            onPlay(listId)
          }}
          onCollect={({ listId, name }) => {
            onCollect(listId, name)
          }}
        />
      </View>
    )
  }
)

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    flexShrink: 1,
  },
})
