import { useMemo } from 'react'
import { useLocation, useSearchParams } from 'react-router'
import { useHomeMovies } from './useHomeMovies'
import { useCatalogResults } from './useCatalogResults'
import { PAGE_SIZE, type CatalogSort } from './catalogSearch.api'

export type { CatalogSort } from './catalogSearch.api'

export const YEAR_RANGES = [
  ...Array.from({ length: 18 }, (_, i) => {
    const to = 2026 - i * 2
    const from = to - 1
    return { id: from + '-' + to, label: from + '–' + to, from, to }
  }),
  { id: 'older', label: '1990 і раніше', from: 0, to: 1990 },
]


export const SORT_OPTIONS: { value: CatalogSort; label: string }[] = [
  { value: 'popular', label: 'За популярністю' },
  { value: 'new', label: 'Спочатку нові' },
  { value: 'year-asc', label: 'Спочатку старі' },
  { value: 'genre', label: 'За жанром' },
  { value: 'country', label: 'За країною' },
  { value: 'title', label: 'За назвою' },
]

function isSort(value: string | null): value is CatalogSort {
  return SORT_OPTIONS.some((option) => option.value === value)
}

export function useCatalog() {
  const [params, setParams] = useSearchParams()

  const query = params.get('q') ?? ''
  const exactYear = params.get('releaseYear') ?? ''
  const {pathname} = useLocation()
  const sortParam = params.get('sort') ?? (pathname==='/new' ? 'new' : 'popular')
  const sort: CatalogSort = isSort(sortParam) ? sortParam : 'popular'
  const content = params.get('type') ?? ''
  const country = params.get('country') ?? ''
  const genre = (params.get('genre') ?? '').toLocaleLowerCase('uk')
  const yearId = params.get('year') ?? ''
  const minRating = Math.min(10, Math.max(0, Number(params.get('min')) || 0))
  const range = YEAR_RANGES.find(item => item.id === yearId)
  const level = params.get('level') ?? ''
  const requestedPage = Math.min(2147483647, Math.max(1, Math.floor(Number(params.get('page')) || 1)))
  const localFilters = Boolean(content || level || genre)
  const remote = useCatalogResults(query, exactYear, range, minRating, sort, localFilters ? null : requestedPage, country)
  const { movies, total, totalPages: serverPages, page: serverPage } = remote
  const all = useHomeMovies()
  const facets = all.movies.length ? all.movies : movies
  const genres = [...new Set([genre,
    ...facets.flatMap(m => m.genres.map(g=>g.trim().toLocaleLowerCase('uk')))].filter(Boolean))]
  const result = useMemo(() => {
    if (!localFilters) return { items: movies, total, totalPages: serverPages, page: serverPage }
    const filtered = movies.filter((movie) => {
      if (content && movie.contentType !== content) return false
      if (country && movie.country !== country) return false
      if (level && (movie.subscriptionLevel ? String(movie.subscriptionLevel) : movie.planId) !== level) return false
      if (genre && !movie.genres.some(g => g.localeCompare(genre, 'uk', { sensitivity: 'base' }) === 0)) return false
      return true
    })

    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
    const page = Math.min(requestedPage, totalPages)

    return {
      total: filtered.length,
      totalPages,
      page,
      items: filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    }
  }, [movies, total, serverPages, serverPage, localFilters, level, content, country, genre, requestedPage])

  function update(changes: Record<string, string | null>, keepPage = false) {
    const next = new URLSearchParams(window.location.search)
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    if (!keepPage) next.delete('page')
    setParams(next, { replace: true })
  }

  return {
    ...remote, ...result, exactYear, facetsError: all.error, retryFacets: all.retryLoading,
    query,
    sort,
    yearId,
    minRating,
    plans: [...new Map(facets.filter(m => !m.subscriptionLevel && m.planId && m.planTitle).map(m => [m.planId!, m.planTitle!]))],
    level, setLevel: (value: string) => update({ level: value }),
    content, setContent: (type: string) => update({ type }),
    countries: [...new Set([country,...facets.map(m => m.country || '')].filter(Boolean))],
    country, setCountry: (value: string) => update({ country: value }),
    genres, genre, setGenre: (value: string) => update({ genre: value }),
    hasFilters: Boolean(content || country || level || query || exactYear || genre || yearId || minRating > 0 || sort !== 'popular'),
    setQuery: (value: string) => update({ q: value }),
    setSort: (value: CatalogSort) => update({ sort: value }),
    setYear: (value: string) => update({ year: value, releaseYear: null }),
    setExactYear: (value: string) => update({ releaseYear: value, year: null }),
    setMinRating: (value: number) => update({ min: value > 0 ? String(value) : null }),
    setPage: (value: number) => update({ page: value > 1 ? String(value) : null }, true),
    reset: () => setParams({}, { replace: true }),
  }
}
