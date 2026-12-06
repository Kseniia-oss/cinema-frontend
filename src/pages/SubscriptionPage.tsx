import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { apiError } from '../api/apiError'
import {
  PLAN_PRICE_LABEL,
  rememberReturnFilm,
  startCheckout,
} from '../features/subscription/subscription.api'
import { formatDate, useSubscription } from '../features/subscription/useSubscription'
import './SubscriptionPage.css'

const PERKS = [
  'Необмежений перегляд усіх платних фільмів',
  'Перемотування й відтворення без очікування завантаження',
  'Скасування в будь-який момент — доступ лишається до кінця періоду',
]

export default function SubscriptionPage() {
  const [params] = useSearchParams()
  const filmId = params.get('film')
  const { loggedIn, loading, subscription, error: loadError } = useSubscription()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function handleCheckout() {
    if (busy) return // захист від повторного натискання
    setBusy(true)
    setError('')
    rememberReturnFilm(filmId)
    try {
      window.location.assign(await startCheckout())
    } catch (cause: unknown) {
      setError(apiError(cause))
      setBusy(false)
    }
  }

  const alreadyActive = subscription.hasAccess

  return (
    <section className="subscription-page">
      <header className="subscription-hero">
        <p className="admin-eyebrow">Astera Premium</p>
        <h1>Дивись більше з підпискою</h1>
        <p>Один тариф — увесь платний каталог. Оплата безпечна через Stripe.</p>
      </header>

      <article className="subscription-card glass" aria-labelledby="plan-title">
        <h2 id="plan-title">Місячна підписка</h2>
        <p className="subscription-price">
          <strong>{PLAN_PRICE_LABEL}</strong> <span>/ місяць</span>
        </p>
        <ul className="subscription-perks">
          {PERKS.map((perk) => <li key={perk}>{perk}</li>)}
        </ul>

        {loadError && <p role="alert" className="subscription-error">{loadError}</p>}
        {error && <p role="alert" className="subscription-error">{error}</p>}

        {!loggedIn ? (
          <Link to="/login" className="btn subscription-cta">Увійти, щоб оформити</Link>
        ) : alreadyActive ? (
          <>
            <p role="status" className="subscription-note">
              Підписка вже активна до {formatDate(subscription.paidUntil)}
            </p>
            <Link to="/profile" className="btn subscription-cta">Керувати підпискою</Link>
          </>
        ) : (
          <button type="button" className="btn subscription-cta" onClick={handleCheckout} disabled={busy || loading}>
            {busy ? 'Переходимо до оплати…' : 'Оформити підписку'}
          </button>
        )}

        <p className="subscription-hint">Тестовий режим: використовуй картку 4242 4242 4242 4242.</p>
      </article>

      {filmId && (
        <Link to={`/movies/${encodeURIComponent(filmId)}`} className="details-back">← Повернутися до фільму</Link>
      )}
    </section>
  )
}
