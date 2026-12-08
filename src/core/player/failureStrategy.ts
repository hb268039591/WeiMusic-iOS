export type FailureStrategy = 'togglePlatform' | 'lowerQuality' | 'toggleSource' | 'playNext'

const defaults: FailureStrategy[] = ['lowerQuality', 'togglePlatform', 'toggleSource', 'playNext']

export const getFailureStrategies = (configured?: readonly string[]): FailureStrategy[] => {
  const strategies = configured?.length ? configured : defaults
  const recovery = strategies.filter((item): item is FailureStrategy =>
    item !== 'playNext' && defaults.includes(item as FailureStrategy)
  )
  // Old installations stored playNext before toggleSource, making it unreachable.
  return [...new Set(recovery), ...(strategies.includes('playNext') ? ['playNext' as const] : [])]
}
