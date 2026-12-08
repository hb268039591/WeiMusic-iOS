export const WEI_NAV_REVISION = 1
export const WEI_NAV_ORDER = [
  'nav_tx_daily_rec', 'nav_top', 'nav_love', 'nav_search', 'nav_songlist',
  'nav_tx_playlist', 'nav_kg_playlist', 'nav_my_playlist', 'nav_kg_daily_rec',
  'nav_daily_rec', 'nav_followed_artists', 'nav_subscribed_albums',
  'nav_webdav', 'nav_local_download', 'nav_play_history', 'nav_setting',
] as const

export const WEI_NAV_STATUS = {
  nav_tx_daily_rec: true, nav_top: true, nav_love: true, nav_search: true,
  nav_songlist: false, nav_tx_playlist: false, nav_kg_playlist: false,
  nav_my_playlist: false, nav_kg_daily_rec: false, nav_daily_rec: false,
  nav_followed_artists: false, nav_subscribed_albums: false, nav_webdav: false,
  nav_local_download: false, nav_play_history: false, nav_setting: true,
}

export const WEI_SEARCH_SOURCES = {
  kw: false, kg: false, tx: true, wy: true, mg: false, bilibili: false, git: false, all: false,
}

export const selectEnabledSearchSource = <T extends string>(preferred: T, sources: readonly T[]): T =>
  sources.includes(preferred) ? preferred : sources.includes('tx' as T) ? 'tx' as T : sources[0] ?? preferred
