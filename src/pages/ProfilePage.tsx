import ProfileSettings from './ProfileSettings'
import MovieRail from '../components/MovieRail'
import { useFavorites } from '../features/favorites/useFavorites'
import { useHomeMovies } from '../features/movies/useHomeMovies'
import { progress } from '../features/movies/watchProgress'
import { useLogout } from '../features/auth/useLogout'
import { studioPath } from '../features/auth/roles'
import { useEffect, useState } from 'react'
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

export default function ProfilePage({settings = false}: {settings?: boolean}) {
  const favorites = useFavorites()
  const { movies, error: moviesError, retryLoading } = useHomeMovies()
  const session = useAppSelector((s) => s.auth.session)
  const { loading, subscription, error, reload } = useSubscription()
  const {handleLogout,isLoggingOut}=useLogout()
  const email = session?.email
  const [busy, setBusy] = useState(false)
  const [portalError, setPortalError] = useState('')

  useEffect(() => {
    const restore = () => setBusy(false)
    window.addEventListener('pageshow', restore)
    return () => window.removeEventListener('pageshow', restore)
  }, [])
  if (!session) return <Navigate to="/login?next=/profile" replace />

  async function manage() {
    if (busy || !email) return
    setBusy(true)
    setPortalError('')
    try {
      const url = await openBillingPortal()
      sessionStorage.setItem('astera.portal', email)
      window.location.assign(url)
    } catch (cause: unknown) {
      setPortalError(apiError(cause))
      setBusy(false)
    }
  }

  const positions = progress(session.email)
  const continued = movies.filter(m => positions[m.id]).sort((a,b) => positions[b.id].updated - positions[a.id].updated)
  const saved = movies.filter(m => favorites.ids.includes(m.id))
  const genres = new Map<string, number>()
  saved.forEach(movie => movie.genres.forEach(name => genres.set(name, (genres.get(name) ?? 0) + 1)))
  const favoriteGenre = [...genres].sort((a,b)=>b[1]-a[1])[0]?.[0]
  const latest = continued[0]
  const lastTime = latest && positions[latest.id]
  const total = lastTime?.duration || latest?.durationSeconds
  const studio = studioPath(session)
  const hasPlan = subscription.hasAccess || ['pending','past_due'].includes(subscription.status)
  const label = subscription.hasAccess && (subscription.status === 'canceled' || (subscription.autoRenew === false && subscription.status === 'active'))
    ? STATUS_LABEL.canceled
    : subscription.status === 'canceled' ? 'Завершена' : STATUS_LABEL[subscription.status]

  return (
    <section className="account-view">
      <header className="account-cover">
        <div className="account-title">
          <h1>{settings ? 'Налаштування' : 'Мій профіль'}</h1>
          {!error && !loading && <Link to="/subscription">{subscription.planName === 'Free' ? 'Basic' : subscription.planName}</Link>}
          <Link className="account-gear" aria-label={settings ? 'До профілю' : 'Налаштування профілю'} to={settings ? '/profile' : '/profile/settings'}>
            {settings ? '×' : <img width="24" src="/astera/settings.svg" alt=""/>}
          </Link>
        </div>
        <div className="account-overview">
          <div className="account-id">
            {!settings && <Link className="edit-profile" aria-label="Редагувати профіль" to="/profile/settings"><img src="/astera/edit.svg" width="24" alt=""/></Link>}
            <div className="account-portrait"><span className="profile-avatar">{session.userName.trim().charAt(0).toUpperCase()}</span>
              {!error && !loading && <Link to="/subscription">{subscription.planName === 'Free' ? 'Basic' : subscription.planName}</Link>}
            </div>
            <div className="account-copy"><h2>{session.userName}</h2><p>{session.email}</p>
              <div><Link to="/favorites"><strong>{favorites.ready ? favorites.ids.length : '—'}</strong>В обраному</Link><Link to="/catalog"><strong>{continued.length}</strong>Розпочато</Link></div>
            </div>
            {latest && total ? <Link className="account-last" to={'/movies/'+encodeURIComponent(latest.id)+'?play=1'}>
              <span>{latest.title}</span><progress value={lastTime.seconds} max={total} />
              <small>{Math.floor(lastTime.seconds/60)} хв / {Math.ceil(total/60)} хв</small>
            </Link> : <Link className="account-last" to="/catalog">Перейти до каталогу →</Link>}
          </div>
          <div><h3>Статистика</h3>
            <div className="account-counters">
              <Link to="/favorites"><img src="/astera/views.svg" alt=""/><strong>{favorites.ready ? favorites.ids.length : '—'}</strong>В обраному</Link>
              <Link to={latest ? '/movies/'+encodeURIComponent(latest.id)+'?play=1' : '/catalog'}><img src="/astera/time.svg" alt=""/><strong>{continued.length}</strong>Розпочато</Link>
              <Link to={favoriteGenre ? '/catalog?genre='+encodeURIComponent(favoriteGenre.toLowerCase()) : '/recommendations'}><img src="/astera/genre.svg" alt=""/><strong>{favoriteGenre || '—'}</strong>Улюблений жанр</Link>
            </div>
          </div>
        </div>
      </header>
      {settings && <ProfileSettings session={session}/>}
      <div className="account-panels">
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
      <aside className="account-links">
        <h2>Мої списки</h2>
        <Link className="btn btn--glass" to="/favorites">Обране</Link>
        <Link className="btn btn--glass" to="/recommendations">Рекомендації</Link>
        <Link className="btn btn--glass" to="/support">Підтримка</Link>
      </aside>
      </div>
      {!settings && moviesError && <div role="alert">{moviesError} <button className="btn" onClick={retryLoading}>Оновити</button></div>}
      {!settings && <MovieRail title="Обране" id="saved" movies={saved.slice(0,12)}/>}
      {!settings && <MovieRail title="Продовжити перегляд" id="continue" movies={continued.slice(0,12)}/>}
      {subscription.history.length > 0 && <article className="subscription-card glass">
        <h2>Історія підписки</h2>
        {subscription.history.map((item, i) => <div key={i} className="plan-event"><strong>{item.action}</strong>
          <span>{formatDate(item.date)} · {item.result}</span></div>)}
      </article>}
      <div className="subscription-actions profile-tools">
        {studio && <Link to={studio}>Адмінпанель</Link>}
        <button className="btn btn--glass" onClick={reload}>Оновити дані</button>
        <button disabled={isLoggingOut} className="btn btn--glass" onClick={handleLogout}>Вийти</button></div>
    </section>
  )
}
