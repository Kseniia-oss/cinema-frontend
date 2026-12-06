import { useEffect, useRef, useState } from 'react'
import type { SyntheticEvent } from 'react'
import { useAppSelector } from '../../app/hooks'
import { progress, remember } from './watchProgress'
import axios from 'axios'
import { apiClient } from '../../api/apiClient'

type Mode = 'idle' | 'direct' | 'loading-blob' | 'blob' | 'failed'

function describeFailure(cause: unknown): string {
  if (axios.isAxiosError(cause)) {
    const status = cause.response?.status
    if (status === 404) return 'Відео для цього фільму ще не додано.'
    if (status === 401) return 'Щоб дивитися відео, потрібно увійти в акаунт.'
    if (status === 403) return 'У тебе немає доступу до перегляду цього відео.'
    if (!cause.response) return 'Немає зв’язку із сервером. Перевір з’єднання й спробуй ще раз.'
  }
  return 'Не вдалося відкрити відео. Спробуй ще раз пізніше.'
}

export default function LegacyMovieVideoPlayer({ movieId, autoOpen = false }: { movieId: string; autoOpen?: boolean }) {
  const [mode, setMode] = useState<Mode>(autoOpen ? 'direct' : 'idle')
  const [message, setMessage] = useState('')
  const [blobUrl, setBlobUrl] = useState('')
  const controller = useRef<AbortController | null>(null)

  const account = useAppSelector(s => s.auth.session?.email)
  const lastSave = useRef(0)
  function mark(e: SyntheticEvent<HTMLVideoElement>) {
    const v = e.currentTarget
    if (e.type === 'timeupdate' && Date.now() - lastSave.current < 3000) return
    lastSave.current = Date.now()
    remember(movieId, v.currentTime, v.duration, account)
  }
  function resume(e: SyntheticEvent<HTMLVideoElement>) {
    const v = e.currentTarget, saved = progress(account)[movieId]?.seconds
    if (saved && Number.isFinite(v.duration) && saved < v.duration) v.currentTime = saved
  }
  const positionEvents = { onLoadedMetadata: resume, onTimeUpdate: mark, onPause: mark, onSeeked: mark, onEnded: mark }
  const directSrc = apiClient.getUri({ url: '/api/Video/GetFile', params: { id: movieId } })

  useEffect(() => {
    return () => {
      controller.current?.abort()
    }
  }, [])

  useEffect(() => {
    return () => {
      if (blobUrl) URL.revokeObjectURL(blobUrl)
    }
  }, [blobUrl])

  async function loadWithToken() {
    controller.current?.abort()
    const abort = new AbortController()
    controller.current = abort
    setMode('loading-blob')
    setMessage('')

    try {
      const { data } = await apiClient.get<Blob>('/api/Video/GetFile', {
        params: { id: movieId },
        responseType: 'blob',
        headers: { Accept: 'video/*, application/octet-stream' },
        signal: abort.signal,
        timeout: 0,
      })

      if (abort.signal.aborted) return
      if (!(data instanceof Blob) || data.size === 0 || (data.type && !/^(video\/|application\/octet-stream)/i.test(data.type))) {
        throw new Error('empty')
      }

      setBlobUrl(URL.createObjectURL(data))
      setMode('blob')
    } catch (cause: unknown) {
      if (abort.signal.aborted) return
      setMessage(describeFailure(cause))
      setMode('failed')
    }
  }

  function start() {
    setMessage('')
    setBlobUrl('')
    setMode('direct')
  }

  return (
    <section aria-label="Перегляд фільму">
      <h2>Перегляд фільму</h2>

      {(mode === 'idle' || mode === 'failed') && (
        <>
          {mode === 'failed' && <p role="alert">{message}</p>}
          <button type="button" onClick={start}>
            {mode === 'failed' ? 'Спробувати ще раз' : 'Відкрити плеєр'}
          </button>
        </>
      )}

      {mode === 'loading-blob' && <p role="status">Завантажуємо відео…</p>}

      {mode === 'direct' && (
        <video
          key="direct"
          src={directSrc}
          {...positionEvents}
          controls
          autoPlay
          playsInline
          preload="metadata"
          style={{ width: '100%', maxWidth: 960, background: '#000' }}
          onError={() => void loadWithToken()}
        />
      )}

      {mode === 'blob' && (
        <video
          key="blob"
          src={blobUrl}
          {...positionEvents}
          controls
          autoPlay
          playsInline
          style={{ width: '100%', maxWidth: 960, background: '#000' }}
          onError={() => {
            setMessage('Браузер не зміг відтворити цей відеофайл.')
            setMode('failed')
          }}
        />
      )}
    </section>
  )
}
