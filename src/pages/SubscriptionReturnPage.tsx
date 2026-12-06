import { useEffect, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { useAppSelector } from '../app/hooks'
import { getSubscription, readReturnFilm, rememberReturnFilm } from '../features/subscription/subscription.api'
import { formatDate } from '../features/subscription/useSubscription'
import './SubscriptionPage.css'

const POLL_MS = 2000
const POLL_LIMIT = 15 // ≈ 30 секунд чекаємо підтвердження від сервера

type Phase = 'pending' | 'confirmed' | 'timeout' | 'error'

export default function SubscriptionReturnPage() {
  const cancelled = useLocation().pathname.endsWith('/cancel')
  const [params] = useSearchParams()
  const sessionId = params.get('session_id')
  const loggedIn = useAppSelector((s) => Boolean(s.auth.session))
  const [phase, setPhase] = useState<Phase>('pending')
  const [paidUntil, setPaidUntil] = useState<string | null>(null)
  const [round, setRound] = useState(0)
  const filmId = readReturnFilm()

  useEffect(() => {
    if (cancelled || !loggedIn || !sessionId) return
    let active = true
    let tries = 0
    let timer: ReturnType<typeof setTimeout>

    async function check() {
      try {
        const subscription = await getSubscription()
        if (!active) return
        if (subscription.hasAccess) {
          setPaidUntil(subscription.paidUntil)
          setPhase('confirmed')
          return
        }
      } catch {
        if (!active) return
        setPhase('error')
        return
      }
      tries += 1
      if (tries >= POLL_LIMIT) setPhase('timeout')
      else timer = setTimeout(check, POLL_MS)
    }

    void check()
    return () => { active = false; clearTimeout(timer) }
  }, [cancelled, loggedIn, sessionId, round])

  function retry() {
    setPhase('pending')
    setRound((n) => n + 1)
  }

  const back = filmId ? `/movies/${encodeURIComponent(filmId)}` : '/catalog'

  if (cancelled) {
    return (
      <section className="subscription-page">
        <div className="state-box subscription-result" role="status">
          <h1>Оплату скасовано</h1>
          <p>Гроші не списано. Ти можеш повернутися до оформлення, коли буде зручно.</p>
          <div className="subscription-actions">
            <Link to="/subscription" className="btn">Спробувати ще раз</Link>
            <Link to={back} className="btn btn--glass">{filmId ? 'До фільму' : 'До каталогу'}</Link>
          </div>
        </div>
      </section>
    )
  }

  if (!loggedIn || !sessionId) {
    return (
      <section className="subscription-page">
        <div className="state-box subscription-result">
          <h1>{loggedIn ? 'Немає даних про оплату' : 'Потрібно увійти'}</h1>
          <p>{loggedIn ? 'Відкрий профіль, щоб побачити стан підписки.' : 'Увійди в акаунт, щоб перевірити стан підписки.'}</p>
          <Link to={loggedIn ? '/profile' : '/login'} className="btn">{loggedIn ? 'До профілю' : 'Увійти'}</Link>
        </div>
      </section>
    )
  }

  return (
    <section className="subscription-page">
      {phase === 'pending' && (
        <div className="state-box subscription-result" role="status" aria-live="polite">
          <span className="subscription-spinner" aria-hidden="true" />
          <h1>Підтверджуємо оплату…</h1>
          <p>Це займає кілька секунд. Не закривай сторінку.</p>
        </div>
      )}

      {phase === 'confirmed' && (
        <div className="state-box subscription-result" role="status">
          <h1>Підписку активовано 🎉</h1>
          <p>Доступ відкрито до {formatDate(paidUntil)}</p>
          <div className="subscription-actions">
            <Link to={back} className="btn" onClick={() => rememberReturnFilm(null)}>
              {filmId ? 'Повернутися до фільму' : 'До каталогу'}
            </Link>
            <Link to="/profile" className="btn btn--glass">Моя підписка</Link>
          </div>
        </div>
      )}

      {(phase === 'timeout' || phase === 'error') && (
        <div className="state-box subscription-result" role="alert">
          <h1>{phase === 'timeout' ? 'Оплату ще не підтверджено' : 'Не вдалося перевірити оплату'}</h1>
          <p>
            {phase === 'timeout'
              ? 'Платіж може обробляватися трохи довше. Якщо гроші списано, доступ зʼявиться автоматично.'
              : 'Сервер не відповів. Спробуй перевірити ще раз.'}
          </p>
          <div className="subscription-actions">
            <button type="button" className="btn" onClick={retry}>Перевірити ще раз</button>
            <Link to="/profile" className="btn btn--glass">До профілю</Link>
          </div>
        </div>
      )}
    </section>
  )
}
