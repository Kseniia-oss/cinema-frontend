const KEY = import.meta.env.MODE === 'week-preview' ? 'astera.week29.favorites' : import.meta.env.MODE === 'catalog-preview' ? 'astera.preview.favorites' : 'cinema.favorites.guest'

export function readGuestFavorites(): string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    if (!Array.isArray(parsed)) return []

    return [
      ...new Set(
        parsed
          .filter((id): id is string | number => typeof id === 'string' || typeof id === 'number')
          .map(String)
          .filter(Boolean),
      ),
    ]
  } catch {
    return []
  }
}

export function writeGuestFavorites(ids: string[]): void {
  try {
    if (ids.length === 0) localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, JSON.stringify([...new Set(ids)]))
  } catch {
    return
  }
}
