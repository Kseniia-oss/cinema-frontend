import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { apiError } from '../api/apiError'
import { levelName, PLAN_PRICE_LABELS, startCheckout, getQuote, type Quote } from '../features/subscription/subscription.api'
import { formatDate, useSubscription } from '../features/subscription/useSubscription'
import './SubscriptionPage.css'

function Upgrade({ busy, pay }: { busy: boolean; pay: (quote: Quote) => void }) {
  const [quote, setQuote] = useState<Quote>()
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    let timer: number
    getQuote().then(q => {
      if (!active) return
      setQuote(q)
      timer = window.setTimeout(() => { setQuote(undefined); setError('Онови суму доплати.') }, Date.parse(q.expiresAt) - Date.now())
    }).catch(e => { if (active) setError(apiError(e)) })
    return () => { active = false; clearTimeout(timer) }
  }, [attempt])
  if (error) return <><p role="alert" className="subscription-error">Не вдалося отримати доплату. {error}</p>
    <button className="btn" onClick={() => { setError(''); setAttempt(n => n+1) }}>Оновити розрахунок</button></>
  if (!quote) return <p role="status">Розраховуємо доплату…</p>
  return <div className="upgrade-box">
    <span>Доплата за решту періоду</span>
    <strong>{new Intl.NumberFormat('uk-UA', { style: 'currency', currency: quote.currency }).format(quote.amount/100)}</strong>
    <small>Дата завершення періоду не зміниться.</small>
    <button className="btn subscription-cta" disabled={busy} onClick={() => pay(quote)}>{busy ? 'Переходимо до оплати…' : 'Перейти на Pro'}</button>
  </div>
}

export default function SubscriptionPage() {
  const [params] = useSearchParams()
  const film = params.get('film')
  const wanted = Number(params.get('level'))
  const location = useLocation()
  const { loggedIn, loading, subscription: sub, error: loadError, reload } = useSubscription()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const lock = useRef(false)
  useEffect(() => {
    function resume(event: PageTransitionEvent) {
      if (event.persisted) { lock.current = false; setBusy(false); reload() }
    }
    window.addEventListener('pageshow', resume)
    return () => window.removeEventListener('pageshow', resume)
  }, [reload])
  async function checkout(level: number, quote?: Quote) {
    if (lock.current) return
    lock.current = true
    setBusy(true); setError('')
    try { window.location.assign(await startCheckout(level, film, quote)) }
    catch (e) { setError(apiError(e)); setBusy(false); lock.current = false }
  }
  const current = sub.hasAccess ? sub.level ?? 1 : 1
  return <section className="subscription-page">
    <header className="subscription-hero">
      <h1>Обери свій тариф</h1>
      <p>{current > 1 ? levelName(current) + ' діє до ' + formatDate(sub.paidUntil) : 'Щомісячна підписка'}</p>
    </header>
    {loadError && <div role="alert" className="subscription-error">{loadError} <button className="btn" onClick={reload}>Спробувати ще раз</button></div>}
    {error && <p role="alert" className="subscription-error">{error}</p>}
    <div className="subscription-plans">
      {[2,3].map(level => <article key={level} className={'subscription-card glass' + (wanted === level || (current === 2 && level === 3) ? ' subscription-card--picked' : '')}>
        <h2>{levelName(level)}</h2>
        {PLAN_PRICE_LABELS[level] && <p className="subscription-price"><strong>{PLAN_PRICE_LABELS[level]}</strong> / місяць</p>}
        {!loggedIn ? <Link to={'/login?next=' + encodeURIComponent(location.pathname + location.search)} className="btn subscription-cta">Увійти, щоб оформити</Link>
          : loading ? <p role="status">Перевіряємо тариф…</p>
          : loadError ? null
          : sub.status === 'pending' || sub.status === 'past_due' ? <Link to="/profile">Перевірити оплату в профілі</Link>
          : current >= level ? <Link className="btn btn--glass" to="/profile">{current === level ? 'Твій тариф' : 'Входить у Pro'}</Link>
          : current === 2 ? <Upgrade busy={busy} pay={q => checkout(3, q)} />
          : <button className="btn subscription-cta" disabled={busy} onClick={() => checkout(level)}>Оформити {levelName(level)}</button>}
      </article>)}
    </div>
    {film && <Link to={'/movies/' + encodeURIComponent(film)} className="btn btn--glass">Повернутися до фільму</Link>}
  </section>
}
