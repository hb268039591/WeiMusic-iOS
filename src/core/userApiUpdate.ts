import { httpFetch } from '@/utils/request'
import { getUserApiScript, replaceUserApiScript } from '@/utils/data'
import { action, state } from '@/store/userApi'
import { validateUserApiSyntax } from '@/utils/nativeModules/userApi'

const pending = new Map<string, Promise<boolean>>()
const installed = new Map<string, string>()
let writes: Promise<unknown> = Promise.resolve()

export const validateUpdateAddress = (value: string): string => {
  // RN 0.73's built-in URL.protocol throws; URL.toString also rewrites URLs.
  // Validate the transport and authority without changing signed path/query bytes.
  const address = typeof value === 'string' ? value.trim() : ''
  if (/[\s\u0000-\u001F\u007F\\]/.test(address) || !/^https?:\/\/[^/?#@]+(?:[/?#]|$)/i.test(address)) {
    throw new Error('更新地址必须是 HTTP 或 HTTPS 脚本直链')
  }
  return address
}

export const validateSourceUpdate = async (body: unknown): Promise<string> => {
  if (typeof body !== 'string' || body.length > 9_000_000) throw new Error('更新内容为空或过大')
  const script = body.replace(/^\uFEFF/, '').trim()
  const header = /^\/\*[\s\S]+?\*\//.exec(script)?.[0]
  if (!header || !/^\s*\*\s*@name[^\S\r\n]+\S[^\r\n]*$/m.test(header) || !/^\s*\*\s*@version[^\S\r\n]+\S+/m.test(header)) {
    throw new Error('更新地址没有返回音源脚本，可能需要验证码或提供脚本直链')
  }
  // Source scripts run in native JavaScriptCore, not the app's JS runtime.
  await validateUserApiSyntax(script)
  return script
}

export const autoUpdateUserApi = (id: string, loadedVersion: string, updateUrl: string): Promise<boolean> => {
  if (pending.has(id)) return pending.get(id)!
  const operation = (async () => {
    const target = state.list.find(api => api.id === id)
    if (!target || target.version !== loadedVersion) return false
    const url = validateUpdateAddress(updateUrl)
    const previous = await getUserApiScript(id)
    const response = await httpFetch(url, { method: 'get', timeout: 20000, sensitive: true }).promise.catch(() => {
      throw new Error('下载更新失败，请检查网络或更新地址是否仍有效')
    })
    if (response.statusCode !== 200) throw new Error(`下载失败：HTTP ${response.statusCode}`)
    const script = await validateSourceUpdate(response.body)
    const header = /^\/\*[\s\S]+?\*\//.exec(script)![0]
    const nextVersion = /^\s*\*\s*@version[^\S\r\n]+([^\r\n]+)/m.exec(header)![1].trim()
    if (nextVersion === loadedVersion) return false
    const numeric = /^v?(\d+(?:\.\d+)*)$/i
    const currentNumeric = numeric.exec(loadedVersion)
    const nextNumeric = numeric.exec(nextVersion)
    if (currentNumeric && nextNumeric) {
      const currentParts = currentNumeric[1].split('.').map(Number)
      const nextParts = nextNumeric[1].split('.').map(Number)
      let newer = false
      for (let index = 0; index < Math.max(currentParts.length, nextParts.length); index++) {
        const difference = (nextParts[index] ?? 0) - (currentParts[index] ?? 0)
        if (difference < 0) return false
        if (difference > 0) { newer = true; break }
      }
      if (!newer) return false
    }
    if (script === previous.trim().replace(/^\uFEFF/, '') || installed.get(id) === script) return false
    const task = writes.then(async () => {
      if (!state.list.some(api => api.id === id && api.version === loadedVersion)) return false
      const list = await replaceUserApiScript(id, script, previous)
      action.setUserApiList(list)
      installed.set(id, script)
      return true
    })
    writes = task.catch(() => {})
    return task
  })().finally(() => { pending.delete(id) })
  pending.set(id, operation)
  return operation
}
