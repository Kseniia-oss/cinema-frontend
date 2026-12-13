import { useEffect, useState } from 'react'
import logo from '../assets/astera-logo.svg'
import { mediaUrl } from '../features/movies/mediaUrl'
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
  hasPoster?: boolean
}

export default function MoviePoster({ movieId, title, hasPoster }: MoviePosterProps) {
  const [state, setState] = useState<PosterState>({ status: 'loading' })

  useEffect(() => {
    if (hasPoster === false) return
    const controller = new AbortController()
    let objectUrl: string | undefined

    async function load() {
      try {
        const url = await mediaUrl('Poster', movieId, controller.signal)
        if (controller.signal.aborted) return
        if (url) {
          setState({ status: 'ready', src: url })
          return
        }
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
  }, [movieId, hasPoster])

  if (hasPoster !== false && state.status === 'ready') {
    return (
      <img
        className="poster-img"
        src={state.src}
        alt={title ? `Постер: ${title}` : ''}
        onError={() => setState({ status: 'error' })}
      />
    )
  }

  return <div className="poster-fallback" aria-hidden="true"><img width="42%" src={logo} alt=""/></div>
}
