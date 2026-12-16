const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const assert = require('node:assert/strict')
const { test } = require('node:test')
const { createRequire } = require('node:module')
const ts = require('typescript')
const rendererId = process.env.WEI_TEST_RENDERER_PATH || 'react-test-renderer'
const rendererRequire = createRequire(require.resolve(rendererId))
const React = rendererRequire('react')
const Renderer = require(rendererId)
const { act } = Renderer
const root = path.resolve(__dirname, '..')
const base = 'src/screens/Home/Views/DailyRec/TXDailyRec/'
const flatten = value => Object.assign({}, ...(Array.isArray(value) ? value.flat(Infinity) : [value]))
const native = {
  View: 'View', TouchableOpacity: 'Button', Image: 'Image', RefreshControl: 'RefreshControl',
  StyleSheet: { create: x => x, absoluteFillObject: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, absoluteFill: {} },
  BackHandler: { addEventListener: () => ({ remove() {} }) },
  PanResponder: { create: () => ({ panHandlers: {} }) },
  FlatList: ({ data, renderItem, ListHeaderComponent, refreshControl, ...props }) =>
    React.createElement('FlatList', { ...props, data }, ListHeaderComponent, refreshControl,
      data.map((item, index) => React.createElement(React.Fragment, { key: item.id }, renderItem({ item, index })))),
}
function fixture(overrides = {}) {
  const theme = { isDark: false, 'c-primary': '#1682ed', 'c-primary-background': '#d7e8ff', 'c-main-background': '#ffffff', 'c-font': '#111111', 'c-font-label': '#6b7280' }
  const mocks = {
    'react': React,
    'react/jsx-runtime': rendererRequire('react/jsx-runtime'),
    'react-native': native,
    '@/components/common/Text': 'Text',
    '@/components/common/Image': 'Cover',
    '@/store/theme/hook': { useTheme: () => theme },
    '@/components/PageBackgroundContext': { usePageBackground: () => true },
    '@/utils/tools': { createStyle: x => x, toast() {} },
    ...overrides,
  }
  const cache = new Map()
  const load = file => {
    const absolute = path.resolve(root, file)
    if (cache.has(absolute)) return cache.get(absolute)
    const compiled = ts.transpileModule(fs.readFileSync(absolute, 'utf8'), {
      fileName: absolute, reportDiagnostics: true,
      compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
    })
    assert.equal((compiled.diagnostics || []).filter(d => d.category === ts.DiagnosticCategory.Error).length, 0)
    const module = { exports: {} }
    const req = id => {
      if (Object.hasOwn(mocks, id)) return mocks[id]
      if (id.startsWith('.')) {
        const resolved = path.resolve(path.dirname(absolute), id)
        const candidate = [resolved + '.tsx', resolved + '.ts', resolved + '.js', resolved + '/index.tsx'].find(fs.existsSync)
        if (candidate) return load(candidate)
      }
      throw new Error('Unexpected dependency: ' + id)
    }
    vm.runInNewContext(compiled.outputText, {
      module, exports: module.exports, require: req, console, requestAnimationFrame: fn => fn(),
    }, { filename: absolute })
    cache.set(absolute, module.exports)
    return module.exports
  }
  return { load, theme }
}
const playlists = Array.from({ length: 7 }, (_, i) => ({
  id: ['99', '4908060790', '211111', '211207', '5', '6', '7'][i], name: ['猜你喜欢-沉浸刷歌', '每日30首', '百万收藏', '新歌推荐'][i] || '歌单' + i,
  cover: 'fixture-cover-' + i, playCount: i * 10000,
}))

test('four centered pill tabs share the top navigation palette, selection and callbacks', async () => {
  const { load, theme } = fixture()
  const Tabs = load(base + 'RecommendationTabs.tsx').default
  const selected = []
  let tree
  await act(async () => { tree = Renderer.create(React.createElement(Tabs, { activeTab: 'home', onTabChange: id => selected.push(id) })) })
  const buttons = tree.root.findAllByType('Button')
  assert.equal(buttons.length, 4)
  assert.equal(flatten(buttons[0].props.style).borderColor, theme['c-primary'])
  assert.equal(flatten(buttons[0].props.style).backgroundColor, theme['c-primary-background'])
  assert.equal(tree.root.findAllByType('Text')[0].props.style[0].textAlign, 'center')
  for (const button of buttons) {
    const style = flatten(button.props.style)
    assert.equal(style.flex, 1)
    assert.equal(style.minWidth, 0)
    assert.equal(style.borderRadius, 20)
    await act(async () => button.props.onPress())
  }
  assert.deepEqual(selected, ['home', 'radar', 'songlist', 'newsong'])
  await act(async () => tree.update(React.createElement(Tabs, { activeTab: 'newsong', onTabChange() {} })))
  assert.equal(tree.root.findAllByType('Button').filter(b => b.props.accessibilityState.selected).length, 1)
  assert.equal(tree.root.findAllByType('Button')[3].props.accessibilityState.selected, true)
  await act(async () => tree.unmount())
})

test('tabs adapt to dark dynamic backgrounds without a white surface', async () => {
  const { load, theme } = fixture()
  theme.isDark = true
  const Tabs = load(base + 'RecommendationTabs.tsx').default
  let tree
  await act(async () => { tree = Renderer.create(React.createElement(Tabs, { activeTab: 'radar', onTabChange() {} })) })
  assert.equal(flatten(tree.root.findAllByType('Button')[0].props.style).backgroundColor, 'rgba(0,0,0,0.14)')
  await act(async () => tree.unmount())
})

test('two feature covers form one square row and preserve original item identity on press', async () => {
  const { load } = fixture()
  const Header = load(base + 'HomePlaylistHeader.tsx').default
  const pressed = []
  let tree
  await act(async () => { tree = Renderer.create(React.createElement(Header, { playlists, onPress: item => pressed.push(item) })) })
  const buttons = tree.root.findAllByType('Button')
  assert.equal(buttons.length, 2)
  assert.equal(tree.root.findAllByType('Cover').length, 2)
  for (let i = 0; i < 2; i++) {
    assert.equal(flatten(buttons[i].props.style).aspectRatio, 1)
    assert.equal(flatten(buttons[i].props.style).flex, 1)
    assert.equal(flatten(buttons[i].props.style).overflow, 'hidden')
    assert.equal(tree.root.findAllByType('Cover')[i].props.url, playlists[i].cover)
    await act(async () => buttons[i].props.onPress())
    assert.equal(pressed[i], playlists[i])
  }
  const rows = tree.root.findAllByType('View').filter(v => v.props.style?.flexDirection === 'row')
  assert.equal(rows.length, 1)
  assert.equal(rows[0].findAllByType('Button').length, 2)
  await act(async () => tree.unmount())
})

test('empty and odd-sized recommendations keep valid cards without stretching the final item', async () => {
  const { load } = fixture()
  const Header = load(base + 'HomePlaylistHeader.tsx').default
  let tree
  for (const length of [0, 1, 3, 4]) {
    await act(async () => { tree = Renderer.create(React.createElement(Header, { playlists: playlists.slice(0, length), onPress() {} })) })
    assert.equal(tree.root.findAllByType('Button').length, Math.min(length, 2))
    if (length === 1) {
      assert.equal(tree.root.findAllByType('View').filter(v => v.props.style?.flex === 1 && v.props.style?.minWidth === 0).length, 1)
    }
    if (length === 0) assert.equal(tree.toJSON(), null)
    await act(async () => tree.unmount())
  }
})

function homeFixture() {
  let response = playlists
  let reads = 0
  const songCalls = []
  const listState = { value: [] }
  const OnlineList = React.forwardRef((props, ref) => {
    React.useImperativeHandle(ref, () => ({
      setList: list => { listState.value = list }, setStatus() {}, getList: () => listState.value,
    }))
    return React.createElement('OnlineList', props)
  })
  const f = fixture({
    '@/components/OnlineList': OnlineList,
    '@/store/player/hook': { usePlayerMusicInfo: () => ({ id: '' }) },
    '@/utils/musicSdk/tx': { dailyRec: {
      getHomeFeed: async () => { reads++; return { list: response } },
      getRadarRecommend: async () => { songCalls.push('radar'); return { list: [{ id: 'radar-song' }] } },
      getRecommendNewsong: async () => { songCalls.push('newsong'); return { list: [{ id: 'new-song' }] } },
    } },
    '@/config/constant': { LIST_IDS: { TEMP: 'temp' } },
    '@/core/list': { async setTempList() {}, setActiveList() {} },
    '@/core/player/player': { playList() {} },
    '@/core/player/playedList': { clearPlayedList() {} },
  })
  return { ...f, setResponse: value => { response = value }, getReads: () => reads, songCalls, listState }
}

test('feature header and remaining rows contain every playlist once and refresh keeps detail mapping', async () => {
  const f = homeFixture()
  const RecSongs = f.load(base + 'RecSongs.tsx').default
  const details = []
  let tree
  await act(async () => { tree = Renderer.create(React.createElement(RecSongs, { type: 'home', onOpenDetail: item => details.push(item) })) })
  const flat = tree.root.findByType('FlatList')
  assert.deepEqual(Array.from(flat.props.data, i => i.id), ['5', '6', '7'])
  assert.equal(tree.root.findAllByType('Button').length, playlists.length - 2)
  await act(async () => tree.root.findAllByType('Button')[0].props.onPress())
  assert.equal(details[0].id, playlists[1].id)
  assert.equal(details[0].source, 'tx')
  assert.equal(details[0].img, playlists[1].cover)
  assert.equal(details[0].playCount, playlists[1].playCount)
  f.setResponse(playlists.slice(0, 3).map(p => ({ ...p, name: p.name + '-updated' })))
  await act(async () => tree.root.findByType('RefreshControl').props.onRefresh())
  assert.equal(f.getReads(), 2)
  assert.equal(tree.root.findByType('FlatList').props.data.length, 0)
  assert.equal(tree.root.findAllByType('Button').length, 1)
  await act(async () => tree.root.findAllByType('Button')[0].props.onPress())
  assert.equal(details[1].name, playlists[1].name + '-updated')
  await act(async () => tree.unmount())
})

test('radar and new-song pages retain their OnlineList song loaders', async () => {
  for (const [type, id] of [['radar', 'radar-song'], ['newsong', 'new-song']]) {
    const f = homeFixture()
    const RecSongs = f.load(base + 'RecSongs.tsx').default
    let tree
    await act(async () => { tree = Renderer.create(React.createElement(RecSongs, { type })) })
    assert.equal(tree.root.findAllByType('FlatList').length, 0)
    assert.equal(tree.root.findAllByType('OnlineList').length, 1)
    assert.equal(f.listState.value[0].id, id)
    assert.deepEqual(f.songCalls, [type])
    await act(async () => tree.unmount())
  }
})

test('tab changes, swipe selection and home reset keep their existing pager behavior', async () => {
  const pages = []
  let reset
  const Pager = React.forwardRef((props, ref) => {
    React.useImperativeHandle(ref, () => ({
      setPage: value => pages.push(value), setPageWithoutAnimation: value => pages.push(value),
    }))
    return React.createElement('Pager', props)
  })
  const navs = [{ id: 'nav_tx_daily_rec' }, { id: 'nav_setting' }]
  const f = fixture({
    './RecSongs': 'RecSongsPage', './RecPlaylists': 'RecPlaylistsPage',
    '../../../../SonglistDetail': 'SonglistDetail',
    'react-native-pager-view': Pager,
    '@/store/common/state': { componentIds: [] },
    '@/config/constant': { NAV_MENUS: navs, getEffectiveFlatOrder: () => navs.map(n => n.id) },
    '@/store/setting/hook': { useSettingValue: key => key === 'common.homePageScroll' ? false : {} },
    '@/store/common/hook': { useNavActiveId: () => 'nav_tx_daily_rec' },
    '@/core/common': { setNavActiveId() {} },
    '@/core/homeNavigation': { subscribeRecommendationReset: handler => { reset = handler; return () => {} } },
  })
  const Page = f.load(base + 'QQRecommendation.tsx').default
  let tree
  await act(async () => { tree = Renderer.create(React.createElement(Page)) })
  await act(async () => tree.root.findAllByType('Button')[1].props.onPress())
  assert.equal(pages.at(-1), 1)
  await act(async () => tree.root.findByType('Pager').props.onPageSelected({ nativeEvent: { position: 3 } }))
  assert.equal(tree.root.findAllByType('Button')[3].props.accessibilityState.selected, true)
  await act(async () => tree.root.findAllByType('RecSongsPage').find(p => p.props.type === 'home').props.onOpenDetail({ id: 'fixture', source: 'tx' }))
  assert.equal(tree.root.findAllByType('SonglistDetail').length, 1)
  await act(async () => reset())
  assert.equal(tree.root.findAllByType('SonglistDetail').length, 0)
  assert.equal(tree.root.findAllByType('Button')[0].props.accessibilityState.selected, true)
  assert.equal(pages.at(-1), 0)
  await act(async () => tree.unmount())
})


test('QQ card selection ignores feed order and removed entries never return as rows', () => {
  const { splitHomePlaylists } = fixture().load(base + 'homePlaylists.ts')
  const input = [playlists[3], playlists[2], playlists[4], playlists[0], playlists[1], playlists[3]]
  const result = splitHomePlaylists(input)
  assert.deepEqual(Array.from(result.featured, p => p.id), ['4908060790', '211207'])
  assert.deepEqual(Array.from(result.remaining, p => p.id), ['5'])
  const renamed = splitHomePlaylists([{ id: '700', name: '每日30首' }, { id: '701', name: '百万收藏' }])
  assert.equal(renamed.featured[0].id, '700')
  assert.equal(renamed.remaining.length, 0)
})

test('hidden platform menus are absent from all navigation order modes but legacy IDs remain routed to collection', () => {
  const { NAV_MENUS, NAV_GROUPS, HIDDEN_LIBRARY_NAV_IDS, getEffectiveFlatOrder, getEffectiveGroupChildren } = fixture().load('src/config/constant.ts')
  const hidden = new Set(HIDDEN_LIBRARY_NAV_IDS)
  assert.equal(NAV_MENUS.some(m => hidden.has(m.id)), false)
  assert.equal(getEffectiveFlatOrder([...hidden, 'nav_love'], [...hidden]).some(id => hidden.has(id)), false)
  for (const group of NAV_GROUPS) {
    assert.equal(getEffectiveGroupChildren(group, [...hidden, ...group.children]).some(id => hidden.has(id)), false)
  }
  const library = fs.readFileSync(path.join(root, 'src/core/libraryNavigation.ts'), 'utf8')
  for (const id of hidden) assert.ok(library.includes(id))
  assert.ok(NAV_MENUS.some(m => m.id === 'nav_love'))
})

test('public NetEase recommendations validate payloads, normalize and deduplicate without a Cookie', async () => {
  let response = { statusCode: 200, body: { code: 200, result: [
    { id: 10, name: '公开歌单', picUrl: 'http://p1.music.126.net/cover.jpg', playCount: 12345 },
    { id: 10, name: '重复' }, null, { id: 'not-an-id', name: '无效' },
  ] } }
  const calls = []
  const { load } = fixture({ '../../request': { httpFetch: (url, options) => {
    calls.push({ url, options }); return { promise: Promise.resolve(response) }
  } } })
  const api = load('src/utils/musicSdk/wy/publicRecommendations.js')
  const list = await api.getPublicPlaylists()
  assert.equal(list.length, 1)
  assert.equal(list[0].id, '10')
  assert.equal(list[0].cover, 'https://p1.music.126.net/cover.jpg')
  assert.equal(list[0].playCount, 12345)
  assert.ok(calls[0].url.startsWith('https://music.163.com/'))
  assert.equal(Object.hasOwn(calls[0].options.headers, 'cookie'), false)
  for (const bad of [{ statusCode: 500 }, { statusCode: 200, body: { code: 301 } }, { statusCode: 200, body: { code: 200, result: {} } }]) {
    response = bad
    await assert.rejects(api.getPublicPlaylists(), /网易公开推荐/)
  }
  response = { statusCode: 200, body: { code: 200, result: [] } }
  assert.equal((await api.getPublicPlaylists()).length, 0)
})

function publicFixture(fetcher) {
  return fixture({ '@/utils/musicSdk/wy/publicRecommendations': { getPublicPlaylists: fetcher } })
}
const publicBase = 'src/screens/Home/Views/DailyRec/'
const publicList = playlists.map(p => ({ ...p, author: '作者', description: '简介', trackCount: 20 }))

test('NetEase public home loads without login, opens every real playlist and refreshes', async () => {
  let reads = 0
  const f = publicFixture(async () => { reads++; return publicList })
  const Page = f.load(publicBase + 'PublicRecommendations.tsx').default
  const details = []
  let tree
  await act(async () => { tree = Renderer.create(React.createElement(Page, { onOpenDetail: info => details.push(info) })) })
  assert.equal(reads, 1)
  assert.equal(tree.root.findAllByType('Button').length, publicList.length)
  assert.equal(tree.root.findByType('FlatList').props.data.length, publicList.length - 2)
  for (const button of tree.root.findAllByType('Button')) await act(async () => button.props.onPress())
  assert.deepEqual(details.map(i => i.id), publicList.map(i => i.id))
  assert.ok(details.every(i => i.source === 'wy' && i.author === '作者' && i.total === 20))
  assert.equal(details[0].img, publicList[0].cover)
  await act(async () => tree.root.findByType('RefreshControl').props.onRefresh())
  assert.equal(reads, 2)
  assert.equal(tree.root.findByType('RefreshControl').props.refreshing, false)
  await act(async () => tree.unmount())
})

test('NetEase errors are retryable and an older response cannot overwrite a newer refresh', async () => {
  let fail = true
  let resolveOld
  let reads = 0
  const f = publicFixture(() => {
    reads++
    if (fail) return Promise.reject(new Error('network'))
    if (reads === 2) return new Promise(resolve => { resolveOld = resolve })
    return Promise.resolve(publicList.slice(0, 2))
  })
  const Page = f.load(publicBase + 'PublicRecommendations.tsx').default
  let tree
  await act(async () => { tree = Renderer.create(React.createElement(Page, { onOpenDetail() {} })) })
  assert.equal(tree.root.findByType('RefreshControl').props.refreshing, false)
  assert.equal(tree.root.findAllByType('Button').length, 1)
  fail = false
  await act(async () => tree.root.findByType('Button').props.onPress())
  await act(async () => tree.root.findByType('RefreshControl').props.onRefresh())
  assert.equal(tree.root.findAllByType('Button').length, 2)
  await act(async () => resolveOld(publicList))
  assert.equal(tree.root.findAllByType('Button').length, 2)
  await act(async () => tree.unmount())
})

test('recommendation platform defaults to QQ, switches to NetEase and home resets to QQ', async () => {
  let reset
  const f = fixture({ './QQRecommendation': 'QQPage', '../index': 'WYPage',
    '@/core/homeNavigation': { subscribeRecommendationReset: fn => { reset = fn; return () => {} } },
  })
  const Page = f.load(base + 'index.tsx').default
  let tree
  await act(async () => { tree = Renderer.create(React.createElement(Page)) })
  assert.equal(tree.root.findAllByType('QQPage').length, 1)
  assert.equal(tree.root.findAllByType('WYPage').length, 0)
  await act(async () => tree.root.findAllByType('Button')[1].props.onPress())
  assert.equal(tree.root.findAllByType('WYPage').length, 1)
  await act(async () => reset())
  assert.equal(tree.root.findAllByType('QQPage').length, 1)
  assert.equal(tree.root.findAllByType('Button')[0].props.accessibilityState.selected, true)
  await act(async () => tree.unmount())
})


test('NetEase defaults to public home and mounts login recommendations only when selected', async () => {
  const pages = []
  const Pager = React.forwardRef((props, ref) => {
    React.useImperativeHandle(ref, () => ({ setPage: page => pages.push(page) }))
    return React.createElement('Pager', props)
  })
  const f = fixture({
    './RecSongs': 'WYRecSongs', './RecPlaylists': 'WYRecPlaylists',
    './PublicRecommendations': 'PublicHome',
    './StylizedModal': { default: 'StylizedModal', loadStylizedSelection: async () => null, __esModule: true },
    '../../../SonglistDetail': 'SonglistDetail',
    'react-native-pager-view': Pager,
    '@/store/common/state': { componentIds: [] },
    '@/config/constant': { NAV_MENUS: [] },
    '@/store/setting/hook': { useSettingValue: key => key === 'common.homePageScroll' ? false : {} },
    '@/store/common/hook': { useNavActiveId: () => 'nav_daily_rec' },
    '@/core/common': { setNavActiveId() {} },
  })
  const Page = f.load(publicBase + 'index.tsx').default
  let tree
  await act(async () => { tree = Renderer.create(React.createElement(Page)) })
  assert.equal(tree.root.findAllByType('PublicHome').length, 1)
  assert.equal(tree.root.findAllByType('WYRecSongs').length, 0)
  assert.equal(tree.root.findAllByType('WYRecPlaylists').length, 0)
  const tab = name => tree.root.findAllByType('Button').find(b => b.props.accessibilityLabel === name)
  await act(async () => tab('每日推荐').props.onPress())
  assert.equal(pages.at(-1), 1)
  assert.equal(tree.root.findAllByType('WYRecSongs').length, 1)
  await act(async () => tab('推荐歌单').props.onPress())
  assert.equal(pages.at(-1), 2)
  assert.equal(tree.root.findAllByType('WYRecPlaylists').length, 1)
  await act(async () => tab('主页推荐').props.onPress())
  await act(async () => tree.root.findByType('PublicHome').props.onOpenDetail({ id: '10', source: 'wy' }))
  assert.equal(tree.root.findByType('SonglistDetail').props.info.source, 'wy')
  await act(async () => tree.root.findByType('SonglistDetail').props.onBack())
  assert.equal(tree.root.findAllByType('SonglistDetail').length, 0)
  await act(async () => tree.unmount())
})
