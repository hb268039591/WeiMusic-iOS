import CookieManager from '@react-native-cookies/cookies'
import { updateSetting } from '@/core/common'

const ORIGIN = 'https://music.163.com'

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
