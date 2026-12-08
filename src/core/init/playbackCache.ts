import { clearAppCache, clearStartupPlayerFiles } from '@/utils/nativeModules/cache'
import { clearMusicUrl } from '@/utils/data'

// Cold start only: finish before player restoration creates or opens cache files.
let cleanup: Promise<void> | undefined
export const clearStartupPlaybackCache = (): Promise<void> => {
  cleanup ??= Promise.allSettled([
    Promise.resolve().then(() => clearAppCache()),
    Promise.resolve().then(() => clearStartupPlayerFiles()),
    Promise.resolve().then(async () => clearMusicUrl()),
  ]).then((results) => {
    for (const result of results) {
      if (result.status === 'rejected') console.warn('[Startup cache]', result.reason)
    }
  })
  return cleanup
}
