import { NativeEventEmitter, NativeModules } from 'react-native'

const { UserApiModule } = NativeModules

export const validateUserApiSyntax = async (script: string): Promise<void> => {
  if (typeof UserApiModule?.validateScriptSyntax !== 'function') {
    throw new Error('当前安装包缺少脚本校验接口，请安装重新构建的版本')
  }
  const result = await UserApiModule.validateScriptSyntax(script) as { valid: boolean; message?: string; line?: number }
  if (!result.valid) {
    const location = result.line ? `（第 ${result.line} 行）` : ''
    throw new Error(`脚本校验失败${location}：${result.message || '无详细信息'}`)
  }
}

// UserApiModule 在 iOS/Android 均有原生实现（iOS 用 JSContext 运行自定义 API 脚本）。
// 仅当原生模块缺失时安全降级，避免调用 undefined。
let loadScriptInfo: LX.UserApi.UserApiInfo | null = null
export const getLoadedUserApiInfo = () => loadScriptInfo ? { ...loadScriptInfo } : null
export const loadScript = (info: LX.UserApi.UserApiInfo & { script: string }) => {
  loadScriptInfo = info
  if (!UserApiModule) return
  UserApiModule.loadScript({
    id: info.id,
    name: info.name,
    description: info.description,
    version: info.version ?? '',
    author: info.author ?? '',
    homepage: info.homepage ?? '',
    script: info.script,
  })
}

export interface SendResponseParams {
  requestKey: string
  error: string | null
  response: {
    statusCode: number
    statusMessage: string
    headers: Record<string, string>
    body: any
  } | null
}
export interface SendActions {
  request: LX.UserApi.UserApiRequestParams
  response: SendResponseParams
}
export const sendAction = <T extends keyof SendActions>(action: T, data: SendActions[T]) => {
  if (!UserApiModule) return
  UserApiModule.sendAction(action, JSON.stringify(data))
}

// export const clearAppCache = CacheModule.clearAppCache as () => Promise<void>

export interface InitParams {
  status: boolean
  errorMessage: string
  info: LX.UserApi.UserApiInfo
}

export interface ResponseParams {
  status: boolean
  errorMessage?: string
  requestKey: string
  result: any
}
export interface UpdateInfoParams {
  name: string
  log: string
  updateUrl: string
}
export interface RequestParams {
  requestKey: string
  url: string
  options: {
    method: string
    data: any
    timeout: number
    headers: any
    binary: boolean
  }
}
export type CancelRequestParams = string

export interface Actions {
  init: InitParams
  request: RequestParams
  cancelRequest: CancelRequestParams
  response: ResponseParams
  showUpdateAlert: UpdateInfoParams
  log: string
}
export type ActionsEvent = { [K in keyof Actions]: { action: K; data: Actions[K] } }[keyof Actions]

export const onScriptAction = (handler: (event: ActionsEvent) => void): (() => void) => {
  if (!UserApiModule) return () => {}
  const eventEmitter = new NativeEventEmitter(UserApiModule)
  const eventListener = eventEmitter.addListener('api-action', (event) => {
    if (event.data) event.data = JSON.parse(event.data as string)
    if (event.action == 'init') {
      if (event.data.info) event.data.info = { ...loadScriptInfo, ...event.data.info }
      else event.data.info = { ...loadScriptInfo }
    } else if (event.action == 'showUpdateAlert') {
      if (!loadScriptInfo?.allowShowUpdateAlert) return
    }
    handler(event as ActionsEvent)
  })

  return () => {
    eventListener.remove()
  }
}

export const destroy = () => {
  if (!UserApiModule) return
  UserApiModule.destroy()
}
