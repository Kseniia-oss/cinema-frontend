import { useLogout } from '../features/auth/useLogout'
import { canEditMovies } from '../features/auth/roles'
import { useState } from 'react'
import { Link, Navigate } from 'react-router'
import { useAppSelector } from '../app/hooks'
import { apiError } from '../api/apiError'
import { levelName, openBillingPortal, type SubscriptionStatus } from '../features/subscription/subscription.api'
import { formatDate, useSubscription } from '../features/subscription/useSubscription'
import './SubscriptionPage.css'

const STATUS_LABEL: Record<SubscriptionStatus, string> = {
  none: 'Немає підписки',
  pending: 'Очікує підтвердження',
  active: 'Активна',
  past_due: 'Помилка оплати',
  canceled: 'Завершується',
}

export default function ProfilePage() {
  const session = useAppSelector((s) => s.auth.session)
  const { loading, subscription, error, reload } = useSubscription()
  const {handleLogout,isLoggingOut}=useLogout()
  const [busy, setBusy] = useState(false)
  const [portalError, setPortalError] = useState('')

  if (!session) return <Navigate to="/login?next=/profile" replace />

  async function manage() {
    if (busy) return
    setBusy(true)
    setPortalError('')
    try {
      window.location.assign(await openBillingPortal())
    } catch (cause: unknown) {
      setPortalError(apiError(cause))
      setBusy(false)
    }
  }

  const hasPlan = subscription.hasAccess || ['pending','past_due'].includes(subscription.status)
  const label = subscription.hasAccess && subscription.autoRenew === false && subscription.status === 'active'
    ? STATUS_LABEL.canceled
    : subscription.status === 'canceled' ? 'Завершена' : STATUS_LABEL[subscription.status]

  return (
    <section className="subscription-page account-page">
      <header className="profile-head">
        <h1>Профіль</h1>
        <div className="profile-user">
          <span className="profile-avatar" aria-hidden="true">{session.userName.trim().charAt(0).toUpperCase() || '?'}</span>
          <div>
            <p className="profile-name">{session.userName}</p>
            <p className="profile-email">{session.email}</p>
          </div>
        </div>
      </header>

      <article className="subscription-card glass" aria-labelledby="my-sub-title">
        <h2 id="my-sub-title">Моя підписка</h2>

        {loading && <p role="status">Завантажуємо дані підписки…</p>}

        {error && (
          <>
            <p role="alert" className="subscription-error">{error}</p>
            <button type="button" className="btn btn--glass" onClick={reload}>Спробувати ще раз</button>
          </>
        )}

        {!loading && !error && (
          <>
            <dl className="subscription-details">
              <div><dt>Тариф</dt><dd>{subscription.planName || (subscription.level ? levelName(subscription.level) : hasPlan ? 'Підписка' : '—')}</dd></div>
              <div>
                <dt>Стан</dt>
                <dd><span className={`subscription-badge subscription-badge--${subscription.status}`}>{label}</span></dd>
              </div>
              <div>
                <dt>{subscription.autoRenew ? 'Наступне списання' : 'Доступ до'}</dt>
                <dd>{formatDate(subscription.paidUntil)}</dd>
              </div>
              <div><dt>Автопродовження</dt><dd>{hasPlan && subscription.autoRenew !== null ? (subscription.autoRenew ? 'Увімкнено' : 'Вимкнено') : '—'}</dd></div>
            </dl>

            {subscription.status === 'past_due' && (
              <p role="alert" className="subscription-error">
                Не вдалося списати оплату. Онови спосіб оплати в кабінеті підписки.
              </p>
            )}
            {portalError && <p role="alert" className="subscription-error">{portalError}</p>}

            <div className="subscription-actions">
              {subscription.hasAccess && subscription.level === 2 && <Link className="btn" to="/subscription?level=3">Перейти на Pro</Link>}
              {hasPlan ? (
                <button type="button" className="btn" onClick={manage} disabled={busy}>
                  {busy ? 'Відкриваємо…' : 'Керувати підпискою'}
                </button>
              ) : (
                <Link to="/subscription" className="btn">Оформити підписку</Link>
              )}
            </div>
          </>
        )}
      </article>
      {subscription.history.length > 0 && <article className="subscription-card glass">
        <h2>Історія підписки</h2>
        {subscription.history.map((item, i) => <div key={i} className="plan-event"><strong>{item.action}</strong>
          <span>{formatDate(item.date)} · {item.result}</span></div>)}
      </article>}
      <div className="subscription-actions profile-tools">
        {canEditMovies(session) && <Link to="/admin">Адмінпанель</Link>}
        <Link to="/favorites">Обране</Link><Link to="/support">Підтримка</Link><button className="btn btn--glass" onClick={reload}>Оновити дані</button>
        <button disabled={isLoggingOut} className="btn btn--glass" onClick={handleLogout}>Вийти</button></div>
    </section>
  )
}
