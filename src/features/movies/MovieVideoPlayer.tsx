import { useEffect, useState } from 'react'
import LegacyMovieVideoPlayer from './LegacyMovieVideoPlayer'
import SecureMovieVideoPlayer from './SecureMovieVideoPlayer'
import { serverHasRoute, SUBSCRIPTION_ROUTES } from '../subscription/subscription.api'

interface Props {
  movieId: string
  autoOpen?: boolean
  paid?: boolean
}

/**
 * Якщо сервер уже має захищений маршрут тимчасового посилання — користуємось ним.
 * Якщо ні — безкоштовні фільми відтворюються старим способом, платні не відкриваємо.
 */
export default function MovieVideoPlayer({ movieId, autoOpen = false, paid = false }: Props) {
  const [mode, setMode] = useState<'checking' | 'secure' | 'legacy'>('checking')

  useEffect(() => {
    let active = true
    serverHasRoute('get', SUBSCRIPTION_ROUTES.videoLink).then((exists) => {
      if (active) setMode(exists ? 'secure' : 'legacy')
    })
    return () => { active = false }
  }, [])

  if (mode === 'checking') return <p role="status">Готуємо плеєр…</p>

  if (mode === 'secure') return <SecureMovieVideoPlayer movieId={movieId} autoOpen={autoOpen} />

  if (paid) {
    return (
      <section aria-label="Перегляд фільму">
        <h2>Перегляд фільму</h2>
        <p>Перегляд платних фільмів стане доступний, щойно сервер підключить захищені посилання на відео.</p>
      </section>
    )
  }

  return <LegacyMovieVideoPlayer movieId={movieId} autoOpen={autoOpen} />
}
