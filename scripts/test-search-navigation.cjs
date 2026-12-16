const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const assert = require('node:assert/strict')
const { test } = require('node:test')
const rendererId = process.env.WEI_TEST_RENDERER_PATH || 'react-test-renderer'
const rendererRequire = require('node:module').createRequire(require.resolve(rendererId))
const React = rendererRequire('react')
const Renderer = require(rendererId)
const { act } = Renderer
const root = path.resolve(__dirname, '..')
const ts = require(path.join(root, 'node_modules/typescript'))

function loadModules(mocks = {}, runtime = {}, frames = [], globals = {}) {
  const cache = new Map()
  const load = file => {
    let absolute = path.resolve(root, file)
    if (!path.extname(absolute)) {
      absolute = [absolute + '.ts', absolute + '.tsx', absolute + '/index.tsx'].find(file => fs.existsSync(file))
    }
    if (cache.has(absolute)) return cache.get(absolute)
    const exports = {}
    cache.set(absolute, exports)
    const code = ts.transpileModule(fs.readFileSync(absolute, 'utf8'), { fileName: absolute, compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText
    const req = id => {
      if (Object.hasOwn(mocks, id)) return mocks[id]
      if (id === 'react') return React
      if (id === 'react/jsx-runtime') return rendererRequire('react/jsx-runtime')
      if (id.startsWith('.')) return load(path.resolve(path.dirname(absolute), id))
      if (id.startsWith('@/')) return load('src/' + id.slice(2))
      throw new Error('Unmocked ' + id)
    }
    vm.runInNewContext(code, { exports, module: { exports }, require: req, global: runtime, console, URL, setTimeout, clearTimeout, requestAnimationFrame: callback => frames.push(callback), ...globals }, { filename: absolute })
    return exports
  }
  return load
}

test('settings groups start collapsed, toggle independently and reset on re-entry', async () => {
  const load = loadModules({
    'react-native': { View: 'View', TouchableOpacity: 'Button', Animated: { Value: class { interpolate() { return '0deg' } }, View: 'AnimatedView', spring: () => ({ start() {} }) } },
    '@/utils/tools': { createStyle: value => value },
    '@/utils/pixelRatio': { scaleSizeH: value => value },
    '@/store/theme/hook': { useTheme: () => ({ 'c-main-background': '#ffffff' }) },
    '@/store/setting/hook': { useSettingValue: key => key === 'common.sectionExpandedStatus' ? { setting_basic: true } : 100 },
    '@/components/common/Text': props => React.createElement('Text', props),
    '@/components/common/SvgIcon': { SvgIcon: 'Icon' },
  })
  for (const file of ['Section', 'SubTitle']) {
    const Component = load(`src/screens/Home/Views/Setting/components/${file}.tsx`).default
    const create = () => React.createElement(Component, { title: 'settings', sectionId: 'setting_basic', collapsible: true }, React.createElement('Content'))
    let tree
    await act(async () => { tree = Renderer.create(create()) })
    assert.equal(tree.root.findByType('Button').props.accessibilityState.expanded, false)
    assert.equal(tree.root.findAllByType('Content').length, 0)
    await act(async () => tree.root.findByType('Button').props.onPress())
    assert.equal(tree.root.findAllByType('Content').length, 1)
    await act(async () => tree.unmount())
    await act(async () => { tree = Renderer.create(create()) })
    assert.equal(tree.root.findAllByType('Content').length, 0)
    await act(async () => tree.unmount())
  }
  const SubTitle = load('src/screens/Home/Views/Setting/components/SubTitle.tsx').default
  let tree
  await act(async () => { tree = Renderer.create(React.createElement(SubTitle, { title: 'plain' }, React.createElement('Content'))) })
  assert.equal(tree.root.findAllByType('Content').length, 1)
  await act(async () => tree.unmount())
})

test('source, source test and platform controls share one settings group', async () => {
  const load = loadModules({
    '../components/Section': props => React.createElement('Section', props),
    '../components/SubTitle': props => React.createElement('SubTitle', props),
    '../components/SettingGroup': props => React.createElement(React.Fragment, null, props.children),
    '../../components/SettingGroup': props => React.createElement(React.Fragment, null, props.children),
    '@/components/common/Text': 'Text', '@/store/theme/hook': { useTheme: () => ({}) },
    '@/lang/i18n': { useI18n: () => key => key },
    './Basic/Source': 'Source', './Basic/SourceTest': 'SourceTest', './Basic/SourceName': 'SourceName',
    './Basic/WyCookie': 'WyCookie', './Basic/TxCookie': 'TxCookie', './Basic/KgCookie': 'KgCookie',
    './Basic/SerpApiKey': 'SerpApiKey', './Basic/WebLoginBtn': 'WebLoginBtn',
  })
  let tree
  await act(async () => { tree = Renderer.create(React.createElement(load('src/screens/Home/Views/Setting/settings/PlatformScreen.tsx').default)) })
  for (const type of ['Source', 'SourceTest', 'SourceName', 'WyCookie', 'TxCookie', 'KgCookie', 'SerpApiKey']) {
    assert.equal(tree.root.findAllByType(type).length, 1)
  }
  assert.equal(tree.root.findAllByType('WebLoginBtn').length, 3)
  await act(async () => tree.unmount())
})

test('the icon component calls the same hooks when switching from a heart to a font icon', async () => {
  const useTheme = () => ({ 'c-font': '#111', 'c-primary-dark-300-alpha-800': '#000' })
  const load = loadModules({
    'react-native': { StyleSheet: { compose: (...values) => values } },
    'react-native-vector-icons': { createIconSetFromIcoMoon: () => props => React.createElement('FontIcon', props) },
    '@/resources/fonts/selection.json': {},
    '@/utils/pixelRatio': { scaleSizeW: value => value },
    '@/store/theme/hook': { useTextShadow: () => React.useState(false)[0], useTheme },
    './SvgIcon': { SvgIcon: props => React.createElement('SvgIcon', props) },
  })
  const Icon = load('src/components/common/Icon.tsx').Icon
  let tree
  await act(async () => { tree = Renderer.create(React.createElement(Icon, { name: 'love', size: 23 })) })
  await act(async () => tree.update(React.createElement(Icon, { name: 'home', size: 23 })))
  assert.equal(tree.root.findAllByType('FontIcon').length, 1)
  await act(async () => tree.unmount())
})

test('NetEase cookie saving is scoped, verified and preserves the supplied request cookie', async () => {
  const settingUpdates = []
  const cookieUpdates = []
  const load = loadModules({
    '@react-native-cookies/cookies': { __esModule: true, default: {
      get: async (...args) => { cookieUpdates.push(['get', ...args]); return {} },
      clearByName: async (...args) => { cookieUpdates.push(['clearByName', ...args]) },
      set: async (...args) => { cookieUpdates.push(['set', ...args]) },
    } },
    '@/core/common': { updateSetting: value => settingUpdates.push(value) },
  })
  const { saveWyCookie } = load('src/core/wyCookie.ts')
  await saveWyCookie('MUSIC_U=new; token=a=b')
  assert.equal(settingUpdates.length, 1)
  assert.equal(settingUpdates[0]['common.wy_cookie'], 'MUSIC_U=new; token=a=b')
  assert.ok(cookieUpdates.some(([action, _url, cookie]) => action === 'set' && cookie?.name === 'token' && cookie.value === 'a=b'))
  settingUpdates.length = 0
  cookieUpdates.length = 0
  await saveWyCookie('MUSIC_U=stale', () => false)
  assert.deepEqual(cookieUpdates, [])
  assert.deepEqual(settingUpdates, [])
})

function emitter() {
  const handlers = new Map()
  return { on(name, fn) { if (!handlers.has(name)) handlers.set(name, new Set()); handlers.get(name).add(fn) }, off(name, fn) { handlers.get(name)?.delete(fn) }, emit(name, ...args) { for (const fn of handlers.get(name) || []) fn(...args) } }
}

test('source setting cards preserve mounted controls when folded and reset on re-entry', async () => {
  let mounts = 0
  const Content = () => { React.useEffect(() => { mounts++ }, []); return React.createElement('Control') }
  const load = loadModules({
    'react-native': { View: 'View', TouchableOpacity: 'Button', StyleSheet: { create: value => value, hairlineWidth: 1 } },
    '@/components/common/Text': 'Text', '@/components/common/SvgIcon': { SvgIcon: 'Icon' },
    '@/store/theme/hook': { useTheme: () => ({}) },
  })
  const Group = load('src/screens/Home/Views/Setting/components/SettingGroup.tsx').default
  let tree
  await act(async () => { tree = Renderer.create(React.createElement(Group, { title: 'source', description: 'test' }, React.createElement(Content))) })
  assert.equal(tree.root.findByType('Button').props.accessibilityState.expanded, false)
  assert.equal(mounts, 0)
  await act(async () => tree.root.findByType('Button').props.onPress())
  await act(async () => tree.root.findByType('Button').props.onPress())
  assert.equal(tree.root.findByType('Button').props.accessibilityState.expanded, false)
  assert.equal(tree.root.findAllByType('Control').length, 1)
  await act(async () => tree.root.findByType('Button').props.onPress())
  assert.equal(mounts, 1)
  await act(async () => tree.unmount())
})

function loginFixture() {
  const timers = new Map()
  const calls = { verified: [], saved: [], toasts: [] }
  const fixture = { cookies: {}, verify: async () => '123', timers, calls }
  const Modal = React.forwardRef((props, ref) => {
    React.useImperativeHandle(ref, () => ({ setVisible() {} }))
    return React.createElement('LoginModal', props)
  })
  const load = loadModules({
    'react-native': { View: 'View', TouchableOpacity: 'Button', StyleSheet: { hairlineWidth: 1, create: value => value } },
    '@/components/common/Modal': Modal, 'react-native-webview': 'WebView',
    '@/store/theme/hook': { useTheme: () => ({}) }, '@/store/common/hook': { useStatusbarHeight: () => 0 },
    '@/components/common/Icon': { Icon: 'Icon' }, '@/components/common/Text': 'Text',
    '@/utils/tools': { toast: text => calls.toasts.push(text) },
    '@/utils/musicSdk/wy/user': { getUid: async (...args) => { calls.verified.push(args); return fixture.verify() } },
    '@react-native-cookies/cookies': { get: async () => fixture.cookies },
    '@/core/wyCookie': {
      getWyCookieFromWebKit: async () => ({
        cookies: fixture.cookies,
        value: Object.values(fixture.cookies).map(cookie => cookie.name + '=' + cookie.value).join('; '),
      }),
      saveWyCookie: async (cookie, isCurrent) => { if (isCurrent()) calls.saved.push(cookie) },
    },
  }, {}, [], {
    setInterval: fn => { const key = {}; timers.set(key, fn); return key },
    clearInterval: key => timers.delete(key),
  })
  fixture.Component = load('src/components/WebLoginModal.tsx').default
  fixture.capture = async tree => { await act(async () => tree.root.findByType('WebView').props.onLoadEnd()) }
  return fixture
}

test('NetEase cookie changes refresh identity immediately and discard stale collection responses', async () => {
  const handlers = new Map()
  const values = {}
  const toasts = []
  let resolveOld
  const actions = Object.fromEntries(['setWyUid', 'setWyFollowedArtists', 'setWyLikedSongs', 'setWySubscribedAlbums'].map(key => [key, value => { values[key] = value }]))
  const load = loadModules({
    '@/store/player/state': { musicInfo: { pic: '' } }, '@/components/common/ImageBackground': { prefetch: async () => {} },
    '@/core/common': { setBgPic() {}, updateSetting() {} },
    '@/utils/musicSdk/wy/user': {
      getUid: async cookie => cookie,
      getLikedSongList: uid => uid === 'old' ? new Promise(resolve => { resolveOld = resolve }) : Promise.resolve([2]),
      getAllSublist: async () => { throw new Error('collection unavailable') }, getAllSubAlbumList: async () => ['album'],
    },
    '@/utils/musicSdk/tx/user': {}, '@/store/user/action': actions,
    '@/utils/musicSdk/kg/utils/api': {}, '@/utils/tools': { toast: text => toasts.push(text) },
  }, { state_event: { on: (name, fn) => { if (!handlers.has(name)) handlers.set(name, []); handlers.get(name).push(fn) } } })
  await load('src/core/init/common.ts').default({ 'theme.dynamicBg': false })
  const update = cookie => Promise.all(handlers.get('configUpdated').map(fn => fn(['common.wy_cookie'], { 'common.wy_cookie': cookie })))
  const old = update('old')
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(values.setWyUid, 'old')
  await update('new')
  assert.equal(values.setWyUid, 'new')
  assert.deepEqual(values.setWyLikedSongs, [2])
  assert.equal(toasts.length, 1)
  resolveOld([1])
  await old
  assert.deepEqual(values.setWyLikedSongs, [2])
  await update('')
  assert.equal(values.setWyUid, '')
  assert.equal(values.setWyLikedSongs.length, 0)
})

test('NetEase login verification bypasses cached identity and suppresses expired-session toasts', async () => {
  const requests = []
  const toasts = []
  let account = { id: 123, vipType: 1 }
  const load = loadModules({
    '../../request': { httpFetch: (url, options) => { requests.push(options); return { promise: Promise.resolve({ statusCode: 200, body: { code: 200, account } }) } } },
    './utils/crypto': { weapi: value => value }, '@/utils/data': { getWyUidCache: async () => ({ uid: 'cached', vipType: 0 }), saveWyUidCache: async () => {} },
    '@/utils/tools': { toast: text => toasts.push(text), toMD5: value => value },
    '@/store/setting/state': { setting: {} }, '@/store/user/action': { setWyVipType() {} },
  }, {}, [], { setTimeout: callback => callback() })
  const api = load('src/utils/musicSdk/wy/user.js').default
  assert.equal(await api.getUid('MUSIC_U=new', 0, { silent: true, forceRefresh: true }), 123)
  assert.equal(requests[0].headers.cookie, 'MUSIC_U=new')
  assert.equal(requests[0].sensitive, true)
  account = null
  await assert.rejects(() => api.getUid('MUSIC_U=bad', 0, { silent: true, forceRefresh: true }))
  assert.equal(toasts.length, 0)
})

test('NetEase login waits for auth cookie, saves once and removes the polling WebView', async () => {
  const f = loginFixture()
  const ref = React.createRef()
  let tree
  await act(async () => { tree = Renderer.create(React.createElement(f.Component, { ref })); })
  await act(async () => ref.current.show())
  f.cookies = { S_INFO: { name: 'S_INFO', value: 'incomplete' } }
  await f.capture(tree)
  assert.equal(f.calls.verified.length, 0)
  f.cookies = { MUSIC_U: { name: 'MUSIC_U', value: 'new' } }
  await f.capture(tree)
  assert.equal(f.calls.verified.length, 1)
  assert.equal(f.calls.verified[0][0], 'MUSIC_U=new')
  assert.equal(f.calls.verified[0][2].forceRefresh, true)
  assert.equal(f.calls.saved.length, 1)
  assert.equal(f.calls.toasts.length, 1)
  assert.equal(tree.root.findAllByType('WebView').length, 0)
  assert.equal(f.timers.size, 0)
  await act(async () => tree.unmount())
})

test('NetEase login exposes manual cookie capture after automatic capture misses the auth cookie', async () => {
  const f = loginFixture()
  const ref = React.createRef()
  let tree
  await act(async () => { tree = Renderer.create(React.createElement(f.Component, { ref })) })
  await act(async () => ref.current.show())
  f.cookies = { S_INFO: { name: 'S_INFO', value: 'incomplete' } }
  await f.capture(tree)
  assert.equal(f.calls.verified.length, 0)

  f.cookies = { MUSIC_U: { name: 'MUSIC_U', value: 'manual-cookie' } }
  const manualButton = tree.root.findByProps({ accessibilityLabel: '手动获取网易云 Cookie', accessibilityRole: 'button' })
  await act(async () => manualButton.props.onPress())

  assert.equal(f.calls.verified.length, 1)
  assert.equal(f.calls.verified[0][0], 'MUSIC_U=manual-cookie')
  assert.equal(f.calls.verified[0][2].forceRefresh, true)
  assert.deepEqual(f.calls.saved, ['MUSIC_U=manual-cookie'])
  assert.equal(f.calls.toasts[0], '登录成功，已自动获取Cookie！')
  assert.equal(tree.root.findAllByType('WebView').length, 0)
  assert.equal(f.timers.size, 0)
  await act(async () => tree.unmount())
})

test('NetEase login retries quietly and ignores stale validation after closing and reopening', async () => {
  const f = loginFixture()
  const ref = React.createRef()
  let tree
  await act(async () => { tree = Renderer.create(React.createElement(f.Component, { ref })) })
  await act(async () => ref.current.show())
  f.cookies = { MUSIC_U: { name: 'MUSIC_U', value: 'candidate' } }
  f.verify = async () => { throw new Error('temporary network error') }
  await f.capture(tree)
  assert.equal(f.calls.saved.length, 0)
  assert.equal(f.calls.toasts.length, 0)
  let resolveOld
  f.verify = () => new Promise(resolve => { resolveOld = resolve })
  await f.capture(tree)
  await f.capture(tree)
  assert.equal(f.calls.verified.length, 2, 'duplicate capture is ignored while validating')
  await act(async () => tree.root.findByType('LoginModal').props.onHide())
  assert.equal(f.timers.size, 0)
  await act(async () => ref.current.show())
  f.verify = async () => 'new-user'
  await f.capture(tree)
  assert.equal(f.calls.saved.length, 1)
  await act(async () => resolveOld('old-user'))
  assert.equal(f.calls.saved.length, 1, 'stale validation cannot save into a new session')
  assert.equal(f.calls.toasts.length, 1)
  await act(async () => tree.unmount())
  assert.equal(f.timers.size, 0)
})

test('about page shows release history, author and repository, and expands older releases', async () => {
  const urls = []
  const load = loadModules({
    'react-native': { Image: 'Image', Modal: 'Modal', SafeAreaView: 'SafeAreaView', ScrollView: 'ScrollView', View: 'View', TouchableOpacity: 'TouchableOpacity' },
    '@/utils/tools': { createStyle: styles => styles, openUrl: url => { urls.push(url) } },
    '@/components/common/Text': props => React.createElement('Text', props),
    '@/components/common/Icon': { Icon: props => React.createElement('Icon', props) },
    '@/store/theme/hook': { useTheme: () => ({ 'c-font-label': '#666666', 'c-app-background': '#ffffff', 'c-content-background': '#f5f7fb' }) },
    '@/config/weiMusic': { APP_NAME: '薇Music', APP_VERSION: '1.0.17', APP_AUTHOR: 'hb268039591', APP_GITHUB: 'https://github.com/hb268039591/WeiMusic-iOS/' },
    '@/resources/wei-music-icon.png': 1,
  })
  let tree
  await act(async () => { tree = Renderer.create(React.createElement(load('src/screens/Home/Views/Setting/settings/About.tsx').AboutContent)) })
  const text = () => JSON.stringify(tree.toJSON())
  assert.ok(text().includes('hb268039591'))
  assert.ok(text().includes('1.0.16'))
  assert.ok(text().includes('WeiMusic-iOS'))
  assert.ok(!tree.root.findAllByType('Text').some(node => node.props.children === '服务地址'))
  assert.ok(!text().includes('music.api.hoilai.cn'))
  assert.ok(!text().includes('当前使用的私有项目 WeiMusic-iOS'))
  const latest = tree.root.findByProps({ accessibilityLabel: 'v1.0.17 更新日志', accessibilityRole: 'button' })
  assert.equal(latest.props.accessibilityState.expanded, true)
  const older = () => tree.root.findByProps({ accessibilityLabel: 'v1.0.12 更新日志', accessibilityRole: 'button' })
  assert.equal(older().props.accessibilityState.expanded, false)
  await act(async () => older().props.onPress())
  assert.equal(older().props.accessibilityState.expanded, true)
  assert.ok(text().includes('声词不同步'))
  await act(async () => tree.root.findByProps({ accessibilityLabel: '打开薇Music GitHub 仓库', accessibilityRole: 'link' }).props.onPress())
  assert.deepEqual(urls, ['https://github.com/hb268039591/WeiMusic-iOS/'])
  await act(async () => tree.unmount())
})

function searchFixture() {
  const frames = []
  const calls = []
  const app = emitter()
  const stateEvents = emitter()
  const searchState = { searchText: '' }
  const common = { navActiveId: 'nav_search', componentIds: [] }
  const settings = { temp_source: 'tx', source: 'tx', type: 'music' }
  const Header = React.forwardRef((props, ref) => {
    React.useImperativeHandle(ref, () => ({ setSourceList: (sources, source) => calls.push(['sources', source, ...sources]), setText() {}, blur() {}, focus() {} }))
    return React.createElement('SearchHeader', props)
  })
  const List = React.forwardRef((props, ref) => {
    React.useImperativeHandle(ref, () => ({ loadList: (...args) => calls.push(['load', ...args]) }))
    return React.createElement('SearchResults', props)
  })
  const Tips = React.forwardRef((props, ref) => {
    React.useImperativeHandle(ref, () => ({ hide() {}, search() {}, show() {} }))
    return null
  })
  const load = loadModules({
    'react-native': { View: 'View', BackHandler: { addEventListener: () => ({ remove() {} }) }, InteractionManager: { runAfterInteractions: fn => fn() } },
    './HeaderBar': Header, './List': List, './TipList': Tips,
    '@/store/search/state': searchState, '@/store/common/state': common,
    '@/store/search/music/state': { sources: ['kw', 'tx', 'wy', 'all'] }, '@/store/search/songlist/state': { sources: ['kw', 'tx', 'wy'] },
    '@/utils/data': { getSearchSetting: async () => ({ ...settings }), saveSearchSetting: async update => Object.assign(settings, update) },
    '@/core/pendingAction': { consumePendingAction: () => false },
    '@/utils/tools': { createStyle: styles => styles, toast() {} },
    '@/core/search/search': { setSearchText: text => { searchState.searchText = text }, addHistoryWord: async () => {} },
    '../../../SonglistDetail': props => React.createElement('Detail', props),
    '@/config/constant.ts': { COMPONENT_IDS: { home: 'home' } },
    '@/store/setting/hook': { useSettingValue: () => ({ kw: false, tx: true, wy: true, all: false }) },
  }, { app_event: app, state_event: stateEvents }, frames)
  return { Component: load('src/screens/Home/Views/Search/index.tsx').default, calls, app, stateEvents, frames, common }
}

async function flush(fixture) {
  await act(async () => { await Promise.resolve(); while (fixture.frames.length) fixture.frames.shift()(); await Promise.resolve() })
}

test('search page handles first and consecutive global submissions and source changes', async () => {
  const fixture = searchFixture()
  let tree
  await act(async () => { tree = Renderer.create(React.createElement(fixture.Component)) })
  await flush(fixture)
  await act(async () => { fixture.app.emit('triggerSearch', '周杰伦') })
  await flush(fixture)
  assert.ok(fixture.calls.some(call => call.join('|') === 'load|周杰伦|tx|music'))
  await act(async () => { fixture.app.emit('triggerSearch', '林俊杰') })
  await flush(fixture)
  assert.ok(fixture.calls.some(call => call.join('|') === 'load|林俊杰|tx|music'))
  await act(async () => tree.root.findByType('SearchHeader').props.onSourceChange('wy'))
  assert.ok(fixture.calls.some(call => call.join('|') === 'load|林俊杰|wy|music'))
  await act(async () => { fixture.app.emit('searchTypeChanged', 'songlist') })
  assert.ok(fixture.calls.some(call => call.join('|') === 'load|林俊杰|wy|songlist'))
  await act(async () => tree.unmount())
})

test('search submitted from another view is loaded on navigation and after playlist detail closes', async () => {
  const fixture = searchFixture()
  let tree
  await act(async () => { tree = Renderer.create(React.createElement(fixture.Component)) })
  await flush(fixture)
  await act(async () => tree.root.findByType('SearchResults').props.onOpenDetail({ id: 'playlist' }))
  assert.equal(tree.root.findAllByType('Detail').length, 1)
  await act(async () => fixture.app.emit('triggerSearch', '新关键词'))
  await flush(fixture)
  assert.equal(tree.root.findAllByType('Detail').length, 0)
  assert.ok(fixture.calls.some(call => call[0] === 'load' && call[1] === '新关键词'))
  await act(async () => tree.unmount())
})

test('migration updates old navigation once and preserves later user choices', async () => {
  const store = new Map()
  const load = loadModules({
    '@/plugins/storage': { getData: async key => store.get(key), saveData: async (key, value) => store.set(key, structuredClone(value)), removeData: async key => store.delete(key) },
    './migrateSetting': () => ({}), '@/config/migrateSetting': () => ({}),
    '@/store/setting/state': {}, './migrate': {}, '@/utils/tools': {},
  })
  const constants = load('src/config/constant.ts')
  const settingKey = constants.storageDataPrefix.setting
  store.set(settingKey, { version: '2.0', 'common.tx_cookie': 'keep-login', 'common.navOrder': ['nav_love', 'nav_search'], 'search.enabledSources': { kw: true } })
  const api = load('src/config/setting.ts')
  const first = (await api.initSetting()).setting
  assert.deepEqual(Array.from(first['common.navOrder'].slice(0, 3)), ['nav_tx_daily_rec', 'nav_top', 'nav_love'])
  assert.equal(first['common.tx_cookie'], 'keep-login')
  assert.deepEqual(Object.keys(first['search.enabledSources']).filter(id => first['search.enabledSources'][id]), ['tx', 'wy'])
  assert.equal(first['common.navStatus'].nav_tx_playlist, false)
  const customized = structuredClone(store.get(settingKey))
  customized['common.navStatus'].nav_webdav = true
  customized['search.enabledSources'].kg = true
  store.set(settingKey, customized)
  const second = (await api.initSetting()).setting
  assert.equal(second['common.navStatus'].nav_webdav, true)
  assert.equal(second['search.enabledSources'].kg, true)
})

test('unified library displays local lists by default and switches across all four existing pages', async () => {
  const mocks = {
    'react-native': { View: 'View', ScrollView: 'ScrollView', TouchableOpacity: 'Button', StyleSheet: { create: styles => styles } },
    './LocalLists': () => React.createElement('LocalLists'), '../TxPlaylist': () => React.createElement('QQLists'),
    '../KgPlaylist': () => React.createElement('KugouLists'), '../MyPlaylist': () => React.createElement('NeteaseLists'),
    '@/components/common/Text': 'Text', '@/store/theme/hook': { useTheme: () => ({}) },
  }
  const load = loadModules(mocks)
  const Component = load('src/screens/Home/Views/Mylist/index.tsx').default
  let tree
  await act(async () => { tree = Renderer.create(React.createElement(Component)) })
  assert.equal(tree.root.findAllByType('LocalLists').length, 1)
  for (const [index, name] of [[0, 'LocalLists'], [2, 'KugouLists'], [3, 'NeteaseLists'], [1, 'QQLists']]) {
    await act(async () => tree.root.findAllByType('Button')[index].props.onPress())
    assert.equal(tree.root.findAllByType(name).length, 1)
  }
  await act(async () => tree.unmount())
})

test('disabled saved search platform falls back to QQ or the remaining enabled platform', () => {
  const { selectEnabledSearchSource } = loadModules()('src/config/weiNavigation.ts')
  assert.equal(selectEnabledSearchSource('kw', ['tx', 'wy']), 'tx')
  assert.equal(selectEnabledSearchSource('wy', ['tx', 'wy']), 'wy')
  assert.equal(selectEnabledSearchSource('tx', ['wy']), 'wy')
})

test('search category strip has a fixed height and changes search type', async () => {
  const selectedTypes = []
  const load = loadModules({
    'react-native': { ScrollView: 'ScrollView', TouchableOpacity: 'Button' },
    '@/utils/tools': { createStyle: styles => styles }, '@/lang': { useI18n: () => key => key },
    '@/components/common/Text': 'Text', '@/store/theme/hook': { useTheme: () => ({}) },
    '@/utils/data': { getSearchSetting: async () => ({ type: 'music' }) }, '@/theme': { BorderWidths: { normal3: 2 } },
  }, { app_event: { on() {}, off() {}, searchTypeChanged: type => selectedTypes.push(type) } })
  let tree
  await act(async () => { tree = Renderer.create(React.createElement(load('src/screens/Home/Views/Search/SearchTypeSelector.tsx').default)) })
  assert.equal(tree.root.findByType('ScrollView').props.style.height, 44)
  await act(async () => tree.root.findAllByType('Button')[1].props.onPress())
  assert.deepEqual(selectedTypes, ['songlist'])
  await act(async () => tree.unmount())
})

test('top search input trims keywords and supports both keyboard and search button', async () => {
  const submissions = []
  const Input = React.forwardRef((props, ref) => {
    React.useImperativeHandle(ref, () => ({ blur() {} }))
    return React.createElement('Input', props)
  })
  const load = loadModules({
    'react-native': { View: 'View', TouchableOpacity: 'Button' },
    '@/components/common/Input': Input, '@/components/common/Icon': { Icon: () => null },
    '@/utils/tools': { createStyle: styles => styles }, '@/store/theme/hook': { useTheme: () => ({}) },
  }, { app_event: { triggerSearch: text => submissions.push(text) } })
  let tree
  await act(async () => { tree = Renderer.create(React.createElement(load('src/components/GlobalSearch.tsx').default)) })
  assert.equal(tree.root.findByType('View').props.style.height, 44)
  assert.equal(tree.root.findByType('View').props.style.flex, undefined)
  await act(async () => tree.root.findByType('Input').props.onChangeText(' 周杰伦 '))
  await act(async () => tree.root.findByType('Input').props.onSubmitEditing())
  await act(async () => tree.root.findByType('Input').props.onChangeText(' 林俊杰 '))
  await act(async () => tree.root.findByType('Button').props.onPress())
  assert.deepEqual(submissions, ['周杰伦', '林俊杰'])
  await act(async () => tree.unmount())
})

test('welcome message uses WeChat copy action and removes the old QQ invitation', async () => {
  const copied = []
  const opened = []
  const toasts = []
  let announcementInfo
  const load = loadModules({
    '@/utils/request': { httpGet: () => { throw new Error('Welcome should be local') } },
    'react-native': { View: 'View', ScrollView: 'ScrollView', Image: 'Image', TouchableOpacity: 'Button' },
    '@react-native-clipboard/clipboard': { setString: text => copied.push(text) }, 'react-native-video': () => null,
    '@/utils/tools': { createStyle: styles => styles, openUrl: url => opened.push(url), toast: text => toasts.push(text) },
    '@/store/theme/hook': { useTheme: () => ({}) }, '@/components/common/Text': 'Text',
    '@/store/announcement/hook': { useAnnouncementInfo: () => ({ announcementInfo }) },
    './ModalContent': props => React.createElement('Modal', props),
    '@/core/announcement': { hideModal() {}, dismissAnnouncement: async () => {} },
    '@/store/announcement/action': { setShowModal() {} },
  })
  announcementInfo = await load('src/utils/announcement.js').getAnnouncementInfo()
  assert.equal(announcementInfo.title, '欢迎使用 薇Music')
  assert.ok(announcementInfo.content.includes('添加微信号'))
  assert.ok(announcementInfo.content.includes('hbbmyw'))
  assert.ok(announcementInfo.content.includes('点击 **复制** 按钮可快速复制微信号'))
  assert.equal(/QQ|交流群|1013518794/.test(JSON.stringify(announcementInfo)), false)
  let tree
  await act(async () => { tree = Renderer.create(React.createElement(load('src/navigation/components/AnnouncementModal.tsx').default, { componentId: 'welcome' })) })
  const copyButton = tree.root.findAllByType('Button').find(button => button.findAllByType('Text').some(text => text.props.children === '复制'))
  assert.ok(copyButton)
  await act(async () => copyButton.props.onPress())
  assert.deepEqual(copied, ['hbbmyw'])
  assert.equal(opened.length, 0)
  assert.deepEqual(toasts, ['已复制微信号：hbbmyw'])
  await act(async () => tree.unmount())
})

test('welcome is shown once for a new or upgraded install, not every launch', async () => {
  let localId = 'qqgroup-1013518794'
  let modalCount = 0
  const state = { showModal: false, announcementInfo: null }
  const info = { announcementId: 'weimusic-welcome-wechat-v1' }
  const load = loadModules({
    '@/utils/announcement': { DEBUG_MODE: false, getAnnouncementInfo: async () => info },
    '@/store/announcement/state': state,
    '@/store/announcement/action': {
      setAnnouncementInfo: update => Object.assign(state, update),
      setShowModal: visible => { state.showModal = visible }, setLocalAnnouncementId() {},
    },
    '@/utils/data': { getLocalAnnouncementId: async () => localId, saveLocalAnnouncementId: id => { localId = id } },
    '@/navigation': { showAnnouncementModal: () => { modalCount++ } },
    'react-native-navigation': { Navigation: { dismissOverlay() {} } },
  })
  const api = load('src/core/announcement.ts')
  await api.checkAnnouncement()
  assert.equal(modalCount, 1)
  assert.equal(localId, info.announcementId)
  state.showModal = false
  await api.checkAnnouncement()
  assert.equal(modalCount, 1)
})

test('status area, header and search share the page image across background and theme changes', async () => {
  const settings = { 'theme.customBgPicPath': '', 'theme.dynamicBg': true, 'theme.picOpacity': 76, 'theme.blur': 18, 'common.navStatus': {}, 'common.navOrder': [], 'common.navFlatOrder': [] }
  let dynamicPic = 'https://image.example/album.jpg'
  const theme = { isDark: false, 'c-app-background': '#FFFFFF', 'c-main-background': '#F4F7FB', 'c-content-background': '#FFFFFF', 'c-primary-input-background': '#F4F7FB' }
  const Input = React.forwardRef((props, ref) => React.createElement('Input', props))
  const load = loadModules({
    'react-native': { View: 'View', Image: 'Image', ScrollView: 'ScrollView', TouchableOpacity: 'Button', Dimensions: { get: () => ({ width: 393, height: 852 }) }, StyleSheet: { create: styles => styles } },
    '@/store/theme/hook': { useTheme: () => theme },
    '@/utils/hooks': { useWindowSize: () => ({ width: 393, height: 852 }) }, '@/utils/pixelRatio': {},
    '@/components/common/ImageBackground': 'PageImage', './common/Image': { defaultHeaders: {} }, './SizeView': () => null,
    '@/store/common/hook': { useBgPic: () => dynamicPic, useNavActiveId: () => 'nav_top', useStatusbarHeight: () => 59 },
    '@/store/setting/hook': { useSettingValue: key => settings[key] },
    '@/lang': { useI18n: () => key => key }, '@/core/common': {},
    '@/config/constant': { NAV_MENUS: [], getEffectiveFlatOrder: () => [] }, '@/config/weiMusic': { APP_NAME: '薇Music' },
    '@/components/common/Icon': { Icon: () => null }, '@/components/common/Text': 'Text', '@/components/common/StatusBar': () => null,
    '@/resources/images/wei-music-icon.png': 1, '@/components/common/Input': Input,
    '@/utils/tools': { createStyle: styles => styles }, '@/screens/Home/Views/Search/SearchTypeSelector': () => null,
  })
  const Page = load('src/components/PageContent.tsx').default
  const Header = load('src/screens/Home/Vertical/Header.tsx').default
  const content = () => React.createElement(Page, {}, React.createElement(Header))
  let tree
  await act(async () => { tree = Renderer.create(content()) })
  const header = () => tree.root.findAllByType('View').find(view => view.props.style?.paddingTop === 59)
  assert.equal(header().props.style.backgroundColor, 'transparent')
  assert.equal(tree.root.findByType('Input').props.style.backgroundColor, 'transparent')
  assert.equal(tree.root.findByType('PageImage').props.source.uri, dynamicPic)
  const innerPage = tree.root.findAllByType('View').find(view => view.props.style?.paddingHorizontal === 6)
  assert.equal(innerPage.props.style.backgroundColor, 'transparent')
  const searchSurface = () => tree.root.findAllByType('View').find(view => Array.isArray(view.props.style) && view.props.style[0]?.borderRadius === 16)
  assert.equal(searchSurface().props.style[1].backgroundColor, 'rgba(255,255,255,0.35)')
  theme.isDark = true
  await act(async () => tree.update(content()))
  assert.equal(searchSurface().props.style[1].backgroundColor, 'rgba(0,0,0,0.18)')
  settings['theme.dynamicBg'] = false
  await act(async () => tree.update(content()))
  assert.equal(header().props.style.backgroundColor, '#FFFFFF')
  assert.equal(tree.root.findByType('Input').props.style.backgroundColor, '#F4F7FB')
  settings['theme.customBgPicPath'] = '/Documents/background.jpg'
  await act(async () => tree.update(content()))
  assert.equal(header().props.style.backgroundColor, 'transparent')
  assert.equal(tree.root.findByType('PageImage').props.source.uri, '/Documents/background.jpg')
  settings['theme.customBgPicPath'] = ''
  settings['theme.dynamicBg'] = true
  dynamicPic = null
  await act(async () => tree.update(content()))
  assert.equal(header().props.style.backgroundColor, '#FFFFFF')
  await act(async () => tree.unmount())
})

test('local downloads share the home surface and keep management, refresh and tabs usable', async () => {
  let scans = 0
  const load = loadModules({
    'react-native': { View: 'View', FlatList: 'FlatList', TouchableOpacity: 'Button', StyleSheet: { hairlineWidth: 0.5 } },
    '@/components/PageContent': () => { throw new Error('Nested page changes global text scaling') },
    '@/components/common/Text': 'Text', '@/components/common/Icon': { Icon: 'Icon' },
    '@/store/theme/hook': { useTheme: () => ({}) }, '@/lang': { useI18n: () => key => key },
    '@/utils/tools': { createStyle: styles => styles, toast() {} },
    '@/store/download/hook': { useDownloadTasks: () => [] }, '@/store/setting/hook': { useSettingValue: () => '' },
    '@/store/player/hook': { usePlayMusicInfo: () => ({ musicInfo: null }) }, '@/core/list': {}, '@/core/player/player': {},
    '@/config/constant': { LIST_IDS: { TEMP: 'temp' } }, '@/utils/downloadPath': { getDefaultDownloadPath: () => '/Documents/Downloads' },
    '@/store/download/action': {}, '@/utils/fs': { mkdir: async () => {}, readDir: async () => { scans++; return [] } }, '@/utils': {},
  })
  let tree
  await act(async () => { tree = Renderer.create(React.createElement(load('src/screens/Home/Views/LocalDownload/index.tsx').default)) })
  assert.equal(scans, 1)
  const manage = () => tree.root.findAllByType('Button').find(button => /批量管理/.test(button.props.accessibilityLabel || ''))
  assert.equal(manage().props.style.width, 44)
  await act(async () => manage().props.onPress())
  assert.equal(manage().props.accessibilityLabel, '取消批量管理')
  const local = tree.root.findAllByType('Button').filter(button => button.props.accessibilityRole === 'tab')[1]
  await act(async () => local.props.onPress())
  assert.equal(manage().props.accessibilityLabel, '批量管理')
  const tabs = tree.root.findAllByType('Button').filter(button => button.props.accessibilityRole === 'tab')
  assert.equal(tabs[1].props.accessibilityState.selected, true)
  await act(async () => tree.root.findAllByType('Button').find(button => button.props.accessibilityLabel === '刷新').props.onPress())
  assert.equal(scans, 2)
  assert.equal(tree.root.findByType('FlatList').props.data.length, 0)
  await act(async () => tree.unmount())
})

test('missing artwork uses W and retains real artwork when present', async () => {
  const FastImage = props => React.createElement('FastImage', props)
  FastImage.resizeMode = { cover: 'cover' }
  FastImage.priority = { normal: 'normal' }
  const load = loadModules({
    'react-native': { View: 'View', Image: {}, StyleSheet: { compose: (a, b) => [a, b] }, AppState: { addEventListener: () => ({ remove() {} }) } },
    '@/store/theme/hook': { useTheme: () => ({}) }, '@/theme': { BorderRadius: { normal: 8 } },
    '@/utils/tools': { createStyle: styles => styles }, '@/utils/hooks': { useLayout: () => ({ width: 72, onLayout() {} }) },
    '@d11/react-native-fast-image': FastImage, './Text': 'Text',
  })
  const Component = load('src/components/common/Image.tsx').default
  const style = { width: 72, height: 72 }
  let tree
  await act(async () => { tree = Renderer.create(React.createElement(Component, { style, url: null })) })
  assert.deepEqual(tree.root.findAllByType('Text').map(text => text.props.children), ['W'])
  await act(async () => tree.update(React.createElement(Component, { style, url: 'https://image.example/cover.jpg' })))
  assert.equal(tree.root.findByType('FastImage').props.source.uri, 'https://image.example/cover.jpg')
  await act(async () => tree.root.findByType('FastImage').props.onError())
  assert.deepEqual(tree.root.findAllByType('Text').map(text => text.props.children), ['W'])
  await act(async () => tree.unmount())
})

test('song rows tolerate missing metadata across platforms and playback updates', async () => {
  const likeIds = []
  const load = loadModules({
    'react-native': { View: 'View', TouchableOpacity: 'Button' },
    '@/components/common/Text': 'Text', '@/components/common/Badge': 'Badge', '@/components/common/Image': 'Image',
    '@/components/common/Icon': { Icon: () => null }, '@/components/common/PlayingIcon': () => null,
    '@/lang': { useI18n: () => key => key }, '@/store/theme/hook': { useTheme: () => ({}) },
    '@/store/setting/state': { setting: {} }, '@/store/common/hook': { useAssertApiSupport: () => true },
    '@/utils/pixelRatio': { scaleSizeH: size => size }, '@/config/constant': { LIST_ITEM_HEIGHT: 70 },
    '@/utils/tools': { createStyle: styles => styles },
    '@/store/user/hook': { useIsWyLiked: () => false, useIsTxLiked: id => { likeIds.push(id); return false }, useIsKgLiked: () => false },
    '@/core/music/qsCover': { getCachedQsCover: () => '', fetchQsCover: async () => '' },
    './listAction': {}, '@/components/OnlineList/listAction': {},
  })
  for (const file of ['src/screens/Home/Views/Mylist/MusicList/ListItem.tsx', 'src/components/OnlineList/ListItem.tsx']) {
    const Row = load(file).default
    let tree
    for (const source of ['local', 'tx', 'wy', 'kg']) {
      const item = { id: `${source}_123`, source, name: '测试歌曲', singer: '歌手' }
      const props = { item, index: 0, activeIndex: -1, playingId: null, selectedList: [], rowInfo: { rowWidth: 393 }, isShowAlbumName: true, isShowInterval: true, showCover: true, onPress() {}, onLongPress() {}, onShowMenu() {} }
      await act(async () => { tree = Renderer.create(React.createElement(Row, props)) })
      assert.ok(tree.root.findAllByType('Text').some(text => React.Children.toArray(text.props.children).includes('测试歌曲')))
      await act(async () => tree.update(React.createElement(Row, { ...props, activeIndex: 0, playingId: item.id })))
      await act(async () => tree.unmount())
    }
    assert.ok(likeIds.includes('123'))
    for (const [meta, expected] of [[{ songmid: 'mid123' }, 'mid123'], [{ id: 456, songmid: 'mid123' }, '456'], [{ strMediaMid: 'media123' }, 'media123']]) {
      const item = { id: 'tx_123', source: 'tx', name: '正常歌曲', singer: '歌手', meta }
      await act(async () => { tree = Renderer.create(React.createElement(Row, { item, index: 0, activeIndex: 0, playingId: item.id, selectedList: [], rowInfo: { rowWidth: 393 }, isShowAlbumName: true, isShowInterval: true, showCover: true })) })
      assert.equal(likeIds[likeIds.length - 1], expected)
      await act(async () => tree.unmount())
    }
  }
})

const updateScript = version => `/**\n * @name Test source\n * @version ${version}\n * @author Author\n */\nglobalThis.sourceVersion = '${version}';`

function updateFixture(globals = {}) {
  const source = { id: 'user_api_1', name: 'Test source', version: 'v26', allowShowUpdateAlert: true }
  const state = { list: [source] }
  let response = { statusCode: 200, body: updateScript('v27') }
  let downloads = 0
  const requestedUrls = []
  let replacements = 0
  const load = loadModules({
    '@/utils/request': { httpFetch: (url, options) => { assert.equal(options.sensitive, true); downloads++; requestedUrls.push(url); return { promise: Promise.resolve(response) } } },
    '@/utils/data': {
      getUserApiScript: async () => updateScript('v26'),
      replaceUserApiScript: async (id, script, previous) => {
        assert.equal(id, source.id)
        assert.equal(previous, updateScript('v26'))
        replacements++
        return [{ ...source, version: /@version (\S+)/.exec(script)[1] }]
      },
    },
    '@/store/userApi': { state, action: { setUserApiList: list => { state.list = list } } },
    '@/utils/nativeModules/userApi': { validateUserApiSyntax: async script => { new vm.Script(script) } },
  }, {}, [], globals)
  return { api: load('src/core/userApiUpdate.ts'), state, requestedUrls, response: value => { response = value }, counts: () => ({ downloads, replacements }) }
}

test('source update works with the installed React Native URL implementation and preserves signed query strings', { skip: !fs.existsSync(path.join(root, 'node_modules/@babel/core/package.json')) && 'Requires installed Babel and React Native dependencies' }, async () => {
  const exports = {}
  const code = require(path.join(root, 'node_modules/@babel/core')).transformFileSync(
    path.join(root, 'node_modules/react-native/Libraries/Blob/URL.js'),
    { configFile: false, babelrc: false, presets: [require.resolve(path.join(root, 'node_modules/@react-native/babel-preset'))] }
  ).code
  vm.runInNewContext(code, { exports, require: id => {
    if (id === './NativeBlobModule') return { __esModule: true, default: null }
    return require(require.resolve(id, { paths: [path.join(root, 'node_modules')] }))
  } })
  assert.throws(() => new exports.URL('https://source.example/script.js').protocol, /not implemented/)
  const fixture = updateFixture({ URL: exports.URL })
  const signed = 'https://source.example/script/lxmusic?key=a%2Fb+c&token=X%3D%3D&empty='
  assert.equal(await fixture.api.autoUpdateUserApi('user_api_1', 'v26', signed), true)
  assert.deepEqual(fixture.requestedUrls, [signed])
})

test('update address validation rejects invalid transports and preserves encoded tokens', () => {
  const { validateUpdateAddress } = updateFixture().api
  for (const address of ['file:///source.js', 'javascript:alert(1)', '//example.com/script', 'https:///script', 'https://', 'https://user:pass@example.com/script', 'https://example.com/has space', 'https://example.com/\nscript', 'https://example.com\\script']) {
    assert.throws(() => validateUpdateAddress(address), /HTTP/)
  }
  assert.equal(validateUpdateAddress('  HTTPS://example.com/update?key=A%2Fb+Z&token=x==  '), 'HTTPS://example.com/update?key=A%2Fb+Z&token=x==')
})

test('source update automatically downloads and replaces once without adding duplicate sources', async () => {
  const fixture = updateFixture()
  const first = fixture.api.autoUpdateUserApi('user_api_1', 'v26', 'https://source.example/update.js')
  assert.equal(fixture.api.autoUpdateUserApi('user_api_1', 'v26', 'https://source.example/update.js'), first)
  assert.equal(await first, true)
  assert.equal(fixture.state.list.length, 1)
  assert.equal(fixture.state.list[0].id, 'user_api_1')
  assert.equal(fixture.state.list[0].version, 'v27')
  assert.equal(await fixture.api.autoUpdateUserApi('user_api_1', 'v26', 'https://source.example/update.js'), false)
  assert.deepEqual(fixture.counts(), { downloads: 1, replacements: 1 })
})

test('source update does not depend on Function support in the app runtime', async () => {
  const fixture = updateFixture({ Function: () => { throw new Error('Dynamic Function is unavailable') } })
  assert.equal(await fixture.api.autoUpdateUserApi('user_api_1', 'v26', 'https://source.example/script.js'), true)
  assert.equal(fixture.state.list[0].version, 'v27')
})

test('source syntax adapter uses native checker without executing downloaded code and preserves diagnostics', async () => {
  const checked = []
  let result = { valid: true }
  const load = loadModules({
    'react-native': { NativeModules: { UserApiModule: { validateScriptSyntax: async script => { checked.push(script); return result } } } },
  })
  const api = load('src/utils/nativeModules/userApi.ts')
  const script = updateScript('v27') + '\nthrow new Error("do not execute");'
  await api.validateUserApiSyntax(script)
  assert.deepEqual(checked, [script])
  result = { valid: false, line: 7, message: 'Unexpected token' }
  await assert.rejects(api.validateUserApiSyntax(script), /第 7 行.*Unexpected token/)
})

test('old native package without syntax checker fails clearly instead of installing unverified scripts', async () => {
  const load = loadModules({ 'react-native': { NativeModules: { UserApiModule: {} } } })
  await assert.rejects(load('src/utils/nativeModules/userApi.ts').validateUserApiSyntax(updateScript('v27')), /重新构建/)
})

test('sensitive requests do not print URLs, response errors or transmit log-control options', async () => {
  const logs = []
  const requests = []
  let fail = false
  const runtime = {
    AbortController,
    fetch: async (url, options) => {
      requests.push({ url, options })
      if (fail) throw new Error('Network failure at https://example.test/?key=fake-test-secret')
      return { status: 200, headers: {}, text: async () => 'script response', url, ok: true }
    },
  }
  const load = loadModules({
    'react-native-background-timer': { setTimeout: () => 1, clearTimeout() {} },
    './message': { requestMsg: {} }, './musicSdk/options': { bHh: 'test-header' }, pako: {},
    '@/store/setting/state': { setting: {} }, '@/utils/tools': {},
  }, runtime, [], { console: { log: (...args) => logs.push(args.join(' ')) } })
  const { httpFetch } = load('src/utils/request.js')
  await httpFetch('https://y.qq.com/update?key=fake-test-secret', { sensitive: true }).promise
  assert.equal(logs.length, 0)
  assert.equal(requests[0].options.sensitive, undefined)
    await httpFetch('https://music.163.com/weapi/account/get', { headers: { cookie: 'MUSIC_U=new-login-cookie' } }).promise
    assert.equal(requests[1].options.headers.cookie, 'MUSIC_U=new-login-cookie')
    await httpFetch('https://music.163.com/weapi/account/get').promise
    assert.equal(requests[2].options.headers.cookie, undefined)
    logs.length = 0
  fail = true
  await assert.rejects(httpFetch('https://example.test/?key=fake-test-secret', { sensitive: true }).promise)
  assert.equal(logs.length, 0)
})

test('source update rejects non-script responses, HTTP errors and syntax errors without replacing', async () => {
  for (const response of [
    { statusCode: 403, body: 'Forbidden' },
    { statusCode: 200, body: '<html>Enter verification code</html>' },
    { statusCode: 200, body: updateScript('v27') + '\nfunction {' },
    { statusCode: 200, body: { error: 'Not a script' } },
  ]) {
    const fixture = updateFixture()
    fixture.response(response)
    await assert.rejects(fixture.api.autoUpdateUserApi('user_api_1', 'v26', 'https://source.example/update.js'))
    assert.equal(fixture.counts().replacements, 0)
    assert.equal(fixture.state.list[0].version, 'v26')
  }
})

test('source update skips old or unchanged versions and rejects invalid protocols', async () => {
  for (const version of ['v25', 'v26', '26.0']) {
    const fixture = updateFixture()
    fixture.response({ statusCode: 200, body: updateScript(version) })
    assert.equal(await fixture.api.autoUpdateUserApi('user_api_1', 'v26', 'https://source.example/update.js'), false)
    assert.equal(fixture.counts().replacements, 0)
  }
  const fixture = updateFixture()
  await assert.rejects(fixture.api.autoUpdateUserApi('user_api_1', 'v26', 'file:///script.js'))
  assert.equal(fixture.counts().downloads, 0)
})

test('persisted source replacement preserves ID, permissions and order, rolling back write failure', async () => {
  const store = new Map()
  let failOnce = false
  const load = loadModules({
    '@/plugins/storage': {
      getData: async key => store.get(key), saveData: async (key, data) => store.set(key, structuredClone(data)),
      saveDataMultiple: async values => {
        for (const [key, data] of values) store.set(key, structuredClone(data))
        if (failOnce) { failOnce = false; throw new Error('Disk failure') }
      },
    },
    './common': { throttle: fn => fn }, '@/store/setting/state': { setting: {} },
  })
  const { storageDataPrefix } = load('src/config/constant.ts')
  const key = storageDataPrefix.userApi
  const old = { id: 'user_api_1', name: 'Test source', version: 'v26', allowShowUpdateAlert: false }
  store.set(key, [old, { id: 'user_api_2', name: 'Second' }])
  store.set(key + old.id, updateScript('v26'))
  const api = load('src/utils/data.ts')
  await api.getUserApiList()
  failOnce = true
  await assert.rejects(api.replaceUserApiScript(old.id, updateScript('v27'), updateScript('v26')), /Disk failure/)
  assert.equal(await api.getUserApiScript(old.id), updateScript('v26'))
  assert.equal((await api.getUserApiList())[0].version, 'v26')
  const list = await api.replaceUserApiScript(old.id, updateScript('v27'), updateScript('v26'))
  assert.equal(list[0].id, old.id)
  assert.equal(list[0].allowShowUpdateAlert, false)
  assert.equal(list[0].version, 'v27')
  assert.equal(list[1].id, 'user_api_2')
  assert.equal(await api.getUserApiScript(old.id), updateScript('v27'))
})

test('custom source update notification invokes automatic updater rather than opening browser', async () => {
  let handler
  const calls = []
  const messages = []
  const load = loadModules({
    '@/utils/nativeModules/userApi': { onScriptAction: fn => { handler = fn }, getLoadedUserApiInfo: () => ({ id: 'user_api_1', version: 'v26', name: 'Test source' }) },
    '@/core/userApi': { log: { warn: message => calls.push(message) }, setUserApiList() {} },
    '@/store/setting/state': { setting: {} }, 'react-native-background-timer': {}, './request': {},
    '@/utils/data': { getUserApiList: async () => [] },
    '@/utils/tools': { openUrl: () => { throw new Error('Must not open browser') }, confirmDialog: () => { throw new Error('Must not ask for manual download') }, tipDialog() {}, toast: message => messages.push(message) },
    '@/core/userApiUpdate': { autoUpdateUserApi: async (...args) => { calls.push(args); return true } },
  }, { i18n: { t: key => key } })
  await load('src/core/init/userApi/index.ts').default({})
  handler({ action: 'showUpdateAlert', data: { name: 'Test source', log: 'New version', updateUrl: 'https://source.example/script.js' } })
  await Promise.resolve()
  assert.deepEqual(calls, [['user_api_1', 'v26', 'https://source.example/script.js']])
  assert.ok(messages[0].includes('已自动更新'))
})

test('home intent resets recommendation and every normal collection entry selects local lists', () => {
  const common = { navActiveId: 'nav_top' }
  const changes = []
  let resets = 0
  const load = loadModules({
    '@/utils/nativeModules/utils': {}, '@/plugins/player/utils': {}, '@/config/setting': {}, '@/lang/i18n': {},
    '@/store/setting/action': {}, '@/store/common/state': common,
    '@/store/common/action': { setNavActiveId: id => { common.navActiveId = id; changes.push(id) }, setLastNavActiveId() {} },
    '@/utils/data': { saveViewPrevState() {} }, '@/navigation': {},
  })
  const api = load('src/core/common.ts')
  const library = load('src/core/libraryNavigation.ts')
  load('src/core/homeNavigation.ts').subscribeRecommendationReset(() => { resets++ })
  library.selectLibraryTab('tx')
  api.setNavActiveId('nav_love')
  assert.equal(library.getLibraryTab(), 'local')
  library.selectLibraryTab('wy')
  api.setNavActiveId('nav_love')
  assert.equal(library.getLibraryTab(), 'local')
  api.setNavActiveId('nav_tx_playlist')
  assert.equal(library.getLibraryTab(), 'tx')
  api.goToRecommendation()
  assert.equal(common.navActiveId, 'nav_tx_daily_rec')
  api.goToRecommendation()
  assert.equal(resets, 2)
  assert.equal(changes[changes.length - 1], 'nav_tx_daily_rec')
})

test('cold startup chooses recommendation without reading saved last page', async () => {
  const destinations = []
  const load = loadModules({
    '@/utils/musicSdk': { init() {} }, '@/core/list': { getUserLists: async () => [], setUserList() {} },
    '../common': { setNavActiveId: id => destinations.push(id) },
    '@/utils/data': { getViewPrevState: () => { throw new Error('Must not restore previous page') }, cleanOneDriveDirtyData: async () => {} },
    '@/utils/bootLog': { bootLog() {} }, '@/core/dislikeList': { getDislikeInfo: async () => [], setDislikeInfo() {} },
    '@/utils/fs': { unlink: async () => {} }, '@/utils/tools': { TEMP_FILE_PATH: 'temp' },
    '@/utils/musicSdk/wy/user': {}, '@/utils/musicSdk/tx/user': {}, '@/utils/musicSdk/kg/utils/api': {},
    '@/store/user/action.ts': {}, '@/utils/data/download.ts': { getDownloadTasks: async () => [] },
    '@/store/download/action': { setTasks() {} },
  })
  await load('src/core/init/dataInit.ts').default({})
  assert.deepEqual(destinations, ['nav_tx_daily_rec'])
})

test('compact header puts navigation above search and exposes only settings as a utility button', async () => {
  const destinations = []
  let homes = 0
  const labels = { nav_tx_daily_rec: '推荐', nav_top: '排行', nav_love: '收藏' }
  const load = loadModules({
    'react-native': { View: 'View', ScrollView: 'ScrollView', TouchableOpacity: 'Button', StyleSheet: { create: styles => styles } },
    '@/store/theme/hook': { useTheme: () => ({}) }, '@/store/common/hook': { useNavActiveId: () => 'nav_tx_daily_rec', useStatusbarHeight: () => 59 },
    '@/store/setting/hook': { useSettingValue: () => ({}) }, '@/lang': { useI18n: () => id => labels[id] },
    '@/core/common': { setNavActiveId: id => destinations.push(id), goToRecommendation: () => { homes++ } },
    '@/config/constant': { getEffectiveFlatOrder: () => Object.keys(labels) },
    '@/components/common/Icon': { Icon: 'Icon' }, '@/components/common/Text': 'Text', '@/components/common/StatusBar': () => null,
    '@/screens/Home/Views/Search/SearchTypeSelector': () => null, '@/components/GlobalSearch': () => React.createElement('SearchInput'),
    '@/components/PageBackgroundContext': { usePageBackground: () => true },
  })
  let tree
  await act(async () => { tree = Renderer.create(React.createElement(load('src/screens/Home/Vertical/Header.tsx').default)) })
  const buttons = tree.root.findAllByType('Button')
  assert.equal(buttons.filter(button => button.props.accessibilityRole === 'button').length, 1)
  assert.equal(buttons.find(button => button.props.accessibilityRole === 'button').props.accessibilityLabel, '设置')
  assert.deepEqual(buttons.filter(button => button.props.accessibilityRole === 'tab').map(button => button.findByType('Text').props.children), ['推荐', '排行', '收藏'])
  await act(async () => buttons[0].props.onPress())
  await act(async () => buttons[2].props.onPress())
  assert.equal(homes, 1)
  assert.deepEqual(destinations, ['nav_love'])
  const outer = tree.root.findAllByType('View')[0]
  assert.ok(outer.children.findIndex(child => child.type === 'View' && child.props.style?.minHeight === 64) < outer.children.findIndex(child => child.findAllByType?.('SearchInput').length))
  await act(async () => tree.unmount())
})

test('recommendation reset closes playlist detail and returns its inner pager to home', async () => {
  const pageCalls = []
  const Pager = React.forwardRef((props, ref) => {
    React.useImperativeHandle(ref, () => ({ setPage: index => pageCalls.push(index), setPageWithoutAnimation: index => pageCalls.push(index) }))
    return React.createElement('Pager', props)
  })
  const load = loadModules({
    'react-native': { View: 'View', TouchableOpacity: 'Button', BackHandler: { addEventListener: () => ({ remove() {} }) }, StyleSheet: { absoluteFill: {}, create: styles => styles }, PanResponder: { create: () => ({ panHandlers: {} }) } },
    '@/components/common/Text': 'Text', '@/utils/tools': { createStyle: styles => styles }, '@/store/theme/hook': { useTheme: () => ({}) },
    '@/components/PageBackgroundContext': { usePageBackground: () => false },
    'react-native-pager-view': Pager, './RecSongs': props => React.createElement('RecSongs', props), './RecPlaylists': props => React.createElement('RecPlaylists', props),
    '@/theme': { BorderWidths: { normal: 1, normal3: 2 } }, '../../../../SonglistDetail': props => React.createElement('Detail', props),
    '@/store/common/state': { componentIds: [] }, '@/config/constant': { NAV_MENUS: [], getEffectiveFlatOrder: () => [] },
    '@/store/setting/hook': { useSettingValue: () => false }, '@/store/common/hook': { useNavActiveId: () => 'nav_tx_daily_rec' }, '@/core/common': {},
  })
  let tree
  await act(async () => { tree = Renderer.create(React.createElement(load('src/screens/Home/Views/DailyRec/TXDailyRec/QQRecommendation.tsx').default)) })
  await act(async () => tree.root.findAllByType('Button')[2].props.onPress())
  assert.equal(pageCalls[pageCalls.length - 1], 2)
  await act(async () => tree.root.findByType('RecPlaylists').props.onOpenDetail({ id: 'playlist' }))
  assert.equal(tree.root.findAllByType('Detail').length, 1)
  await act(async () => load('src/core/homeNavigation.ts').resetRecommendation())
  assert.equal(pageCalls[pageCalls.length - 1], 0)
  assert.equal(tree.root.findAllByType('Detail').length, 0)
  await act(async () => tree.unmount())
})

test('bottom home button always uses recommendation intent and mine always opens collection', async () => {
  let active = 'nav_top'
  const destinations = []
  let homes = 0
  const load = loadModules({
    'react-native': { View: 'View', TouchableOpacity: 'Button', Animated: { Value: class { interpolate() { return '0deg' } }, View: 'AnimatedView' }, AppState: { currentState: 'active', addEventListener: () => ({ remove() {} }) }, Easing: {}, StyleSheet: { create: styles => styles } },
    'react-native-svg': { __esModule: true, default: 'Svg', Circle: 'Circle' }, '@/utils/hooks': { useKeyboard: () => ({ keyboardShown: false }) },
    '@/store/theme/hook': { useTheme: () => ({}) }, '@/store/common/hook': { useNavActiveId: () => active },
    '@/store/player/hook': { useIsPlay: () => false, usePlayerMusicInfo: () => ({}), useProgress: () => ({ nowPlayTime: 0, maxPlayTime: 0 }) },
    '@/core/common': { goToRecommendation: () => { homes++ }, setNavActiveId: id => destinations.push(id) },
    '@/core/player/player': {}, '@/navigation': {}, '@/store/common/state': {},
    '@/components/common/Image': () => null, '@/components/common/Text': 'Text', '@/components/common/Icon': { Icon: () => null },
    '@/components/player/PlayerPlaylist': React.forwardRef(() => null),
  })
  let tree
  const Component = load('src/screens/Home/Vertical/BottomBar.tsx').default
  await act(async () => { tree = Renderer.create(React.createElement(Component)) })
  await act(async () => tree.root.findAllByType('Button').find(button => button.props.accessibilityLabel === '首页').props.onPress())
  active = 'nav_songlist'
  await act(async () => tree.update(React.createElement(Component)))
  await act(async () => tree.root.findAllByType('Button').find(button => button.props.accessibilityLabel === '首页').props.onPress())
  await act(async () => tree.root.findAllByType('Button').find(button => button.props.accessibilityLabel === '我的').props.onPress())
  assert.equal(homes, 2)
  assert.deepEqual(destinations, ['nav_love'])
  await act(async () => tree.unmount())
})
