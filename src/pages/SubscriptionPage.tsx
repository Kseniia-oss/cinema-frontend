import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { apiError } from '../api/apiError'
import { confirmPlan, usePlans, type Plan } from '../features/subscription/plans'
import { isPermanent, upgradeAvailable, startCheckout, getQuote, type Quote } from '../features/subscription/subscription.api'
import { formatDate, useSubscription } from '../features/subscription/useSubscription'
import './SubscriptionPage.css'

function Upgrade({ paidUntil, planId, busy, pay }: { paidUntil: string | null; planId?: string; busy: boolean; pay: (quote: Quote) => void }) {
  const [quote, setQuote] = useState<Quote>()
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    let timer: number
    getQuote(paidUntil, planId).then(q => {
      if (!active) return
      setQuote(q)
      timer = window.setTimeout(() => { setQuote(undefined); setError('Онови суму доплати.') }, Date.parse(q.expiresAt) - Date.now())
    }).catch(e => { if (active) setError(apiError(e)) })
    return () => { active = false; clearTimeout(timer) }
  }, [attempt, paidUntil, planId])
  if (error) return <><p role="alert" className="subscription-error">Не вдалося отримати доплату. {error}</p>
    <button className="btn" onClick={() => { setError(''); setAttempt(n => n+1) }}>Оновити розрахунок</button></>
  if (!quote) return <p role="status">Розраховуємо доплату…</p>
  const money = new Intl.NumberFormat('uk-UA', { style: 'currency', currency: quote.currency })
  const decimals = money.resolvedOptions().maximumFractionDigits ?? 2
  return <div className="upgrade-box">
    <span>Доплата за решту періоду</span>
    <strong>{money.format(quote.amount / 10 ** decimals)}</strong>
    <small>{formatDate(quote.periodStart)} – {formatDate(quote.periodEnd)}<br/>Дата завершення не зміниться.</small>
    <button className="btn subscription-cta" disabled={busy} onClick={() => pay(quote)}>{busy ? 'Переходимо до оплати…' : 'Перейти на Pro'}</button>
  </div>
}

export default function SubscriptionPage() {
  const catalog = usePlans()
  const basic: Plan = { title: 'Basic', level: 1, label: '0 грн', price: 0, period: 'місяць', description: 'Для знайомства з кінотеатром.' }
  const plans = catalog.plans.some(p => p.level === 1) ? catalog.plans : [basic, ...catalog.plans]
  const [params] = useSearchParams()
  const film = params.get('film')
  const wanted = Number(params.get('level'))
  const wantedId = params.get('plan')
  const location = useLocation()
  const { loggedIn, loading, subscription: sub, error: loadError, reload, missingTariff, managePlans } = useSubscription()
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
  async function checkout(selected: Plan, quote?: Quote) {
    const {level, id, title} = selected
    if (lock.current) return
    lock.current = true
    setBusy(true); setError('')
    try {
      await confirmPlan(selected)
      window.location.assign(await startCheckout(level, film, quote, id, title))
    }
    catch (e) { setError(apiError(e)); setBusy(false); lock.current = false; reload(); catalog.reload() }
  }
  function action(plan: Plan) {
    const { level, id } = plan
    if (!loggedIn) return <Link to={'/login?next=' + encodeURIComponent(location.pathname + location.search)} className="btn btn--glass">Обрати план</Link>
    if (loading) return <p role="status">Перевіряємо тариф…</p>
    if (loadError) return level === 1 ? <Link to="/catalog" className="btn btn--glass">До каталогу</Link> : <p>Оформлення тимчасово недоступне</p>
    if (['pending','past_due'].includes(sub.status)) return <Link to="/profile">Перевірити оплату в профілі</Link>
    if (level === 1) return <Link className="btn btn--glass" to="/catalog">{sub.hasAccess ? 'До каталогу' : 'Поточний план'}</Link>
    if (id && plan.price <= 0) return <p role="status">Оформлення цього тарифу поки недоступне.</p>
    if (sub.hasAccess) {
      if (id && sub.planId ? id === sub.planId : level === sub.level)
        return <Link className="btn btn--glass" to="/profile">Поточний план</Link>
      if (!isPermanent(sub.paidUntil) && sub.level === 2 && level === 3 && sub.status === 'active') return upgradeAvailable
        ? <Upgrade key={sub.paidUntil} paidUntil={sub.paidUntil} planId={id} busy={busy} pay={q => checkout(plan, q)} />
        : <p role="status">Перехід тимчасово недоступний. Поточний доступ збережено.</p>
      return <Link className="btn btn--glass" to="/profile">Моя підписка</Link>
    }
    return <button className="btn btn--glass" disabled={busy} onClick={() => checkout(plan)}>{busy ? 'Відкриваємо оплату…' : 'Обрати план'}</button>
  }

  return <section className="plans-view">
    <div className="plans-heading"><h1 id="plans">Тарифи</h1>
    {sub.hasAccess && <p>{sub.planName} · {isPermanent(sub.paidUntil) ? 'безстроково' : 'доступ до ' + formatDate(sub.paidUntil)}</p>}</div>
    {loadError && <div className="plan-recovery">
      <p role="alert">{loadError}</p>
      <button className="btn" onClick={reload}>Оновити дані</button>
      {missingTariff && <Link className="btn btn--glass" to="/support">Підтримка</Link>}
      {managePlans && <Link className="btn btn--glass" to="/admin/plans">Керувати тарифами</Link>}
    </div>}
    {error && <p role="alert">{error} <Link to="/profile">Мій профіль</Link></p>}
    {catalog.loading && <p role="status">Завантажуємо тарифи…</p>}
    {catalog.error && <div role="alert">{catalog.error} <button className="btn" onClick={catalog.reload}>Спробувати ще раз</button></div>}
    {!catalog.loading && !catalog.error && !catalog.plans.length && <p role="status">Платних тарифів зараз немає. <button className="btn" onClick={catalog.reload}>Оновити</button></p>}
    {!catalog.loading && !catalog.error && <div className="plan-grid">
      {plans.map(plan => {
        const {title, level, id, period, label, description} = plan
        const [summary, ...lines] = description.split(/\n|•/).map(line => line.trim()).filter(Boolean)
        const names: Record<string,string> = {basic:'Базовий',standard:'Стандарт',standart:'Стандарт',premium:'Преміум',pro:'Преміум'}
        const translation = names[title.toLowerCase()]
        const benefits = ['Пошук та рекомендації', 'Обране та історія переглядів', 'Збереження позиції фільму', 'Перегляд трейлерів', 'Щоденні та щотижневі завдання', 'Накопичення XP та нагороди', 'Оформлення профілю', 'Звернення до підтримки']
        if (level === 1) benefits.unshift('Фільми базового тарифу')
        if (level === 2) benefits.unshift('Фільми Free та Standard')
        if (level === 3) benefits.unshift('Фільми Free, Standard та Pro')
        return <article key={id || level} className="plan-tile" data-featured={wantedId ? id === wantedId : (wanted || (sub.hasAccess?sub.level:2)) === level} data-current={loggedIn && !loadError && !loading && (sub.hasAccess ? (id && sub.planId ? id===sub.planId : sub.level===level) : level===1)}>
          <p><strong>{label}</strong> / {period}</p>
          <h2>{title}{translation && ' / ' + translation}</h2>
          <p>{summary || 'Для комфортного перегляду улюблених фільмів.'}</p>
          <ul>{(lines.length ? lines : benefits).map((line,i) => <li key={i}>{line}</li>)}</ul>
          {action(plan)}
        </article>
      })}
    </div>}
    {film && <Link to={'/movies/' + encodeURIComponent(film)} className="btn btn--glass">Повернутися до фільму</Link>}
    <aside className="plans-promo"><div><h2>Більше можливостей для перегляду з преміум-планом</h2>
      <p>Порівняй умови підписок та обери доступ до улюблених фільмів.</p></div>
      <a className="btn btn--glass" href="#plans">Обрати план</a></aside>
    <h2>Часті запитання</h2>
    <div className="plans-questions">
      {[
        ['Що таке кімната спільного перегляду?', 'Зараз можна поділитися посиланням на фільм. Кожен глядач запускає плеєр самостійно.'],
        ['Чим відрізняється безкоштовний тариф від платного?', 'Базовий тариф дає доступ до безкоштовних фільмів після входу. Потрібний для перегляду тариф зазначений на сторінці фільму.'],
        ['Чи можу я скасувати підписку в будь-який момент?', 'Так. У профілі обери «Керувати підпискою» та скасуй продовження у Stripe. Доступ діятиме до кінця оплаченого періоду.'],
        ['Чи потрібна підписка для перегляду трейлерів?', 'Трейлери, які додано до фільмів, доступні без платної підписки.'],
        ['На яких пристроях я можу дивитися кіно?', 'Відкрий сайт у браузері на комп’ютері, планшеті або телефоні.'],
        ['Як поділитися фільмом із друзями?', 'Обери фільм у розділі «Поділитися фільмом», скопіюй посилання й надішли його друзям.'],
      ].map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}
    </div>
  </section>
}
