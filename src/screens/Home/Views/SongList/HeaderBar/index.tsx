import { forwardRef, useImperativeHandle, useRef } from 'react'
import { View } from 'react-native'
import { useTheme } from '@/store/theme/hook'

// import { useGetter, useDispatch } from '@/store'
import SortTab, { type SortTabProps, type SortTabType } from './SortTab'
// import Tag from './Tag'
// import OpenList from './OpenList'
import { createStyle } from '@/utils/tools'
// import { BorderWidths } from '@/theme'
import SourceSelector, { type SourceSelectorType, type SourceSelectorProps } from './SourceSelector'
import {ListInfoItem, type Source} from '@/store/songlist/state'
// import { useTheme } from '@/store/theme/hook'
import Tag, { type TagType, type TagProps } from './Tag'
import OpenList, { type OpenListType } from './OpenList'
// import { BorderWidths } from '@/theme'

export interface HeaderBarProps {
  onSortChange: SortTabProps['onSortChange']
  onTagChange: TagProps['onTagChange']
  onSourceChange: SourceSelectorProps['onSourceChange']
  onOpenDetail: (item: ListInfoItem) => void;
}

export interface HeaderBarType {
  setSource: (source: Source, sortId: string, tagName: string, tagId: string) => void
}

export default forwardRef<HeaderBarType, HeaderBarProps>(
  ({ onSortChange, onTagChange, onSourceChange, onOpenDetail }, ref) => {
    const sortTabRef = useRef<SortTabType>(null)
    const tagRef = useRef<TagType>(null)
    const openListRef = useRef<OpenListType>(null)
    const sourceSelectorRef = useRef<SourceSelectorType>(null)
    const theme = useTheme()

    useImperativeHandle(
      ref,
      () => ({
        setSource(source, sortId, tagName, tagId) {
          sortTabRef.current?.setSource(source, sortId)
          tagRef.current?.setSelectedTagInfo(source, tagName, tagId)
          sourceSelectorRef.current?.setSource(source)
          openListRef.current?.setInfo(source)
        },
      }),
      []
    )

    return (
      <View style={styles.searchBar}>
        <SortTab ref={sortTabRef} onSortChange={onSortChange} />
        <View style={styles.controls}>
          <View style={[styles.control, { backgroundColor: theme['c-primary-background'] }]}>
            <Tag ref={tagRef} onTagChange={onTagChange} />
          </View>
          <View style={[styles.control, { backgroundColor: theme['c-primary-background'] }]}>
            <OpenList ref={openListRef} onOpenDetail={onOpenDetail} />
          </View>
          <View style={[styles.control, { backgroundColor: theme['c-primary-background'] }]}>
            <SourceSelector ref={sourceSelectorRef} onSourceChange={onSourceChange} />
          </View>
        </View>
      </View>
    )
  }
)

const styles = createStyle({
  searchBar: { paddingHorizontal: 16, paddingVertical: 8, gap: 8, zIndex: 2 },
  controls: { flexDirection: 'row', gap: 8, alignItems: 'stretch' },
  control: { flex: 1, minWidth: 0, minHeight: 44, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
})
