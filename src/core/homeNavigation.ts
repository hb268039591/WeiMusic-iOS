const listeners = new Set<() => void>()
export const resetRecommendation = () => { for (const listener of listeners) listener() }
export const subscribeRecommendationReset = (listener: () => void) => {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
