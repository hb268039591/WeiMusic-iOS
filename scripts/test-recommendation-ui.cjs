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
        const candidate = [resolved + '.tsx', resolved + '.ts', resolved + '/index.tsx'].find(fs.existsSync)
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
  id: String(i + 1), name: ['猜你喜欢-沉浸刷歌', '每日30首', '百万收藏', '新歌推荐'][i] || '歌单' + i,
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

test('four feature covers form two square rows and preserve original item identity on press', async () => {
  const { load } = fixture()
  const Header = load(base + 'HomePlaylistHeader.tsx').default
  const pressed = []
  let tree
  await act(async () => { tree = Renderer.create(React.createElement(Header, { playlists, onPress: item => pressed.push(item) })) })
  const buttons = tree.root.findAllByType('Button')
  assert.equal(buttons.length, 4)
  assert.equal(tree.root.findAllByType('Cover').length, 4)
  for (let i = 0; i < 4; i++) {
    assert.equal(flatten(buttons[i].props.style).aspectRatio, 1)
    assert.equal(flatten(buttons[i].props.style).flex, 1)
    assert.equal(flatten(buttons[i].props.style).overflow, 'hidden')
    assert.equal(tree.root.findAllByType('Cover')[i].props.url, playlists[i].cover)
    await act(async () => buttons[i].props.onPress())
    assert.equal(pressed[i], playlists[i])
  }
  const rows = tree.root.findAllByType('View').filter(v => v.props.style?.flexDirection === 'row')
  assert.equal(rows.length, 2)
  assert.equal(rows[0].findAllByType('Button').length, 2)
  assert.equal(rows[1].findAllByType('Button').length, 2)
  await act(async () => tree.unmount())
})

test('empty and odd-sized recommendations keep valid cards without stretching the final item', async () => {
  const { load } = fixture()
  const Header = load(base + 'HomePlaylistHeader.tsx').default
  let tree
  for (const length of [0, 1, 3, 4]) {
    await act(async () => { tree = Renderer.create(React.createElement(Header, { playlists: playlists.slice(0, length), onPress() {} })) })
    assert.equal(tree.root.findAllByType('Button').length, length)
    if (length === 1 || length === 3) {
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
  assert.equal(tree.root.findAllByType('Button').length, playlists.length)
  await act(async () => tree.root.findAllByType('Button')[1].props.onPress())
  assert.equal(details[0].id, playlists[1].id)
  assert.equal(details[0].source, 'tx')
  assert.equal(details[0].img, playlists[1].cover)
  assert.equal(details[0].playCount, playlists[1].playCount)
  f.setResponse(playlists.slice(0, 3).map(p => ({ ...p, name: p.name + '-updated' })))
  await act(async () => tree.root.findByType('RefreshControl').props.onRefresh())
  assert.equal(f.getReads(), 2)
  assert.equal(tree.root.findByType('FlatList').props.data.length, 0)
  assert.equal(tree.root.findAllByType('Button').length, 3)
  await act(async () => tree.root.findAllByType('Button')[0].props.onPress())
  assert.equal(details[1].name, playlists[0].name + '-updated')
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
  const Page = f.load(base + 'index.tsx').default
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
