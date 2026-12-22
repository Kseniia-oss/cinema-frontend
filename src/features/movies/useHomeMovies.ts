import { useEffect, useState } from 'react'
import { apiError } from '../../api/apiError'
import axios from 'axios'
import { cachedMovies, getMovies, type ApiMovie } from './movies.api'

export function useHomeMovies(allowSnapshot = false) {
  const [notice, setNotice] = useState('')
  const [movies, setMovies] = useState<ApiMovie[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [requestNumber, setRequestNumber] = useState(0)

  useEffect(() => {
    let active = true

    async function loadMovies() {
      try {
        const data = await getMovies()

        if (active) {
          setMovies(data)
          setError('')
        }
      } catch (cause: unknown) {
        if (!active) return
        const cached = allowSnapshot && axios.isAxiosError(cause) && (!cause.response || cause.response.status >= 500) ? cachedMovies() : []
        if (cached.length) {
          setMovies(cached)
          setNotice('Не вдалося оновити каталог. Показано збережений список із цієї вкладки.')
        } else setError(apiError(cause))
      } finally {
        if (active) setIsLoading(false)
      }
    }

    void loadMovies()

    return () => {
      active = false
    }
  }, [requestNumber, allowSnapshot])

  const normalizedQuery = searchQuery.trim().toLocaleLowerCase('uk-UA')

  const filteredMovies = movies.filter((movie) =>
    movie.title.toLocaleLowerCase('uk-UA').includes(normalizedQuery),
  )

  function resetFilters() {
    setSearchQuery('')
  }

  function retryLoading() {
    setError('')
    setNotice('')
    setIsLoading(true)
    setRequestNumber((previous) => previous + 1)
  }

  return {
    movies,
    searchQuery,
    setSearchQuery,
    filteredMovies,
    notice,
    totalMovies: movies.length,
    isLoading,
    error,
    resetFilters,
    retryLoading,
  }
}
