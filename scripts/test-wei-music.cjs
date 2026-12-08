const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const { test } = require('node:test')
const ts = require('typescript')

const root = path.resolve(__dirname, '..')
const quiet = { log() {}, info() {}, warn() {}, error() {} }
const song = (source, id = source) => ({ id, source, name: 'Song', singer: 'Singer', interval: '03:00', meta: { albumName: 'Album', _qualitys: { '320k': {}, '128k': {} } } })

function loader(mocks = {}, runtime = {}) {
  const cache = new Map()
  const load = (file) => {
    const absolute = path.resolve(root, file)
    if (cache.has(absolute)) return cache.get(absolute)
    const exports = {}
    cache.set(absolute, exports)
    const code = ts.transpileModule(fs.readFileSync(absolute, 'utf8'), {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
    }).outputText
    const requireMock = (id) => {
      if (Object.hasOwn(mocks, id)) return mocks[id]
      if (id.startsWith('.')) return load(path.relative(root, path.resolve(path.dirname(absolute), `${id}.ts`)))
      return {}
    }
    vm.runInNewContext(code, { exports, module: { exports }, require: requireMock, setTimeout, clearTimeout, URL, AbortController, console: quiet, global: runtime, fetch: async () => ({ ok: true, headers: { get: () => 'audio/mpeg' } }) }, { filename: file })
    return exports
  }
  return load
}

function nativeCacheFixture() {
  const calls = []
  const nativeModule = { exports: {} }
  const code = require('@babel/core').transformFileSync(
    path.join(root, 'node_modules/react-native/Libraries/BatchedBridge/NativeModules.js'),
    { babelrc: false, configFile: false, presets: [require.resolve('@react-native/babel-preset')] }
  ).code
  const bridgeGlobal = { __fbBatchedBridgeConfig: { remoteModuleConfig: [['CacheModule', null, ['clearAppCache'], [0]]] } }
  vm.runInNewContext(code, {
    module: nativeModule, exports: nativeModule.exports, global: bridgeGlobal, __DEV__: false,
    require: id => {
      if (id === './BatchedBridge') return { enqueueNativeCall: (moduleId, methodId, args, resolve) => { calls.push(Array.from(args)); resolve(null) } }
      if (id === 'invariant') return (condition, message) => assert.ok(condition, message)
      if (id === '../Utilities/defineLazyObjectProperty') return () => { throw new Error('Unexpected lazy module') }
      return require(id)
    },
    console: quiet,
  })
  return { calls, CacheModule: nativeModule.exports.CacheModule }
}

function shuffleFixture() {
  const list = ['1', '2', '3', '4'].map(id => song('tx', id))
  const state = { playMusicInfo: { listId: 'local', musicInfo: list[0], isTempPlay: false }, playInfo: { playerListId: 'local', playerPlayIndex: 0 }, playedList: [], tempPlayList: [] }
  const settings = { setting: { 'player.togglePlayMethod': 'random' } }
  let stop = async () => {}
  let remoteHandler
  const playerApi = {}
  let filter = async ({ playedList }) => ({ filteredList: list.filter(s => !playedList.some(p => p.musicInfo.id === s.id)), playerIndex: -1 })
  const played = {
    addPlayedList(info) { if (!state.playedList.some(p => p.musicInfo.id === info.musicInfo.id)) state.playedList.push(info) },
    removePlayedList(index) { state.playedList.splice(index, 1) },
    clearPlayedList() { state.playedList = [] },
  }
  const select = index => { state.playMusicInfo = { listId: 'local', musicInfo: list[index], isTempPlay: false }; state.playInfo.playerPlayIndex = index }
  const load = loader({
    '@/store/player/state': state, '@/store/setting/state': settings,
    '@/core/player/player': playerApi,
    '@/utils/nativeModules/utils': { onRemoteCommand: handler => { remoteHandler = handler } },
    '@/core/player/timeoutExit': { markTimeoutExitInteraction() {} },
    '@/plugins/player': { isInitialized: () => true, setStop: () => stop() },
    '@/core/player/playInfo': { getList: () => list, setPlayMusicInfo: (id, music) => select(list.indexOf(music)) },
    '@/core/player/playedList': played,
    '@/utils/tools': { debounceBackgroundTimer: () => () => {} },
    '@/utils/common': { getRandom: () => 0 },
    './utils': { filterList: args => filter(args) },
  }, { lx: {}, app_event: { pause() {} } })
  const api = load('src/core/player/player.ts')
  Object.assign(playerApi, api)
  load('src/core/init/player/remoteCommand.ts').default()
  return { api, state, list, settings, select, played, remote: command => remoteHandler({ command }), setStop: fn => { stop = fn }, setFilter: fn => { filter = fn } }
}

test('shuffle records the selected song before awaiting the native stop', async () => {
  const f = shuffleFixture()
  f.played.addPlayedList(f.state.playMusicInfo)
  f.select(1)
  let observed
  f.setStop(async () => { observed = f.state.playedList.map(p => p.musicInfo.id) })
  await f.api.handlePlay()
  assert.deepEqual(observed, ['1', '2'])
})

test('shuffle does not replay the first history entry when current song is missing', async () => {
  const f = shuffleFixture()
  f.played.addPlayedList(f.state.playMusicInfo)
  f.select(1)
  f.setFilter(async () => ({ filteredList: [f.list[2]], playerIndex: -1 }))
  assert.equal((await f.api.getNextPlayMusicInfo()).musicInfo.id, '3')
  await f.api.playNext()
  assert.equal(f.state.playMusicInfo.musicInfo.id, '3')
})

test('a pending shuffle preload cannot reserve a song after the current song changes', async () => {
  const f = shuffleFixture()
  let finish
  f.setFilter(() => new Promise(resolve => { finish = resolve }))
  const pending = f.api.getNextPlayMusicInfo()
  f.select(1)
  await f.api.handlePlay()
  finish({ filteredList: [f.list[1]], playerIndex: -1 })
  assert.equal(await pending, null)
  f.setFilter(async () => ({ filteredList: [f.list[2]], playerIndex: -1 }))
  await f.api.playNext()
  assert.equal(f.state.playMusicInfo.musicInfo.id, '3')
})

test('lockscreen next continues after an in-app shuffle switch while native stop is pending', async () => {
  const f = shuffleFixture()
  await f.api.handlePlay()
  let finishStop
  f.setStop(() => new Promise(resolve => { finishStop = resolve }))
  const switching = f.api.playNext()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(f.state.playMusicInfo.musicInfo.id, '2')
  f.setStop(async () => {})
  f.remote('next')
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(f.state.playMusicInfo.musicInfo.id, '3')
  finishStop()
  await switching
  f.remote('next')
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(f.state.playMusicInfo.musicInfo.id, '4')
  assert.deepEqual(f.state.playedList.map(p => p.musicInfo.id), ['1', '2', '3', '4'])
})

test('shuffle previous and next preserve navigable history from the lockscreen', async () => {
  const f = shuffleFixture()
  await f.api.handlePlay()
  await f.api.playNext()
  await f.api.playNext()
  f.remote('previous')
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(f.state.playMusicInfo.musicInfo.id, '2')
  f.remote('next')
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(f.state.playMusicInfo.musicInfo.id, '3')
})

test('shuffle reservation belongs to its original song and is ignored after another selection', async () => {
  const f = shuffleFixture()
  await f.api.handlePlay()
  assert.equal((await f.api.getNextPlayMusicInfo()).musicInfo.id, '2')
  f.select(1)
  f.played.addPlayedList(f.state.playMusicInfo)
  await f.api.playNext()
  assert.equal(f.state.playMusicInfo.musicInfo.id, '3')
})

function musicFixture(handler, apiIds = ['user_api_a', 'user_api_b', 'user_api_c']) {
  const settings = { setting: { 'common.apiSource': 'user_api_a', 'player.playQuality': '320k' } }
  const runtime = { lx: { isPlayedStop: false, apiInitPromise: [Promise.resolve(true), true], isEnableLog: false }, i18n: { t: key => key } }
  const switches = []
  const getMusicUrl = (info, quality) => ({ promise: Promise.resolve().then(() => handler(info, quality, settings.setting['common.apiSource'])) })
  const { requestWithTimeout } = loader()('src/core/music/sourceRequest.ts')
  const load = loader({
    './sourceRequest': { requestWithTimeout: request => requestWithTimeout(request, 25) },
    '@/utils/musicSdk': { __esModule: true, default: { kw: { getMusicUrl }, kg: { getMusicUrl } }, findMusic: async () => [song('kg')] },
    '@/utils/data': { getMusicUrl: async () => null },
    '@/utils': { toOldMusicInfo: info => info, toNewMusicInfo: info => info },
    '@/utils/tools': { assertApiSupport: () => true },
    '@/utils/message': { requestMsg: { tooManyRequests: 'busy' } },
    '@/store/setting/state': settings,
    '@/store/userApi': { state: { list: apiIds.map(id => ({ id, name: id })) } },
    '@/core/apiSource': { setApiSource: id => { switches.push(id); runtime.lx.apiInitPromise[0] = Promise.resolve(true) } },
    'react-native-background-timer': { setTimeout, clearTimeout },
  }, runtime)
  return { api: load('src/core/music/utils.ts'), settings, runtime, switches }
}

test('old failure strategy tries sources before advancing to next song', () => {
  const { getFailureStrategies } = loader()('src/core/player/failureStrategy.ts')
  assert.deepEqual(Array.from(getFailureStrategies(['lowerQuality', 'togglePlatform', 'playNext', 'toggleSource'])), ['lowerQuality', 'togglePlatform', 'toggleSource', 'playNext'])
  assert.deepEqual(Array.from(getFailureStrategies(['toggleSource', 'toggleSource'])), ['toggleSource'])
})

test('an unavailable platform falls back to the matching song on another platform', async () => {
  const calls = []
  const { api } = musicFixture(info => {
    calls.push(info.source)
    if (info.source === 'kw') throw new Error('Unavailable')
    return { url: 'https://audio.example/working.mp3', type: '320k' }
  })
  const toggled = []
  const result = await api.handleGetOnlineMusicUrl({ musicInfo: song('kw'), isRefresh: true, allowToggleSource: true, onToggleSource: info => toggled.push(info?.source) })
  assert.equal(result.url, 'https://audio.example/working.mp3')
  assert.equal(result.musicInfo.source, 'kg')
  assert.ok(calls.includes('kw') && calls.includes('kg'))
  assert.ok(toggled.includes('kg'))
})

test('custom source failure advances to another imported source and restores the selected source', async () => {
  const { api, settings, switches } = musicFixture((info, quality, source) => {
    if (source === 'user_api_b') throw new Error('Unavailable')
    return { url: 'https://audio.example/backup.mp3' }
  })
  const result = await api.tryUserDefinedSourceToggle({ musicInfo: song('kw'), isRefresh: true, maxRetry: 5, onToggleSource() {} })
  assert.equal(result.url, 'https://audio.example/backup.mp3')
  assert.equal(settings.setting['common.apiSource'], 'user_api_a')
  assert.deepEqual(switches, ['user_api_b', 'user_api_c', 'user_api_a'])
})

test('a source returning an already failed URL is skipped', async () => {
  const { api, switches } = musicFixture((info, quality, source) => ({ url: source === 'user_api_b' ? 'https://audio.example/bad.mp3' : 'https://audio.example/good.mp3' }))
  const result = await api.tryUserDefinedSourceToggle({ musicInfo: song('kw'), isRefresh: true, maxRetry: 5, excludedUrls: new Set(['https://audio.example/bad.mp3']), onToggleSource() {} })
  assert.equal(result.url, 'https://audio.example/good.mp3')
  assert.ok(switches.includes('user_api_c'))
})

test('source failure respects retry limit and restores settings', async () => {
  const { api, settings, switches } = musicFixture(() => { throw new Error('Offline') })
  await assert.rejects(api.tryUserDefinedSourceToggle({ musicInfo: song('kw'), isRefresh: true, maxRetry: 1, onToggleSource() {} }))
  assert.deepEqual(switches, ['user_api_b', 'user_api_a'])
  assert.equal(settings.setting['common.apiSource'], 'user_api_a')
})

test('a hanging custom source times out before the next source is tried', async () => {
  const { api, switches } = musicFixture((info, quality, source) => source === 'user_api_b'
    ? new Promise(() => {})
    : { url: 'https://audio.example/after-timeout.mp3' })
  const result = await api.tryUserDefinedSourceToggle({ musicInfo: song('kw'), isRefresh: true, maxRetry: 5, onToggleSource() {} })
  assert.equal(result.url, 'https://audio.example/after-timeout.mp3')
  assert.deepEqual(switches, ['user_api_b', 'user_api_c', 'user_api_a'])
})

test('a hanging original initialization can recover through another imported source', async () => {
  const { api, runtime } = musicFixture(() => ({ url: 'https://audio.example/initialized.mp3' }))
  runtime.lx.apiInitPromise[0] = new Promise(() => {})
  await assert.rejects(api.handleGetOnlineMusicUrl({ musicInfo: song('kw'), isRefresh: true, allowToggleSource: true, onToggleSource() {} }), /timed out/)
  const result = await api.tryUserDefinedSourceToggle({ musicInfo: song('kw'), isRefresh: true, maxRetry: 5, onToggleSource() {} })
  assert.equal(result.url, 'https://audio.example/initialized.mp3')
})

test('manual source selection during recovery is preserved', async () => {
  let fixture
  fixture = musicFixture(() => {
    fixture.settings.setting['common.apiSource'] = 'user_api_manual'
    return { url: 'https://audio.example/late.mp3' }
  })
  await assert.rejects(fixture.api.tryUserDefinedSourceToggle({ musicInfo: song('kw'), isRefresh: true, maxRetry: 5, onToggleSource() {} }))
  assert.equal(fixture.settings.setting['common.apiSource'], 'user_api_manual')
})

test('changing songs prevents a late fallback URL from being used', async () => {
  let current = true
  const { api, settings } = musicFixture(() => { current = false; return { url: 'https://audio.example/late.mp3' } })
  await assert.rejects(api.tryUserDefinedSourceToggle({ musicInfo: song('kw'), isRefresh: true, maxRetry: 5, shouldContinue: () => current, onToggleSource() {} }))
  assert.equal(settings.setting['common.apiSource'], 'user_api_a')
})

test('source timeout rejects a hung request and accepts successful requests', async () => {
  const { requestWithTimeout } = loader()('src/core/music/sourceRequest.ts')
  await assert.rejects(requestWithTimeout(() => new Promise(() => {}), 10), /timed out/)
  assert.equal(await requestWithTimeout(async () => 'ok', 100), 'ok')
})

test('cold-start cache cleanup is awaited once and tolerates individual failures', async () => {
  const calls = []
  let finish
  const wait = new Promise(resolve => { finish = resolve })
  const load = loader({
    '@/utils/nativeModules/cache': { clearAppCache: async () => { calls.push('app'); await wait }, clearStartupPlayerFiles: () => { calls.push('player'); throw new Error('Locked') } },
    '@/utils/data': { clearMusicUrl: async () => calls.push('urls') },
  })
  const { clearStartupPlaybackCache } = load('src/core/init/playbackCache.ts')
  const first = clearStartupPlaybackCache()
  assert.equal(clearStartupPlaybackCache(), first)
  await Promise.resolve()
  assert.deepEqual(calls, ['app', 'player', 'urls'])
  finish()
  await first
  await clearStartupPlaybackCache()
  assert.equal(calls.length, 3)
})

test('startup calls the real React Native promise wrapper with zero arguments', async () => {
  const { calls, CacheModule } = nativeCacheFixture()
  const load = loader({
    '@/utils/nativeModules/cache': { clearAppCache: CacheModule.clearAppCache, clearStartupPlayerFiles: async () => {} },
    '@/utils/data': { clearMusicUrl: async () => {} },
  })
  await load('src/core/init/playbackCache.ts').clearStartupPlaybackCache()
  assert.deepEqual(calls, [[]])
})

test('cache adapter never forwards promise callback arguments to the native bridge', async () => {
  const { calls, CacheModule } = nativeCacheFixture()
  const cache = loader({ 'react-native': { NativeModules: { CacheModule } }, '@/utils/fs': {} })('src/utils/nativeModules/cache.ts')
  await Promise.resolve('callback value').then(cache.clearAppCache)
  assert.deepEqual(calls, [[]])
})

test('startup file cleanup only removes reserved player caches', async () => {
  const removed = []
  const load = loader({
    'react-native': { NativeModules: {} },
    '@/utils/fs': { temporaryDirectoryPath: '/Caches', privateStorageDirectoryPath: '/Documents', existsFile: async () => true, readDir: async dir => [{ path: `${dir}/audio.mp3` }], unlink: async file => removed.push(file) },
  })
  await load('src/utils/nativeModules/cache.ts').clearStartupPlayerFiles()
  assert.deepEqual(removed, ['/Caches/TrackPlayer/audio.mp3', '/Documents/TrackPlayer/audio.mp3'])
})

test('URL acquisition recovery passes a string URL to the audio engine', async () => {
  const music = song('kw')
  const resources = []
  const runtime = { lx: { isPlayedStop: false, gettingUrlId: '' }, i18n: { t: key => key } }
  const settings = { setting: { 'player.failureStrategy': ['toggleSource', 'playNext'], 'player.enableAutoToggleSource': true, 'player.toggleSourceMaxRetry': 5 } }
  const state = { playMusicInfo: { musicInfo: music }, musicInfo: music, isPlay: false, progress: { nowPlayTime: 45 } }
  const load = loader({
    '@/store/player/state': state,
    '@/store/setting/state': settings,
    '@/core/music': { getMusicUrl: async () => { throw new Error('Source offline') } },
    '@/core/music/utils': { tryUserDefinedSourceToggle: async () => ({ url: 'https://audio.example/recovered.mp3', musicInfo: music }) },
    '@/plugins/player': { setResource: (...args) => resources.push(args) },
    '@/core/player/playStatus': { setStatusText() {} },
    '@/utils/tools': { debounceBackgroundTimer: fn => fn },
    '@/utils/message': { requestMsg: { cancelRequest: 'cancel', tooManyRequests: 'busy' } },
    'react-native-background-timer': { setTimeout, clearTimeout },
    './preload': { startPreload() {} },
    '@/utils/preloadLog': { preloadLog: quiet },
  }, runtime)
  load('src/core/player/player.ts').setMusicUrl(music, true)
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(resources.length, 1)
  assert.equal(resources[0][1], 'https://audio.example/recovered.mp3')
  assert.equal(resources[0][2], 45)
})
