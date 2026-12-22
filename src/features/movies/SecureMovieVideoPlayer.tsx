import { logAction } from '../activity'
import VideoControls from './VideoControls'
import { useEffect, useRef, useState, type SyntheticEvent } from 'react'
import { Link } from 'react-router'
import axios from 'axios'
import { useAppSelector } from '../../app/hooks'
import { apiError } from '../../api/apiError'
import { getVideoLink, levelName, type VideoLink } from '../subscription/subscription.api'

import { readTimecode, saveTimecode } from './timecode'
import { progress, remember } from './watchProgress'

type Props = { movieId: string; level: number; autoOpen?: boolean }
type State = 'idle' | 'loading' | 'login' | 'subscribe' | 'error' | VideoLink

export default function SecureMovieVideoPlayer(props: Props) {
  const account = useAppSelector(s => s.auth.session?.email)
  return <Player key={JSON.stringify([props.movieId, account, props.autoOpen, props.level])} {...props} account={account} />
}

function Player({ movieId, level, autoOpen, account }: Props & { account?: string }) {
  const guest = !account
  const [request, setRequest] = useState(autoOpen && !guest ? 1 : 0)
  const [state, setState] = useState<State>(guest ? 'login' : autoOpen ? 'loading' : 'idle')
  const [error, setError] = useState('')
  const [playing, setPlaying] = useState(false)
  const [progressError, setProgressError] = useState('')
  const lastWrite = useRef<number | undefined>(undefined)
  const current = useRef<HTMLVideoElement>(null)
  const position = useRef<number | undefined>(undefined)
  const lastSave = useRef(0)
  const clock = useRef(0)
  const elapsed = useRef(0)
  function track(video: HTMLVideoElement, flush = false) {
    const now = video.currentTime
    const delta = now - clock.current
    if (!video.seeking && delta > 0 && delta < 2) elapsed.current += delta
    clock.current = now
    if ((flush || elapsed.current >= 10) && elapsed.current > 0) {
      logAction(account, 'watch', movieId, elapsed.current)
      elapsed.current = 0
    }
  }
  const retried = useRef(false)
  const busy = useRef(false)

  useEffect(() => {
    if (!request) return
    const controller = new AbortController()
    const resume = account && position.current === undefined
      ? readTimecode(account, movieId, controller.signal).catch(() => {
          if (!controller.signal.aborted) setProgressError('Не вдалося відновити позицію із сервера.')
          return progress(account)[movieId]?.seconds ?? 0
        })
      : Promise.resolve(position.current)
    Promise.all([getVideoLink(movieId, controller.signal), resume]).then(([stream, saved]) => {
      if (!controller.signal.aborted) position.current = saved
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
  }, [request, movieId, level, account])

  function refresh() {
    if (busy.current) return
    busy.current = true
    const video = current.current
    if (video && video.readyState >= 1) position.current = video.currentTime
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
    if (busy.current || !account || !Number.isFinite(video.duration) || video.duration <= 0) return
    if (event.type === 'timeupdate' && (video.currentTime < 1 || Date.now() - lastSave.current < 15000)) return
    lastSave.current = Date.now()
    const seconds = video.ended || video.currentTime >= video.duration - Math.min(3, video.duration * 0.03)
      ? 0 : video.currentTime
    if (seconds === lastWrite.current || (seconds === 0 && !position.current && !lastWrite.current)) return
    remember(movieId, seconds, video.duration, account)
    lastWrite.current = seconds
    saveTimecode(account, movieId, seconds).then(() => setProgressError('')).catch(() => {
      if (lastWrite.current === seconds) lastWrite.current = undefined
      setProgressError('Не вдалося зберегти позицію на сервері. Повторимо під час перегляду.')
    })
  }

  return <section aria-label="Перегляд фільму">
    <h2>Перегляд фільму</h2>
    {progressError && <p role="alert">{progressError}</p>}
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
    {typeof state !== 'string' && <div className="video-stage"><video ref={current} src={state.url} controls autoPlay playsInline preload="metadata"
      style={{ width: '100%', maxWidth: 960, background: '#000' }}
      onLoadedMetadata={e => {
        const v = e.currentTarget
        const saved = position.current
        if (saved && saved < v.duration) {
          lastWrite.current = saved
          v.currentTime = saved
        }
      }}
      onPlay={() => { if (state.expiresAt && Date.now() >= state.expiresAt) refresh(); else setPlaying(true) }}
      onPause={e => { track(e.currentTarget, true); setPlaying(false); mark(e) }}
      onSeeking={() => { if (state.expiresAt && Date.now() >= state.expiresAt) refresh() }}
      onTimeUpdate={e => { track(e.currentTarget); mark(e) }}
      onSeeked={e => { clock.current = e.currentTarget.currentTime; mark(e) }}
      onEnded={e => { track(e.currentTarget, true); logAction(account, 'completed', movieId); setPlaying(false); mark(e) }}
      onError={() => {
        if (busy.current) return
        if (!retried.current) { retried.current = true; refresh(); return }
        setError('Не вдалося відтворити відео.')
        setState('error')
      }}
    /><VideoControls media={current}/></div>}
  </section>
}
