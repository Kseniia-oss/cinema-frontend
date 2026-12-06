import { useCallback, useEffect, useRef, useState } from 'react'
import type { SyntheticEvent } from 'react'
import { Link } from 'react-router'
import axios from 'axios'
import { useAppSelector } from '../../app/hooks'
import { progress, remember } from './watchProgress'
import { getVideoLink, type VideoLink } from '../subscription/subscription.api'

type Mode = 'idle' | 'loading' | 'ready' | 'failed'

const EXPIRY_MARGIN_MS = 30_000

function describeFailure(cause: unknown): { text: string; needsSubscription: boolean } {
  if (axios.isAxiosError(cause)) {
    const status = cause.response?.status
    if (status === 404) return { text: 'Відео для цього фільму ще не додано.', needsSubscription: false }
    if (status === 401) return { text: 'Щоб дивитися відео, потрібно увійти в акаунт.', needsSubscription: false }
    if (status === 402 || status === 403) return { text: 'Для перегляду потрібна активна підписка.', needsSubscription: true }
    if (!cause.response) return { text: 'Немає зв’язку із сервером. Перевір з’єднання й спробуй ще раз.', needsSubscription: false }
  }
  return { text: 'Не вдалося відкрити відео. Спробуй ще раз пізніше.', needsSubscription: false }
}

export default function SecureMovieVideoPlayer({ movieId, autoOpen = false }: { movieId: string; autoOpen?: boolean }) {
  const [mode, setMode] = useState<Mode>('idle')
  const [message, setMessage] = useState('')
  const [needsSubscription, setNeedsSubscription] = useState(false)
  const [link, setLink] = useState<VideoLink>()
  const video = useRef<HTMLVideoElement>(null)
  const resumeAt = useRef<number | null>(null)
  const requestId = useRef(0)

  const account = useAppSelector(s => s.auth.session?.email)
  const lastSave = useRef(0)

  function mark(e: SyntheticEvent<HTMLVideoElement>) {
    const v = e.currentTarget
    if (e.type === 'timeupdate' && Date.now() - lastSave.current < 3000) return
    lastSave.current = Date.now()
    if (Number.isFinite(v.duration)) remember(movieId, v.currentTime, v.duration, account)
  }

  function resume(e: SyntheticEvent<HTMLVideoElement>) {
    const v = e.currentTarget
    // після оновлення посилання продовжуємо з тієї ж секунди
    const saved = resumeAt.current ?? progress(account)[movieId]?.seconds
    resumeAt.current = null
    if (saved && Number.isFinite(v.duration) && saved < v.duration) v.currentTime = saved
  }

  const fetchLink = useCallback(async () => {
    const id = ++requestId.current
    setMode('loading')
    setMessage('')
    setNeedsSubscription(false)
    try {
      const next = await getVideoLink(movieId)
      if (id !== requestId.current) return
      setLink(next)
      setMode('ready')
    } catch (cause: unknown) {
      if (id !== requestId.current) return
      const failure = describeFailure(cause)
      setMessage(failure.text)
      setNeedsSubscription(failure.needsSubscription)
      setMode('failed')
    }
  }, [movieId])

  useEffect(() => {
    if (autoOpen) {
      const timer = setTimeout(() => void fetchLink(), 0)
      return () => clearTimeout(timer)
    }
  }, [autoOpen, fetchLink])

  useEffect(() => () => { requestId.current += 1 }, [])

  /** Посилання майже прострочилось → беремо нове й не губимо позицію. */
  function refreshKeepingPosition() {
    resumeAt.current = video.current?.currentTime ?? null
    void fetchLink()
  }

  function onPlay() {
    if (link?.expiresAt && link.expiresAt - Date.now() < EXPIRY_MARGIN_MS) refreshKeepingPosition()
  }

  return (
    <section aria-label="Перегляд фільму">
      <h2>Перегляд фільму</h2>

      {(mode === 'idle' || mode === 'failed') && (
        <>
          {mode === 'failed' && <p role="alert">{message}</p>}
          {mode === 'failed' && needsSubscription && (
            <p><Link to={`/subscription?film=${encodeURIComponent(movieId)}`} className="btn">Оформити підписку</Link></p>
          )}
          <button type="button" onClick={() => void fetchLink()}>
            {mode === 'failed' ? 'Спробувати ще раз' : 'Відкрити плеєр'}
          </button>
        </>
      )}

      {mode === 'loading' && <p role="status">Готуємо відео…</p>}

      {mode === 'ready' && link && (
        <video
          ref={video}
          key={link.url}
          src={link.url}
          onLoadedMetadata={resume}
          onTimeUpdate={mark}
          onPause={mark}
          onSeeked={mark}
          onEnded={mark}
          onPlay={onPlay}
          controls
          autoPlay
          playsInline
          preload="metadata"
          style={{ width: '100%', maxWidth: 960, background: '#000' }}
          onError={refreshKeepingPosition}
        />
      )}
    </section>
  )
}
