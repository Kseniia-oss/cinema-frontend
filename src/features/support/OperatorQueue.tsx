import { useTickets } from './useTickets'
import TicketHistory from './TicketHistory'

export default function OperatorQueue() {
  const { tickets, loading, refresh, error, ready } = useTickets(true)
  return <section className="support-page">
    <div className="support-list-head"><h1>Звернення до підтримки</h1>
      <button className="btn" onClick={refresh} disabled={loading}>Оновити</button>
    </div>
    {!ready && loading && <p role="status">Завантажуємо звернення…</p>}
    {error && <p role="alert">{error}</p>}
    {ready && !error && !tickets.length && <p>Нових звернень немає.</p>}
    {tickets.map(t => <div className="support-form glass" key={t.id}>
      <TicketHistory ticket={t} refresh={refresh} operator />
    </div>)}
  </section>
}
