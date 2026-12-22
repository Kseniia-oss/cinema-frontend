import { Quests, Trophies, ViewerLists } from './ActivityPanels'
import { updateActivity, useViewer } from '../features/activity'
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
import { isPermanent, levelName, upgradeAvailable, openBillingPortal, type SubscriptionStatus } from '../features/subscription/subscription.api'
import { formatDate, useSubscription } from '../features/subscription/useSubscription'
import './SubscriptionPage.css'

const STATUS_LABEL: Record<SubscriptionStatus, string> = {
  none: 'Немає підписки',
  pending: 'Очікує підтвердження',
  active: 'Активна',
  past_due: 'Помилка оплати',
  canceled: 'Завершується',
}

export default function ProfilePage({settings = false, preview = false}: {settings?: boolean; preview?: boolean}) {
  const favorites = useFavorites()
  const { movies, error: moviesError, retryLoading } = useHomeMovies()
  const session = useAppSelector((s) => s.auth.session)
  const { loading, subscription, error, reload, missingTariff, managePlans } = useSubscription()
  const {handleLogout,isLoggingOut}=useLogout()
  const email = session?.email
  const {activity,stats} = useViewer(email)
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

  if (preview && !activity.privacy[0]) return <section className="state-box"><h1>Профіль приховано</h1><Link className="btn" to="/profile/settings">До налаштувань</Link></section>
  const positions = progress(session.email)
  const continued = movies.filter(m => positions[m.id]).sort((a,b) => positions[b.id].updated - positions[a.id].updated)
  const saved = movies.filter(m => favorites.ids.includes(m.id))
  const genres = new Map<string, number>()
  saved.forEach(movie => movie.genres.forEach(name => genres.set(name, (genres.get(name) ?? 0) + 1)))
  const favoriteGenre = [...genres].sort((a,b)=>b[1]-a[1])[0]?.[0]
  const latest = continued[0]
  const studio = studioPath(session)
  const permanent = isPermanent(subscription.paidUntil)
  const hasPlan = subscription.hasAccess || ['pending','past_due'].includes(subscription.status)
  const label = subscription.hasAccess && (subscription.status === 'canceled' || (subscription.autoRenew === false && subscription.status === 'active'))
    ? STATUS_LABEL.canceled
    : subscription.status === 'canceled' ? 'Завершена' : STATUS_LABEL[subscription.status]

  return (
    <section className="account-view" key={email}>
      <header className="account-cover" data-cover={activity.cover}>
        <div className="account-title">
          <h1>{settings ? 'Налаштування' : preview ? 'Профіль' : 'Мій профіль'}</h1>
          {!error && !loading && <Link to="/subscription">{subscription.planName === 'Free' ? 'Basic' : subscription.planName}</Link>}
          {settings && <button type="button" className="cover-switch" onClick={()=>updateActivity(session.email, a=>({cover:(a.cover+1)%4}))}>Змінити обкладинку</button>}
          <Link className="account-gear" aria-label={settings ? 'До профілю' : 'Налаштування профілю'} to={settings ? '/profile' : '/profile/settings'}>
            {settings ? '×' : <img width="24" src="/astera/settings.svg" alt=""/>}
          </Link>
        </div>
        <div className="account-overview">
          <div className="account-id">
            {!settings && !preview && <Link className="edit-profile" aria-label="Редагувати профіль" to="/profile/settings"><img src="/astera/edit.svg" width="24" alt=""/></Link>}
            <div className="account-portrait"><span className="profile-avatar">{activity.frame >= 0 && <img alt="" className="earned-frame" src={'/astera/frame'+activity.frame+'.webp'}/>}{session.userName.trim().charAt(0).toUpperCase()}</span>
              {!error && !loading && <Link to="/subscription">{subscription.planName === 'Free' ? 'Basic' : subscription.planName}</Link>}
            </div>
            <div className="account-copy"><h2>{session.userName}</h2><p>{activity.bio || (preview?'':session.email)}</p>
              {!preview && <div><Link to="/favorites"><strong>{favorites.ready ? favorites.ids.length : '—'}</strong>В обраному</Link><Link to="/#continue"><strong>{continued.length}</strong>Розпочато</Link></div>}
            </div>
            {!preview && <a href={settings ? '/profile#quests' : '#quests'} className="account-last">
              <span>До наступного рівня залишилось: {1000 - stats.xp%1000} XP</span>
              <progress value={stats.xp%1000} max={1000}/>
              <small>{stats.xp%1000} XP / 1000 XP</small>
            </a>}
          </div>
          {(!preview || activity.privacy[2]) && <div><h3>Статистика</h3>
            <div className="account-counters">
              <Link to="/profile#my-lists"><img src="/astera/views.svg" alt=""/><strong>{stats.completed.size}</strong>Всього переглянуто</Link>
              <Link to={latest ? '/movies/'+encodeURIComponent(latest.id)+'?play=1' : '/catalog'}><img src="/astera/time.svg" alt=""/><strong>{stats.minutes >= 60 ? Math.floor(stats.minutes/60)+' год' : stats.minutes+' хв'}</strong>За переглядом</Link>
              <Link to={favoriteGenre ? '/catalog?genre='+encodeURIComponent(favoriteGenre.toLowerCase()) : '/recommendations'}><img src="/astera/genre.svg" alt=""/><strong>{favoriteGenre || '—'}</strong>Улюблений жанр</Link>
            </div>
          </div>}
        </div>
      </header>
      {preview ? <>
        {activity.privacy[1] && <Trophies stats={stats} email={session.email} settings={false} preview/>}
        <div className="profile-tools"><Link className="btn" to="/profile/settings">До налаштувань</Link>
          {activity.privacy[3] && <Link className="btn btn--glass" to="/together">Запросити до перегляду</Link>}</div>
      </> : <>
      {settings ? <ProfileSettings session={session}/> : <Quests stats={stats}/>}
      <Trophies stats={stats} email={session.email} settings={settings}/>
      {!settings && <>
        {moviesError && <div role="alert">{moviesError} <button className="btn" onClick={retryLoading}>Оновити</button></div>}
        <ViewerLists movies={movies} saved={saved} email={session.email} stats={stats}/>
        <MovieRail title="Продовжити перегляд" id="continue" movies={continued.slice(0,12)}/>
      </>}
      <section className="plan-summary">
        <h2>Підписка</h2>
        <details open={!!error || !!portalError}>
          <summary><span>{loading ? 'Завантажуємо…' : error ? 'Оновити дані' : subscription.planName || 'Basic'}<small>{hasPlan ? label+' · '+(permanent ? 'безстроково' : formatDate(subscription.paidUntil)) : 'Керування підпискою'}</small></span><img width="24" src="/astera/settings.svg" alt=""/></summary>
      <article className="subscription-card glass" aria-labelledby="my-sub-title">
        <h2 id="my-sub-title">Моя підписка</h2>

        {loading && <p role="status">Завантажуємо дані підписки…</p>}

        {error && (
          <>
            <p role="alert" className="subscription-error">{error}</p>
            {missingTariff && <Link className="btn btn--glass" to="/support">Звернутися до підтримки</Link>}
            {managePlans && <Link className="btn" to="/admin/plans">Керувати тарифами</Link>}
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
                <dt>{permanent ? 'Строк дії' : subscription.autoRenew ? 'Наступне списання' : 'Доступ до'}</dt>
                <dd>{permanent ? 'Безстроково' : formatDate(subscription.paidUntil)}</dd>
              </div>
              {!permanent && <div><dt>Автопродовження</dt><dd>{hasPlan && subscription.autoRenew !== null ? (subscription.autoRenew ? 'Увімкнено' : 'Вимкнено') : hasPlan ? 'Перевір у Stripe' : '—'}</dd></div>}
            </dl>

            {subscription.status === 'past_due' && (
              <p role="alert" className="subscription-error">
                Не вдалося списати оплату. Онови спосіб оплати в кабінеті підписки.
              </p>
            )}
            {portalError && <p role="alert" className="subscription-error">{portalError}</p>}

            <div className="subscription-actions">
              {!permanent && subscription.hasAccess && subscription.level === 2 && upgradeAvailable && <Link className="btn" to="/subscription?level=3">Перейти на Pro</Link>}
              {permanent ? (
                managePlans ? <Link to="/admin/plans" className="btn">Керувати тарифами</Link> : <Link to="/catalog" className="btn">До каталогу</Link>
              ) : hasPlan ? (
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
        </details>
      </section>
      {subscription.history.length > 0 && <article className="subscription-card glass">
        <h2>Історія підписки</h2>
        {subscription.history.map((item, i) => <div key={i} className="plan-event"><strong>{item.action}</strong>
          <span>{formatDate(item.date)} · {item.result}</span></div>)}
      </article>}
      <div className="subscription-actions profile-tools">
        <Link to="/support">Підтримка</Link>
        {studio && <Link to={studio}>Адмінпанель</Link>}
        <button className="btn btn--glass" onClick={reload}>Оновити дані</button>
        <button disabled={isLoggingOut} className="btn btn--glass" onClick={handleLogout}>Вийти</button></div>
      <small className="device-hint">Дані завдань, відзнаки, запрошення, оцінки й оформлення профілю зберігаються в цьому браузері.</small>
      </>}
    </section>
  )
}
