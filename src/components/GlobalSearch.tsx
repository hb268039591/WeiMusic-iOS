import { memo, useRef, useState } from 'react'
import { View, TouchableOpacity } from 'react-native'
import Input, { type InputType } from '@/components/common/Input'
import { Icon } from '@/components/common/Icon'
import { createStyle } from '@/utils/tools'
import { useTheme } from '@/store/theme/hook'
import { usePageBackground } from '@/components/PageBackgroundContext'

const GlobalSearch = () => {
  const theme = useTheme()
  const hasBackgroundImage = usePageBackground()
  const [text, setText] = useState('')
  const inputRef = useRef<InputType>(null)

  const handleSearch = () => {
    const searchText = text.trim()
    if (!searchText) return

    global.app_event.triggerSearch(searchText)
    setText('')
    inputRef.current?.blur()
  }

  return (
    <View style={styles.container}>
      <Input
        ref={inputRef}
        placeholder="搜索歌曲、歌手、专辑"
        value={text}
        onChangeText={setText}
        onSubmitEditing={handleSearch}
        style={{ ...styles.input, backgroundColor: hasBackgroundImage ? 'transparent' : theme['c-primary-input-background'] }}
      />
      <TouchableOpacity style={styles.searchBtn} onPress={handleSearch}>
        <Icon name="search-2" color={theme['c-font-label']} size={18} />
      </TouchableOpacity>
    </View>
  )
}

const styles = createStyle({
  container: {
    height: 44,
    flexGrow: 0,
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingHorizontal: 12,
    width: '100%',
  },
  input: {
    height: 42,
    paddingLeft: 32,
    paddingRight: 4,
  },
  searchBtn: {
    position: 'absolute',
    left: 12,
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 5,
  },
})

export default memo(GlobalSearch)
