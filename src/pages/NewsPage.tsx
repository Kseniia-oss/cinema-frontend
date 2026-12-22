import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useAppSelector } from '../app/hooks'
import {useActivity} from '../features/activity'
import { apiError } from '../api/apiError'
import { getMyTickets, type SupportTicket } from '../features/support/support.api'
import { isPermanent } from '../features/subscription/subscription.api'
import { formatDate, useSubscription } from '../features/subscription/useSubscription'
import './NewsPage.css'

const news = [
  ['/new','Гучні прем’єри вже у розділі «Новинки»','Свіжі блокбастери, довгоочікувані продовження та найновіші стрічки каталогу. Обирай, що переглянути першим!','Новинки'],
  ['/recommendations','Добірка для затишного вечора на ASTERA','Додай улюблені фільми в обране, і ми запропонуємо стрічки у жанрах, які тобі подобаються.','Переглянути'],
  ['/support','Нові можливості підтримки у чаті','Постав запитання команді ASTERA у живому чаті або обери листування електронною поштою.','Переглянути'],
]

function Notices({ account }: { account: string }) {
  const { subscription, error, loading, reload } = useSubscription()
  const [items, setItems] = useState<SupportTicket[]>()
  const [failure, fail] = useState('')
  const [attempt, retry] = useState(0)
  const key = 'astera.read:' + account
  const [read, mark] = useState<string[]>(() => {
    try {
      const lines = JSON.parse(localStorage.getItem(key) ?? '[]')
      return Array.isArray(lines) ? lines : []
    } catch { return [] }
  })
  useEffect(() => {
    const request = new AbortController()
    getMyTickets(request.signal).then(tickets => {
      if (!request.signal.aborted) setItems(tickets)
    }).catch(reason => {
      if (!request.signal.aborted) fail(apiError(reason))
    })
    return () => request.abort()
  }, [attempt])
  const activity=useActivity(account)
  const notices = (items ?? []).filter(t => t.status === 'answered').map(t => ({
    id: 'support:' + t.id + ':' + t.messages.length, title: 'Підтримка відповіла на звернення «' + t.subject + '»', path:'/support', label:'Переглянути',
  }))
  if (subscription.hasAccess) notices.push({
    id: [subscription.planName, subscription.paidUntil,subscription.autoRenew].join(':'),
    title: 'Підписка ' + subscription.planName + (isPermanent(subscription.paidUntil) ? ' безстрокова' : subscription.paidUntil ? ' діє до ' + formatDate(subscription.paidUntil) : ' активна'),
    path:'/profile', label:'Мій профіль',
  })
  const extra=activity.entries.filter(e=>['completed','rating'].includes(e.kind)).slice().sort((a,b)=>b.at-a.at).slice(0,3)
  for(const entry of extra)notices.push({
    id:[entry.kind,entry.at,entry.film].join(':'), title:entry.kind==='completed'?'Перегляд завершено. Перевір прогрес своїх завдань.':'Твою оцінку збережено. Перейди до свого відгуку.',
    label:entry.kind==='completed'?'До завдань':'Переглянути',path:entry.kind==='completed'?'/profile#quests':'/movies/'+encodeURIComponent(entry.film)+'#reviews',
  })
  function markRead(ids: string[]) {
    const next = [...new Set([...read,...ids])].slice(-100)
    mark(next)
    try { localStorage.setItem(key,JSON.stringify(next)) } catch { return }
  }
  const pending = notices.filter(n=>!read.includes(n.id))
  return <section className="notices">
    <div><h2>Сповіщення</h2><span>{pending.length}</span>
      <label><input type="checkbox" disabled={!pending.length} checked={notices.length > 0 && !pending.length} onChange={()=>markRead(pending.map(n=>n.id))}/>Позначити всі як прочитані</label>
    </div>
    {(failure || error) && <p role="alert">{failure || error} <button className="btn" onClick={()=>{reload();fail('');retry(a=>a+1)}}>Оновити</button></p>}
    {!notices.length && !failure && !error && <p role="status">{loading || !items ? 'Завантажуємо…' : 'Нових сповіщень немає.'}</p>}
    {notices.map(n=><article key={n.id} data-new={!read.includes(n.id)}>
      <img width="60" height="60" alt="" src={n.path==='/support'?'/astera/opinion0.webp':n.path==='/profile'?'/astera/crown.webp':n.path.includes('quests')?'/astera/medal1.webp':'/astera/medal4.webp'}/>
      <span><small>{n.path==='/support'?'Підтримка':n.path==='/profile'?'Підписка':formatDate(new Date(Number(n.id.split(':')[1])).toISOString())}</small>{n.title}</span><Link className="btn btn--glass" to={n.path} onClick={()=>markRead([n.id])}>{n.label}</Link>
    </article>)}
  </section>
}

export default function NewsPage() {
  const account = useAppSelector(s=>s.auth.session?.email)
  return <section className="news-page">
    <h1>Новини та сповіщення</h1>
    {account ? <Notices key={account} account={account}/> : <Link to="/login?next=/notifications">Увійти, щоб побачити сповіщення</Link>}
    <section><h2>Новини ASTERA</h2>
      <div className="news-grid">{news.map(([path,title,text,label],index)=><article key={path}>
        <img src={'/astera/news'+index+'.webp'} alt=""/><h3>{title}</h3><p>{text}</p>
        <Link className="btn" to={path}>{label}</Link>
      </article>)}</div>
    </section>
  </section>
}
