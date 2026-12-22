import { useEffect, useState } from 'react'
import axios from 'axios'
import { apiError } from '../../api/apiError'
import { searchCatalog, type CatalogResults, type CatalogSort } from './catalogSearch.api'

type Result = CatalogResults & { key: string; error: string; unavailable?: boolean }
const empty: CatalogResults = { movies: [], total: 0, totalPages: 1, page: 1 }

export function useCatalogResults(title: string, year: string, range: {from: number; to: number} | undefined,
  minRating: number, sort: CatalogSort, page: number | null, country = '', genre = '') {
  const [attempt, retry] = useState(0)
  const [result, setResult] = useState<Result | null>(null)
  const query = title.trim()
  const invalid = year !== '' && !/^[1-9]\d{3}$/.test(year)
  const yearFrom = year ? Number(year) : range?.from || undefined
  const yearTo = year ? Number(year) : range?.to
  const key = JSON.stringify([country, genre, query, yearFrom, yearTo, minRating, sort, page, attempt])

  useEffect(() => {
    if (invalid) return
    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      try {
        const data = await searchCatalog({ country, genre, title: query, yearFrom, yearTo, minRating, sort, page }, controller.signal)
        if (!controller.signal.aborted) setResult({ key, ...data, error: '' })
      } catch (e) {
        if (!controller.signal.aborted) setResult({ key, ...empty, error: apiError(e), unavailable: axios.isAxiosError(e) && (!e.response || e.response.status >= 500) })
      }
    }, query || year ? 250 : 0)
    return () => { window.clearTimeout(timer); controller.abort() }
  }, [country, genre, query, year, yearFrom, yearTo, minRating, sort, page, key, invalid])

  const current = result?.key === key ? result : null
  return { ...(current ?? empty), isLoading: !invalid && !current,
    unavailable: current?.unavailable, error: current?.error ?? '', invalidYear: invalid, retryLoading: () => retry(n => n + 1) }
}
