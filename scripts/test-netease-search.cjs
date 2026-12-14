const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const { test } = require('node:test')
const ts = require('typescript')

function fixture(responses) {
  const calls = []
  const source = fs.readFileSync(path.join(__dirname, '../src/utils/musicSdk/wy/musicSearch.js'), 'utf8')
  const compiled = ts.transpileModule(source, { fileName: 'musicSearch.js', reportDiagnostics: true, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } })
  assert.equal((compiled.diagnostics || []).filter(d => d.category === ts.DiagnosticCategory.Error).length, 0, 'Source must parse without errors')
  const code = compiled.outputText
  const module = { exports: {} }
  const mocks = {
    '../../request': { httpFetch: (url, options) => { calls.push({ url, options }); const body = responses.shift(); return { promise: body instanceof Error ? Promise.reject(body) : Promise.resolve({ body }) } } },
    '../../index': { sizeFormate: n => String(n), formatPlayTime: n => String(n) },
    './utils/index': { eapiRequest() { throw new Error('Shared request helper must remain unused for song search') } },
    './utils/crypto': { eapi: (url, data) => ({ url, data }) },
    '@/store/setting/state': { setting: {} },
    './musicDetail': {},
  }
  vm.runInNewContext(code, { module, exports: module.exports, require: id => { if (!(id in mocks)) throw new Error(id); return mocks[id] } })
  return { api: module.exports.default, calls }
}
const song = { id: 254574, name: '后来', ar: [{ name: '刘若英' }], al: { id: 25437, name: '我等你', picUrl: 'fixture.jpg' }, dt: 341400, h: { size: 123 }, fee: 0 }

test('song search uses the working dedicated route, correct keyword and pagination', async () => {
  const { api, calls } = fixture([{ code: 200, result: { songs: [song], songCount: 331 } }])
  const result = await api.search('后来', 2, 20)
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, 'https://interface.music.163.com/eapi/cloudsearch/pc')
  assert.equal(calls[0].options.form.url, '/api/cloudsearch/pc')
  assert.equal(calls[0].options.form.data.s, '后来')
  assert.equal(calls[0].options.form.data.type, 1)
  assert.equal(calls[0].options.form.data.offset, 20)
  assert.equal(result.limit, 20)
  assert.equal(result.allPage, 17)
  assert.equal(result.list[0].songmid, song.id)
  assert.equal(result.list[0].singer, '刘若英')
  assert.equal(result.list[0].meta.albumName, '我等你')
  assert.equal(result.list[0].meta._qualitys['320k'].size, '123')
})

test('legacy resources remain compatible and incomplete rows cannot break valid songs', async () => {
  const { api } = fixture([{ code: 200, data: { resources: [null, {}, { baseInfo: { simpleSongData: song } }, { id: 2, name: 'No metadata' }], totalCount: 2 } }])
  const result = await api.search('fixture')
  assert.equal(result.list.length, 2)
  assert.equal(result.list[1].singer, '')
  assert.equal(result.list[1].meta.albumName, '')
})

test('empty results succeed without retries', async () => {
  const { api, calls } = fixture([{ code: 200, result: { songCount: 0 } }])
  const result = await api.search('not found')
  assert.equal(result.list.length, 0)
  assert.equal(result.total, 0)
  assert.equal(calls.length, 1)
})

test('business errors and malformed results retry at most three times', async () => {
  const { api, calls } = fixture([{ code: 400 }, { code: 200, result: { songs: {} } }, new Error('offline')])
  await assert.rejects(api.search('fixture'), /offline/)
  assert.equal(calls.length, 3)
})

test('transient failure recovers without changing optional SerpApi behavior', async () => {
  const { api, calls } = fixture([new Error('temporary'), { code: 200, result: { songs: [song], songCount: 1 } }])
  const result = await api.search('fixture', 1, 30, 0, { enableSerpApi: true })
  assert.equal(result.list.length, 1)
  assert.equal(calls.length, 2)
})
