const key = (account: string | undefined) => 'astera.watch.v1:' + (account?.toLowerCase() || 'guest')
export type Position = { seconds: number; duration?: number; updated: number }
export function progress(account?: string): Record<string, Position> {
  try {
    const rows = JSON.parse(localStorage.getItem(key(account)) ?? '{}')
    if (!rows || typeof rows !== 'object' || Array.isArray(rows)) return {}
    return Object.fromEntries(Object.entries(rows).filter((entry): entry is [string, Position] => {
      const p = entry[1] as Partial<Position> | null
      return !!p && Number.isFinite(p.seconds) && Number(p.seconds) > 0 && Number.isFinite(p.updated)
    }))
  } catch { return {} }
}
export function remember(movieId: string, seconds: number, duration: number, account?: string) {
  if (!Number.isFinite(duration) || !Number.isFinite(seconds) || duration <= 0 || seconds < 0) return
  const rows = progress(account)
  if (seconds >= duration - Math.min(3, duration * 0.03) || seconds < 1) delete rows[movieId]
  else rows[movieId] = { seconds, duration, updated: Date.now() }
  try { localStorage.setItem(key(account), JSON.stringify(Object.fromEntries(Object.entries(rows).sort((a,b) => b[1].updated - a[1].updated).slice(0,60)))) } catch { return }
}
