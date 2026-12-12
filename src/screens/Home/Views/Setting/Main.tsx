import { forwardRef, useEffect, useImperativeHandle, useMemo, useState } from 'react'

import Basic from './settings/Basic'
import Player from './settings/Player'
import Search from './settings/Search'
import List from './settings/List'
import Download from './settings/Download'
import Sync from './settings/Sync'
import Backup from './settings/Backup'
import Other from './settings/Other'
import About from './settings/About'

export const SETTING_SCREENS = [
  'basic',
  'player',
  'search',
  'list',
  'download',
  'sync',
  'backup',
  'other',
  'about',
] as const

export type SettingScreenIds = (typeof SETTING_SCREENS)[number]

export const normalizeSettingScreenId = (id: unknown): SettingScreenIds =>
  SETTING_SCREENS.includes(id as SettingScreenIds) ? (id as SettingScreenIds) : 'basic'

export interface MainType {
  setActiveId: (id: SettingScreenIds) => void
}

const Main = forwardRef<MainType, {}>((props, ref) => {
  const [id, setId] = useState(() => normalizeSettingScreenId(global.lx.settingActiveId))

  useEffect(() => {
    global.lx.settingActiveId = id
  }, [id])

  useImperativeHandle(ref, () => ({
    setActiveId(id) {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setId(id)
        })
      })
    },
  }))

  const component = useMemo(() => {
    switch (id) {
      case 'player':
        return <Player />
      case 'search':
        return <Search />
      case 'list':
        return <List />
      case 'download':
        return <Download />
      case 'sync':
        return <Sync />
      case 'backup':
        return <Backup />
      case 'other':
        return <Other />
      case 'about':
        return <About />
      case 'basic':
      default:
        return <Basic />
    }
  }, [id])

  return component
})

export default Main
