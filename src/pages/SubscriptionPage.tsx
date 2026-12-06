import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { apiError } from '../api/apiError'
import {
  levelName,
  PLAN_PRICE_LABELS,
  rememberReturnFilm,
  startCheckout,
} from '../features/subscription/subscription.api'
import { formatDate, useSubscription } from '../features/subscription/useSubscription'
import './SubscriptionPage.css'

const PLANS = [
  { level: 2, perks: ['Фільми рівня Standard', 'Перемотування без очікування завантаження', 'Скасування будь-коли — доступ до кінця періоду'] },
  { level: 3, perks: ['Усе зі Standard', 'Ексклюзивні фільми рівня Pro', 'Скасування будь-коли — доступ до кінця періоду'] },
]

export default function SubscriptionPage() {
  const [params] = useSearchParams()
  const filmId = params.get('film')
  const wanted = Number(params.get('level'))
  const { loggedIn, loading, subscription, error: loadError } = useSubscription()
  const [busyLevel, setBusyLevel] = useState<number | null>(null)
  const [error, setError] = useState('')

  async function handleCheckout(level: number) {
    if (busyLevel !== null) return // захист від повторного натискання
    setBusyLevel(level)
    setError('')
    rememberReturnFilm(filmId)
    try {
      window.location.assign(await startCheckout(level))
    } catch (cause: unknown) {
      setError(apiError(cause))
      setBusyLevel(null)
    }
  }

  const alreadyActive = subscription.hasAccess

  return (
    <section className="subscription-page">
      <header className="subscription-hero">
        <p className="admin-eyebrow">Astera</p>
        <h1>Дивись більше з підпискою</h1>
        <p>Оберіть тариф. Місячна оплата безпечна через Stripe.</p>
      </header>

      {loadError && <p role="alert" className="subscription-error">{loadError}</p>}
      {error && <p role="alert" className="subscription-error">{error}</p>}

      {alreadyActive && (
        <p role="status" className="subscription-note">
          Підписка вже активна до {formatDate(subscription.paidUntil)}. <Link to="/profile">Керувати підпискою</Link>
        </p>
      )}

      <div className="subscription-plans">
        {PLANS.map((plan) => (
          <article
            key={plan.level}
            className={`subscription-card glass${wanted === plan.level ? ' subscription-card--picked' : ''}`}
            aria-labelledby={`plan-${plan.level}`}
          >
            <h2 id={`plan-${plan.level}`}>{levelName(plan.level)}</h2>
            <p className="subscription-price">
              {PLAN_PRICE_LABELS[plan.level]
                ? <><strong>{PLAN_PRICE_LABELS[plan.level]}</strong> <span>/ місяць</span></>
                : <span>Ціну побачиш на сторінці оплати</span>}
            </p>
            <ul className="subscription-perks">
              {plan.perks.map((perk) => <li key={perk}>{perk}</li>)}
            </ul>
            {!loggedIn ? (
              <Link to="/login" className="btn subscription-cta">Увійти, щоб оформити</Link>
            ) : (
              <button
                type="button"
                className="btn subscription-cta"
                onClick={() => handleCheckout(plan.level)}
                disabled={busyLevel !== null || loading || alreadyActive}
              >
                {busyLevel === plan.level ? 'Переходимо до оплати…' : `Оформити ${levelName(plan.level)}`}
              </button>
            )}
          </article>
        ))}
      </div>

      <p className="subscription-hint">Тестовий режим: використовуй картку 4242 4242 4242 4242.</p>

      {filmId && (
        <Link to={`/movies/${encodeURIComponent(filmId)}`} className="details-back">← Повернутися до фільму</Link>
      )}
    </section>
  )
}
