import { useEffect, useState } from 'react'
import { apiError } from '../../api/apiError'
import { searchCatalog } from './catalogSearch.api'
import type { ApiMovie } from './movies.api'

type Result = { key: string; movies: ApiMovie[]; error: string }

export function useCatalogResults(title: string, year: string) {
  const [attempt, retry] = useState(0)
  const [result, setResult] = useState<Result | null>(null)
  const query = title.trim()
  const key = JSON.stringify([query, year, attempt])
  const invalid = year !== '' && !/^[1-9]\d{3}$/.test(year)

  useEffect(() => {
    if (invalid) return
    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      try {
        const movies = await searchCatalog(query, year ? Number(year) : undefined, controller.signal)
        if (!controller.signal.aborted) setResult({ key, movies, error: '' })
      } catch (e) {
        if (!controller.signal.aborted) setResult({ key, movies: [], error: apiError(e) })
      }
    }, query || year ? 250 : 0)
    return () => { window.clearTimeout(timer); controller.abort() }
  }, [query, year, key, invalid])

  const current = result?.key === key ? result : null
  return { movies: current?.movies ?? [], isLoading: !invalid && !current,
    error: current?.error ?? '', invalidYear: invalid, retryLoading: () => retry(n => n + 1) }
}
