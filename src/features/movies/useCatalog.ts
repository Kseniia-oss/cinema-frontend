import { useMemo } from 'react'
import { useLocation, useSearchParams } from 'react-router'
import { useCatalogResults } from './useCatalogResults'

export type CatalogSort = 'popular' | 'new' | 'title' | 'year-asc'

export const PAGE_SIZE = 16

export const YEAR_RANGES = [
  ...Array.from({ length: 18 }, (_, i) => {
    const to = 2026 - i * 2
    const from = to - 1
    return { id: from + '-' + to, label: from + '–' + to, from, to }
  }),
  { id: 'older', label: '1990 і раніше', from: 0, to: 1990 },
]

const genreNames = ['Анімації','Жахи','Детектив','Кримінал','Біографічний','Пригоди','Вестерн','Трилер','Фантастика','Документальний','Фентезі','Спортивний','Сімейний','Драми','Бойовик','Комедія','Історичний','Мелодрама']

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
  const {pathname} = useLocation()
  const sortParam = params.get('sort') ?? (pathname==='/new' ? 'new' : 'popular')
  const sort: CatalogSort = isSort(sortParam) ? sortParam : 'popular'
  const content = params.get('type') ?? ''
  const country = params.get('country') ?? ''
  const genre = (params.get('genre') ?? '').toLocaleLowerCase('uk')
  const yearId = params.get('year') ?? ''
  const minRating = Math.min(10, Math.max(0, Number(params.get('min')) || 0))
  const range = YEAR_RANGES.find(item => item.id === yearId)
  const remote = useCatalogResults(query, exactYear, range, minRating)
  const { movies } = remote
  const genres = [...new Set([...genreNames.map(g => g.toLocaleLowerCase('uk')), genre,
    ...movies.flatMap(m => m.genres.map(g=>g.trim().toLocaleLowerCase('uk')))].filter(Boolean))]
  const level = ['1', '2', '3'].includes(params.get('level') ?? '') ? params.get('level')! : ''
  const requestedPage = Math.max(1, Math.floor(Number(params.get('page')) || 1))

  const result = useMemo(() => {

    const filtered = movies.filter((movie) => {
      if (content && movie.contentType !== content) return false
      if (country && movie.country !== country) return false
      if (level && String(movie.subscriptionLevel) !== level) return false
      if (genre && !movie.genres.some(g => g.localeCompare(genre, 'uk', { sensitivity: 'base' }) === 0)) return false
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
  }, [movies, sort, level, content, country, genre, range, minRating, requestedPage])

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
    level, setLevel: (value: string) => update({ level: value }),
    content, setContent: (type: string) => update({ type }),
    countries: [...new Set([country,...movies.map(m => m.country || '')].filter(Boolean))],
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
