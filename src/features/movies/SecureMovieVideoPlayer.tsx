import { useEffect, useRef, useState, type SyntheticEvent } from 'react'
import { Link } from 'react-router'
import axios from 'axios'
import { useAppSelector } from '../../app/hooks'
import { apiError } from '../../api/apiError'
import { getVideoLink, levelName, type VideoLink } from '../subscription/subscription.api'

import { progress, remember } from './watchProgress'

type Props = { movieId: string; level: number; autoOpen?: boolean }
type State = 'idle' | 'loading' | 'login' | 'subscribe' | 'error' | VideoLink

export default function SecureMovieVideoPlayer(props: Props) {
  const account = useAppSelector(s => s.auth.session?.email)
  return <Player key={JSON.stringify([props.movieId, account, props.autoOpen, props.level])} {...props} account={account} />
}

function Player({ movieId, level, autoOpen, account }: Props & { account?: string }) {
  const paidGuest = level > 1 && !account
  const [request, setRequest] = useState(autoOpen && !paidGuest ? 1 : 0)
  const [state, setState] = useState<State>(paidGuest ? 'subscribe' : autoOpen ? 'loading' : 'idle')
  const [error, setError] = useState('')
  const [playing, setPlaying] = useState(false)
  const current = useRef<HTMLVideoElement>(null)
  const position = useRef<number | undefined>(undefined)
  const lastSave = useRef(0)
  const retried = useRef(false)
  const busy = useRef(false)

  useEffect(() => {
    if (!request) return
    const controller = new AbortController()
    getVideoLink(movieId, controller.signal).then(stream => {
      if (controller.signal.aborted) return
      busy.current = false
      setState(stream)
    }).catch(reason => {
      if (controller.signal.aborted) return
      busy.current = false
      const status = axios.isAxiosError(reason) ? reason.response?.status : undefined
      if (status === 401) setState('login')
      else if (level > 1 && (status === 402 || status === 403)) setState('subscribe')
      else {
        setError(status === 404 ? 'Відео ще не додано.' : apiError(reason))
        setState('error')
      }
    })
    return () => controller.abort()
  }, [request, movieId, level])

  function refresh() {
    if (busy.current) return
    busy.current = true
    const video = current.current
    if (video && video.currentTime > 0) position.current = video.currentTime
    setPlaying(false)
    setState('loading')
    setRequest(n => n + 1)
  }
  useEffect(() => {
    if (!playing || typeof state === 'string' || !state.expiresAt) return
    const remaining = state.expiresAt - Date.now()
    const timer = window.setTimeout(refresh, Math.min(2147483647, Math.max(0, remaining - Math.min(5000, remaining / 10))))
    return () => clearTimeout(timer)
  }, [playing, state])

  function mark(event: SyntheticEvent<HTMLVideoElement>) {
    const video = event.currentTarget
    if (busy.current) return
    if (event.type === 'timeupdate' && Date.now() - lastSave.current < 3000) return
    lastSave.current = Date.now()
    remember(movieId, video.currentTime, video.duration, account)
  }

  return <section aria-label="Перегляд фільму">
    <h2>Перегляд фільму</h2>
    {(state === 'idle' || state === 'error') && <>
      {state === 'error' && <p role="alert">{error}</p>}
      <button className="btn" onClick={() => { retried.current = false; refresh() }}>{state === 'idle' ? 'Дивитися' : 'Спробувати ще раз'}</button>
    </>}
    {state === 'loading' && <p role="status">Відкриваємо відео…</p>}
    {state === 'login' && <Link className="btn" to={'/login?next=' + encodeURIComponent('/movies/' + movieId + '?play=1')}>Увійти для перегляду</Link>}
    {state === 'subscribe' && <>
      <p>Потрібен тариф {levelName(level)}{level === 2 ? ' або Pro' : ''}.</p>
      <Link className="btn" to={'/subscription?film=' + encodeURIComponent(movieId) + '&level=' + level}>Оформити підписку</Link>{' '}
      {!account && <Link to={'/login?next=' + encodeURIComponent('/movies/' + movieId + '?play=1')}>Уже є підписка? Увійти</Link>}
    </>}
    {typeof state !== 'string' && <video ref={current} src={state.url} controls autoPlay playsInline preload="metadata"
      style={{ width: '100%', maxWidth: 960, background: '#000' }}
      onLoadedMetadata={e => {
        const v = e.currentTarget
        const saved = position.current ?? progress(account)[movieId]?.seconds
        if (saved && saved < v.duration) v.currentTime = saved
      }}
      onPlay={() => { if (state.expiresAt && Date.now() >= state.expiresAt) refresh(); else setPlaying(true) }}
      onPlaying={() => { if (autoOpen && request === 1) current.current?.scrollIntoView({ block: 'center' }) }}
      onPause={e => { setPlaying(false); mark(e) }}
      onSeeking={() => { if (state.expiresAt && Date.now() >= state.expiresAt) refresh() }}
      onTimeUpdate={mark} onSeeked={mark} onEnded={e => { setPlaying(false); mark(e) }}
      onError={() => {
        if (busy.current) return
        if (!retried.current) { retried.current = true; refresh(); return }
        setError('Не вдалося відтворити відео.')
        setState('error')
      }}
    />}
  </section>
}
