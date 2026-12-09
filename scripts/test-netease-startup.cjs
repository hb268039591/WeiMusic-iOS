const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')
const { test } = require('node:test')

const root = path.resolve(__dirname, '..')

function loadDataInit(mocks) {
  const source = path.join(root, 'src/core/init/dataInit.ts')
  const code = ts.transpileModule(fs.readFileSync(source, 'utf8'), {
    fileName: source,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText
  const exports = {}
  const requireMock = id => {
    if (Object.hasOwn(mocks, id)) return mocks[id]
    throw new Error(`Unexpected dependency in startup regression fixture: ${id}`)
  }
  vm.runInNewContext(code, { exports, module: { exports }, require: requireMock, console }, { filename: source })
  return exports.default
}

test('a failed NetEase liked-song request during startup is logged, not unhandled', async () => {
  const logs = []
  const unhandled = []
  const unhandledListener = reason => unhandled.push(reason)
  process.on('unhandledRejection', unhandledListener)
  try {
    const init = loadDataInit({
      '@/utils/musicSdk': { init: () => Promise.resolve() },
      '@/core/list': { getUserLists: async () => [], setUserList() {} },
      '../common': { setNavActiveId() {} },
      '@/utils/bootLog': { bootLog: message => logs.push(message) },
      '@/core/dislikeList': { getDislikeInfo: async () => [], setDislikeInfo() {} },
      '@/utils/fs': { unlink: async () => {} },
      '@/utils/tools': { TEMP_FILE_PATH: 'temp' },
      '@/utils/musicSdk/wy/user': { __esModule: true, default: {
        getUid: async () => '123',
        getLikedSongList: async () => { throw new Error('temporary network failure') },
        getAllSublist: async () => [],
        getAllSubAlbumList: async () => [],
        getUserPlaylists: async () => [],
      } },
      '@/utils/musicSdk/tx/user': { __esModule: true, default: {} },
      '@/utils/musicSdk/kg/utils/api': { getUserPlaylists: async () => ({ success: true, data: null }) },
      '@/store/user/action.ts': {
        setWyFollowedArtists() {}, setWyLikedSongs() {}, setWySubscribedAlbums() {},
        setWySubscribedPlaylists() {}, setWyUid() {}, setTxLikedSongs() {},
        setTxSubscribedPlaylists() {}, setKgSubscribedPlaylists() {}, setKgLikedSongs() {},
      },
      '@/utils/data/download.ts': { getDownloadTasks: async () => [] },
      '@/utils/data': { cleanOneDriveDirtyData: async () => {} },
      '@/store/download/action': { __esModule: true, default: { setTasks() {} } },
    })

    await init({ 'common.wy_cookie': 'MUSIC_U=test-cookie' })
    await new Promise(resolve => setTimeout(resolve, 20))
    assert.ok(logs.some(message => message.includes('Wy like list init failed: temporary network failure')))
    assert.deepEqual(unhandled, [])
  } finally {
    process.off('unhandledRejection', unhandledListener)
  }
})
