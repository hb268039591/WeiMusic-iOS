export const requestWithTimeout = async <T>(
  request: () => Promise<T>,
  timeoutMs = 8000
): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      Promise.resolve().then(request),
      new Promise<never>((resolve, reject) => {
        timer = setTimeout(() => reject(new Error('Source request timed out')), timeoutMs)
      }),
    ])
  } finally {
    if (timer !== undefined) clearTimeout(timer)
  }
}
