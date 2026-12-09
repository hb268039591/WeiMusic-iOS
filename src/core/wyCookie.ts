import CookieManager from '@react-native-cookies/cookies'
import { updateSetting } from '@/core/common'

const ORIGIN = 'https://music.163.com'
const NETEASE_HOST = 'music.163.com'
const WEBKIT_COOKIE_READ_URLS = [ORIGIN, 'https://www.music.163.com']

const isCookieForNetease = (cookie: { domain?: string }) => {
  const domain = cookie.domain?.replace(/^\./, '').toLowerCase()
  return Boolean(domain && (NETEASE_HOST === domain || NETEASE_HOST.endsWith(`.${domain}`)))
}

const filterNeteaseCookies = <T extends Record<string, { domain?: string }>>(cookies: T): T =>
  Object.fromEntries(Object.entries(cookies).filter(([, cookie]) => isCookieForNetease(cookie))) as T

// CookieManager 6.2.1's iOS get(url, true) checks whether the hostname
// contains cookie.domain without stripping a leading dot. getAll(true) reads
// the same WKWebView store without that filter; retain a scoped fallback for
// platforms where getAll is unsupported.
export const getWyCookieFromWebKit = async () => {
  let cookies: Awaited<ReturnType<typeof CookieManager.get>> = {}
  let readSucceeded = false
  try {
    cookies = filterNeteaseCookies(await CookieManager.getAll(true))
    readSucceeded = true
  } catch {
    // getAll is iOS-only in this dependency; try URL-scoped reads below.
  }

  if (!cookies.MUSIC_U?.value) {
    const results = await Promise.all(WEBKIT_COOKIE_READ_URLS.map(async url => {
      try {
        return filterNeteaseCookies(await CookieManager.get(url, true))
      } catch {
        return null
      }
    }))
    const availableResults = results.filter((result): result is NonNullable<typeof result> => result !== null)
    if (availableResults.length === 0 && !readSucceeded) throw new Error('Unable to read NetEase WebKit cookies')
    cookies = Object.assign({}, cookies, ...availableResults)
  }

  const value = Object.values(cookies).map(cookie => `${cookie.name}=${cookie.value}`).join('; ')
  return { cookies, value }
}

// Update only changed NetEase cookies; preserve the login store's existing metadata.
export const saveWyCookie = async (cookie: string, isCurrent = () => true) => {
  if (!isCurrent()) return
  const value = cookie.trim()
  const pairs = new Map<string, string>()
  for (const pair of value.split(';')) {
    const separator = pair.indexOf('=')
    if (separator < 1) continue
    pairs.set(pair.slice(0, separator).trim(), pair.slice(separator + 1).trim())
  }
  const cookies = await CookieManager.get(ORIGIN, true)
  if (!isCurrent()) return
  for (const name of Object.keys(cookies)) {
    if (!isCurrent()) return
    if (!pairs.has(name)) await CookieManager.clearByName(ORIGIN, name, true)
  }
  for (const [name, cookieValue] of pairs) {
    if (!isCurrent()) return
    if (cookies[name]?.value === cookieValue) continue
    await CookieManager.set(ORIGIN, {
      domain: '.music.163.com',
      path: '/',
      ...cookies[name],
      name,
      value: cookieValue,
    }, true)
  }
  if (isCurrent()) updateSetting({ 'common.wy_cookie': value })
}
