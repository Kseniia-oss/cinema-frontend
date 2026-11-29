import { useMemo, useState } from 'react'
import type { ApiMovie } from './movies.api'

export type AdminSort =
  | 'title'
  | 'title-desc'
  | 'year-desc'
  | 'year-asc'
  | 'rating-desc'
  | 'added-desc'
  | 'added-asc'

export const ADMIN_PAGE_SIZE = 10

export const ADMIN_SORTS: { value: AdminSort; label: string }[] = [
  { value: 'title', label: 'Назва А–Я' },
  { value: 'title-desc', label: 'Назва Я–А' },
  { value: 'year-desc', label: 'Рік: спочатку нові' },
  { value: 'year-asc', label: 'Рік: спочатку старі' },
  { value: 'rating-desc', label: 'Рейтинг' },
  { value: 'added-desc', label: 'Додані нещодавно' },
  { value: 'added-asc', label: 'Додані давно' },
]

function time(value: string | null): number {
  return value ? Date.parse(value) : 0
}

function dayStart(value: string): number {
  return new Date(`${value}T00:00:00`).getTime()
}
function dayEnd(value: string): number {
  return new Date(`${value}T23:59:59.999`).getTime()
}

export function useAdminCatalog(movies: ApiMovie[]) {
  const [query, setQuery] = useState('')
  const [yearFrom, setYearFrom] = useState('')
  const [yearTo, setYearTo] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [sort, setSort] = useState<AdminSort>('title')
  const [requestedPage, setRequestedPage] = useState(1)

  const result = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('uk-UA')
    const from = yearFrom ? Number(yearFrom) : null
    const to = yearTo ? Number(yearTo) : null
    const addedFrom = dateFrom ? dayStart(dateFrom) : null
    const addedTo = dateTo ? dayEnd(dateTo) : null

    const filtered = movies.filter((movie) => {
      if (q && !movie.title.toLocaleLowerCase('uk-UA').includes(q)) return false
      if (from !== null && movie.year < from) return false
      if (to !== null && movie.year > to) return false
      if (addedFrom !== null || addedTo !== null) {

        if (!movie.createdAt) return false
        const added = Date.parse(movie.createdAt)
        if (addedFrom !== null && added < addedFrom) return false
        if (addedTo !== null && added > addedTo) return false
      }
      return true
    })

    filtered.sort((a, b) => {
      switch (sort) {
        case 'title-desc': return b.title.localeCompare(a.title, 'uk-UA')
        case 'year-desc': return b.year - a.year
        case 'year-asc': return a.year - b.year
        case 'rating-desc': return (b.rating ?? 0) - (a.rating ?? 0)
        case 'added-desc': return time(b.createdAt) - time(a.createdAt)
        case 'added-asc': return time(a.createdAt) - time(b.createdAt)
        default: return a.title.localeCompare(b.title, 'uk-UA')
      }
    })

    const totalPages = Math.max(1, Math.ceil(filtered.length / ADMIN_PAGE_SIZE))
    const page = Math.min(requestedPage, totalPages)
    return {
      total: filtered.length,
      totalPages,
      page,
      items: filtered.slice((page - 1) * ADMIN_PAGE_SIZE, page * ADMIN_PAGE_SIZE),
    }
  }, [movies, query, yearFrom, yearTo, dateFrom, dateTo, sort, requestedPage])

  const wrap = <T,>(setter: (value: T) => void) => (value: T) => {
    setter(value)
    setRequestedPage(1)
  }

  return {
    ...result,
    query, yearFrom, yearTo, dateFrom, dateTo, sort,

    hasAddedDates: movies.some((movie) => movie.createdAt !== null),
    hasFilters: Boolean(query || yearFrom || yearTo || dateFrom || dateTo),
    setQuery: wrap(setQuery),
    setYearFrom: wrap(setYearFrom),
    setYearTo: wrap(setYearTo),
    setDateFrom: wrap(setDateFrom),
    setDateTo: wrap(setDateTo),
    setSort: wrap(setSort),
    setPage: setRequestedPage,
    reset: () => { setQuery(''); setYearFrom(''); setYearTo(''); setDateFrom(''); setDateTo(''); setRequestedPage(1) },
  }
}
