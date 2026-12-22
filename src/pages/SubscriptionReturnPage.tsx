import { useEffect, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { refreshPlanSession } from '../features/auth/auth.api'
import { sessionStarted } from '../features/auth/authSlice'
import { useAppDispatch, useAppSelector } from '../app/hooks'
import { checkPayment, readOrder } from '../features/subscription/subscription.api'
import { formatDate } from '../features/subscription/useSubscription'
import './SubscriptionPage.css'

const copy = {
  pending: ['Підтверджуємо оплату…','Чекаємо на відповідь сервера. Не оплачуй повторно.'],
  refreshFailed: ['Тариф активний, але права не оновлено','Не повторюй оплату. Онови доступ або увійди ще раз.'],
  confirmed: ['Оплату підтверджено','Тариф активний.'],
  cancelled: ['Оплату скасовано','Оформлення не завершено. Перевір свій тариф у профілі.'],
  failed: ['Оплата не пройшла','Перевір спосіб оплати. Попередній тариф не змінено.'],
  timeout: ['Ще чекаємо на підтвердження','Перевір стан через кілька хвилин. Не оплачуй повторно.'],
  error: ['Не вдалося перевірити платіж','Онови дані або відкрий профіль.'],
  missing: ['Перевір стан у профілі','У цій вкладці немає даних про оформлення.'],
}
export default function SubscriptionReturnPage() {
  const location = useLocation()
  const [params] = useSearchParams()
  const session = useAppSelector(s => s.auth.session)
  const cancel = location.pathname.endsWith('/cancel')
  if (!session && !cancel) return <div className="state-box"><Link className="btn" to={'/login?next=' + encodeURIComponent(location.pathname + location.search)}>Увійти для перевірки</Link></div>
  return <Result key={location.key + session?.email} cancel={cancel} id={params.get('session_id') || ''} />
}
function Result({ id, cancel }: { id: string; cancel: boolean }) {
  const dispatch = useAppDispatch()
  const [order] = useState(readOrder)
  const [phase, setPhase] = useState<keyof typeof copy>(cancel ? 'cancelled' : order && id ? 'pending' : 'missing')
  const [info, setInfo] = useState('')
  const [round, setRound] = useState(0)
  useEffect(() => {
    if (!order || cancel || !id) return
    let active = true, count = 0
    let timer: number
    const poll = async () => {
      try {
        const outcome = await checkPayment(id, order)
        if (!active) return
        if (outcome === 'failed') setPhase('failed')
        else if (outcome !== 'pending') {
          try {
            const updated = await refreshPlanSession()
            dispatch(sessionStarted(updated))
          } catch {
            if (active) setPhase('refreshFailed')
            return
          }
          if (!active) return
          setInfo(outcome.planName + (outcome.paidUntil ? ' · до ' + formatDate(outcome.paidUntil) : ''))
          setPhase('confirmed')
        } else if (++count >= 20) setPhase('timeout')
        else timer = window.setTimeout(poll, 2000)
      } catch { if (active) setPhase('error') }
    }
    void poll()
    return () => { active = false; clearTimeout(timer) }
  }, [order, cancel, id, round, dispatch])
  const film = order?.film && encodeURIComponent(order.film)
  return <section className="subscription-page"><div className="state-box subscription-result" role="status">
    {phase === 'pending' && <span className="subscription-spinner" />}
    <h1>{copy[phase][0]}</h1><p>{info || copy[phase][1]}</p>
    {phase === 'confirmed' && <Link className="btn" to={film ? '/movies/' + film + '?play=1' : '/catalog'}>{film ? 'Повернутися до фільму' : 'До каталогу'}</Link>}
    {(phase === 'failed' || phase === 'cancelled') && <Link className="btn" to={'/subscription?level=' + (order?.level || 2) + (film ? '&film=' + film : '')}>Повернутися до тарифів</Link>}
    {(phase === 'timeout' || phase === 'error' || phase === 'refreshFailed') && <button className="btn" onClick={() => { setPhase('pending'); setRound(n => n+1) }}>Перевірити ще раз</button>}
    <Link to="/profile">Мій профіль</Link>
  </div></section>
}
