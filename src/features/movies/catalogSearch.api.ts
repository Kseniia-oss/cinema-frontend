import { apiClient } from '../../api/apiClient'
import { parseFilm, type ApiMovie } from './movies.api'

export type CatalogSort = 'popular' | 'new' | 'title' | 'year-asc' | 'genre' | 'country'
export const PAGE_SIZE = 16

const sorting = {
  genre: { SortBy: 4, Direction: 0 },
  country: { SortBy: 5, Direction: 0 },
  popular: { SortBy: 3, Direction: 1 },
  new: { SortBy: 2, Direction: 1 },
  'year-asc': { SortBy: 2, Direction: 0 },
  title: { SortBy: 0, Direction: 0 },
} satisfies Record<CatalogSort, { SortBy: number; Direction: number }>

interface SearchQuery {
  title: string
  country?: string
  genre?: string
  yearFrom?: number
  yearTo?: number
  minRating: number
  sort: CatalogSort
  page: number | null
}

interface SearchResult {
  items: unknown[] | null
  totalCount: number
  page: number
  pageSize: number
  totalPages: number
}

export interface CatalogResults {
  movies: ApiMovie[]
  total: number
  page: number
  totalPages: number
}

export async function searchCatalog(query: SearchQuery, signal: AbortSignal): Promise<CatalogResults> {
  const allPages = query.page === null
  const params = {
    Title: query.title || undefined,
    Country: query.country || undefined,
    Genre: query.genre || undefined,
    YearFrom: query.yearFrom,
    YearTo: query.yearTo,
    MinRating: query.minRating || undefined,
    ...sorting[query.sort],
    PageSize: allPages ? 100 : PAGE_SIZE,
  }
  const films = new Map<string, ApiMovie>()
  let page = query.page ?? 1
  while (true) {
    signal.throwIfAborted()
    const { data } = await apiClient.get<SearchResult>('/api/FilmSearch', {
      params: { ...params, Page: page }, signal,
    })
    if (!data || data.page !== page || !Number.isSafeInteger(data.totalPages) || data.totalPages < 0 ||
        !Number.isSafeInteger(data.totalCount) || data.totalCount < 0 ||
        !(Array.isArray(data.items) || (data.items === null && data.totalCount === 0)))
      throw new Error('Сервер повернув невідомий формат результатів пошуку.')
    const totalPages = Math.max(1, data.totalPages)
    if (!allPages && page > totalPages && data.totalCount) {
      page = totalPages
      continue
    }
    const before = films.size
    for (const row of data.items ?? []) {
      const film = parseFilm(row)
      films.set(film.id, film)
    }
    if (!allPages || page >= totalPages) {
      return { movies: [...films.values()], total: data.totalCount, page: Math.min(page, totalPages), totalPages }
    }
    if (before === films.size) throw new Error('Не вдалося отримати наступну сторінку результатів.')
    page++
  }
}
