export type LibraryTab = 'local' | 'tx' | 'kg' | 'wy'
export const LIBRARY_NAV_TABS = {
  nav_tx_playlist: 'tx', nav_kg_playlist: 'kg', nav_my_playlist: 'wy',
} as const

let selectedTab: LibraryTab = 'local'
const listeners = new Set<(tab: LibraryTab) => void>()
export const getLibraryTab = () => selectedTab
export const selectLibraryTab = (tab: LibraryTab) => {
  selectedTab = tab
  for (const listener of listeners) listener(tab)
}
export const subscribeLibraryTab = (listener: (tab: LibraryTab) => void) => {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
