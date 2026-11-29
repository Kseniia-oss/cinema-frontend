import { useEffect, useState } from 'react'
import axios from 'axios'
import { apiClient } from '../api/apiClient'

type PosterState =
  | { status: 'loading' }
  | { status: 'ready'; src: string }
  | { status: 'empty' }
  | { status: 'error' }

interface MoviePosterProps {
  movieId: string
  title?: string
}

export default function MoviePoster({ movieId, title }: MoviePosterProps) {
  const [state, setState] = useState<PosterState>({ status: 'loading' })

  useEffect(() => {
    const controller = new AbortController()
    let objectUrl: string | undefined

    async function load() {
      try {
        const response = await apiClient.get<Blob>('/api/Poster/Get', {
          params: { id: movieId },
          responseType: 'blob',
          headers: { Accept: 'image/*, application/octet-stream' },
          signal: controller.signal,
        })
        if (controller.signal.aborted) return

        if (response.status === 204 || !response.data.size) {
          setState({ status: 'empty' })
          return
        }
        objectUrl = URL.createObjectURL(response.data)
        setState({ status: 'ready', src: objectUrl })
      } catch (error: unknown) {
        if (controller.signal.aborted) return
        setState(
          axios.isAxiosError(error) && error.response?.status === 404
            ? { status: 'empty' }
            : { status: 'error' },
        )
      }
    }

    void load()
    return () => {
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [movieId])

  if (state.status === 'ready') {
    return (
      <img
        className="poster-img"
        src={state.src}
        alt={title ? `Постер: ${title}` : ''}
        onError={() => setState({ status: 'error' })}
      />
    )
  }

  const label =
    state.status === 'loading'
      ? 'Завантажуємо постер…'
      : state.status === 'empty'
        ? 'Постера поки немає'
        : 'Не вдалося завантажити постер'

  return (
    <div className="poster-fallback" role={state.status === 'error' ? 'alert' : undefined}>
      <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
        <rect x="2" y="4" width="20" height="16" rx="3" />
        <path d="m10 8 6 4-6 4V8Z" />
      </svg>
      <span>{label}</span>
    </div>
  )
}
