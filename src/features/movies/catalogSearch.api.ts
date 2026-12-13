import { apiClient } from '../../api/apiClient'
import { parseFilm, type ApiMovie } from './movies.api'

interface SearchResult {
  items: unknown[] | null
  totalCount: number
  page: number
  pageSize: number
  totalPages: number
}

export async function searchCatalog(title: string, year: number | undefined, signal: AbortSignal, range?: {from: number; to: number}, rating = 0): Promise<ApiMovie[]> {
  const films = new Map<string, ApiMovie>()
  for (let page = 1; ; page++) {
    signal.throwIfAborted()
    const { data } = await apiClient.get<SearchResult>('/api/FilmSearch', {
      params: { Title: title || undefined, YearFrom: year ?? (range?.from || undefined), YearTo: year ?? range?.to,
        MinRating: rating || undefined, Page: page, PageSize: 24 },
      signal,
    })
    if (!data || data.page !== page || !Number.isInteger(data.totalPages) || data.totalPages < 0 ||
        !(Array.isArray(data.items) || (data.items === null && data.totalCount === 0)))
      throw new Error('Сервер повернув невідомий формат результатів пошуку.')
    const before = films.size
    for (const row of data.items ?? []) {
      const film = parseFilm(row)
      if (year === undefined || film.year === year) films.set(film.id, film)
    }
    if (page >= data.totalPages) return [...films.values()]
    if (before === films.size) throw new Error('Не вдалося отримати наступну сторінку результатів.')
  }
}
