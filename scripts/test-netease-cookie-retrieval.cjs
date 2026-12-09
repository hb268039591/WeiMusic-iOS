const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')
const { test } = require('node:test')

const root = path.resolve(__dirname, '..')

function loadCookieHelper(cookieManager) {
  const source = path.join(root, 'src/core/wyCookie.ts')
  const code = ts.transpileModule(fs.readFileSync(source, 'utf8'), {
    fileName: source,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText
  const exports = {}
  const requireMock = id => {
    if (id === '@react-native-cookies/cookies') return { __esModule: true, default: cookieManager }
    if (id === '@/core/common') return { updateSetting() {} }
    throw new Error(`Unexpected dependency in cookie retrieval fixture: ${id}`)
  }
  vm.runInNewContext(code, { exports, module: { exports }, require: requireMock }, { filename: source })
  return exports
}

test('NetEase retrieval reads the full WebKit store and excludes unrelated domains', async () => {
  const allCalls = []
  const storedCookies = {
    MUSIC_U: { name: 'MUSIC_U', value: 'fixture-token', domain: '.music.163.com', path: '/' },
    __csrf: { name: '__csrf', value: 'fixture-csrf', domain: '.163.com', path: '/' },
    QQ_COOKIE: { name: 'QQ_COOKIE', value: 'fixture-unrelated', domain: '.qq.com', path: '/' },
  }
  const cookieManager = {
    get: async (url, useWebKit) => {
      throw new Error(`Unexpected URL-scoped read: ${url} ${useWebKit}`)
    },
    getAll: async useWebKit => {
      allCalls.push(useWebKit)
      return storedCookies
    },
  }
  const { getWyCookieFromWebKit } = loadCookieHelper(cookieManager)

  const result = await getWyCookieFromWebKit()

  assert.deepEqual(allCalls, [true])
  assert.equal(result.cookies.MUSIC_U.value, 'fixture-token')
  assert.equal(result.cookies.__csrf.value, 'fixture-csrf')
  assert.equal(result.cookies.QQ_COOKIE, undefined)
  assert.match(result.value, /MUSIC_U=fixture-token/)
  assert.doesNotMatch(result.value, /QQ_COOKIE/)
})

test('NetEase retrieval falls back to a matching subdomain when getAll is unsupported', async () => {
  const calls = []
  const storedCookies = {
    MUSIC_U: { name: 'MUSIC_U', value: 'fixture-token', domain: '.music.163.com', path: '/' },
    __csrf: { name: '__csrf', value: 'fixture-csrf', domain: '.163.com', path: '/' },
    WWW_ONLY: { name: 'WWW_ONLY', value: 'fixture-unrelated', domain: '.www.music.163.com', path: '/' },
  }
  const cookieManager = {
    getAll: async () => { throw new Error('iOS-only method') },
    get: async (url, useWebKit) => {
      calls.push({ url, useWebKit })
      const host = new URL(url).hostname
      // Mirror CookieManager 6.2.1's hostname/domain substring filter.
      return Object.fromEntries(Object.entries(storedCookies).filter(([, cookie]) => host.includes(cookie.domain) || cookie.domain === host))
    },
  }
  const { getWyCookieFromWebKit } = loadCookieHelper(cookieManager)

  const result = await getWyCookieFromWebKit()

  assert.deepEqual(calls, [
    { url: 'https://music.163.com', useWebKit: true },
    { url: 'https://www.music.163.com', useWebKit: true },
  ])
  assert.equal(result.cookies.MUSIC_U.value, 'fixture-token')
  assert.equal(result.cookies.__csrf.value, 'fixture-csrf')
  assert.equal(result.cookies.WWW_ONLY, undefined)
  assert.match(result.value, /MUSIC_U=fixture-token/)
})
