import { useMemo } from 'react'
import { useSearchParams } from 'react-router'
import { useCatalogResults } from './useCatalogResults'

export type CatalogSort = 'popular' | 'new' | 'title' | 'year-asc'

export const PAGE_SIZE = 12

export const YEAR_RANGES = [
  { id: '2025-2026', label: '2025–2026', from: 2025, to: 2026 },
  { id: '2023-2024', label: '2023–2024', from: 2023, to: 2024 },
  { id: '2021-2022', label: '2021–2022', from: 2021, to: 2022 },
  { id: '2018-2020', label: '2018–2020', from: 2018, to: 2020 },
  { id: '2010-2017', label: '2010–2017', from: 2010, to: 2017 },
  { id: '2000-2009', label: '2000–2009', from: 2000, to: 2009 },
  { id: 'older', label: '1999 і раніше', from: 0, to: 1999 },
] as const

export const SORT_OPTIONS: { value: CatalogSort; label: string }[] = [
  { value: 'popular', label: 'За популярністю' },
  { value: 'new', label: 'Спочатку нові' },
  { value: 'year-asc', label: 'Спочатку старі' },
  { value: 'title', label: 'За назвою' },
]

function isSort(value: string | null): value is CatalogSort {
  return SORT_OPTIONS.some((option) => option.value === value)
}

export function useCatalog() {
  const [params, setParams] = useSearchParams()

  const query = params.get('q') ?? ''
  const exactYear = params.get('releaseYear') ?? ''
  const remote = useCatalogResults(query, exactYear)
  const { movies } = remote
  const sortParam = params.get('sort')
  const sort: CatalogSort = isSort(sortParam) ? sortParam : 'popular'
  const genre = params.get('genre') ?? ''
  const genres = [...new Set(movies.flatMap(m => m.genres))].sort((a,b) => a.localeCompare(b, 'uk'))
  const yearId = params.get('year') ?? ''
  const minRating = Math.min(10, Math.max(0, Number(params.get('min')) || 0))
  const requestedPage = Math.max(1, Math.floor(Number(params.get('page')) || 1))

  const result = useMemo(() => {
    const range = YEAR_RANGES.find((item) => item.id === yearId)

    const filtered = movies.filter((movie) => {
      if (genre && !movie.genres.includes(genre)) return false
      if (range && (movie.year < range.from || movie.year > range.to)) return false
      if (minRating > 0 && (movie.rating ?? 0) < minRating) return false
      return true
    })

    const sorted = [...filtered].sort((a, b) => {
      switch (sort) {
        case 'new': return b.year - a.year
        case 'year-asc': return a.year - b.year
        case 'title': return a.title.localeCompare(b.title, 'uk-UA')
        default: return (b.rating ?? 0) - (a.rating ?? 0)
      }
    })

    const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE))
    const page = Math.min(requestedPage, totalPages)

    return {
      total: sorted.length,
      totalPages,
      page,
      items: sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    }
  }, [movies, sort, genre, yearId, minRating, requestedPage])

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
    ...remote, ...result, exactYear,
    query,
    sort,
    yearId,
    minRating,
    genres, genre, setGenre: (value: string) => update({ genre: value }),
    hasFilters: Boolean(query || exactYear || genre || yearId || minRating > 0),
    setQuery: (value: string) => update({ q: value }),
    setSort: (value: CatalogSort) => update({ sort: value === 'popular' ? null : value }),
    setYear: (value: string) => update({ year: value, releaseYear: null }),
    setExactYear: (value: string) => update({ releaseYear: value, year: null }),
    setMinRating: (value: number) => update({ min: value > 0 ? String(value) : null }),
    setPage: (value: number) => update({ page: value > 1 ? String(value) : null }, true),
    reset: () => setParams({}, { replace: true }),
  }
}
