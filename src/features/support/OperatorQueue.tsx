import { useEffect, useState } from 'react'
import { apiError } from '../../api/apiError'
import { answerTicket, getQueue, STATUS_LABELS, type SupportTicket } from './support.api'
import TicketHistory from './TicketHistory'

function Reply({ ticket, refresh }: { ticket: SupportTicket; refresh: () => void }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function send(close = false) {
    if (busy || (!close && !text.trim())) return
    setBusy(true); setError('')
    try { await answerTicket(ticket, text.trim(), close); setText(''); refresh() }
    catch (e) { setError(apiError(e)) }
    finally { setBusy(false) }
  }
  return <article className="support-form glass">
    <div className="support-list-head"><h2>{ticket.subject}</h2><span>{STATUS_LABELS[ticket.status]}</span></div>
    <TicketHistory id={ticket.id} messages={ticket.messages} />
    {ticket.status !== 'closed' && <>
      <label className="support-field">Відповідь оператора<textarea rows={3} maxLength={2000} disabled={busy} value={text} onChange={e => setText(e.target.value)} /></label>
      <div className="queue-actions"><button className="btn" disabled={busy || !text.trim()} onClick={() => send()}>{ticket.assigned ? 'Відповісти' : 'Прийняти й відповісти'}</button>
        {ticket.assigned && <button className="btn btn--glass" disabled={busy} onClick={() => send(true)}>Закрити звернення</button>}</div>
    </>}
    {error && <p role="alert">{error}</p>}
  </article>
}

export default function OperatorQueue() {
  const [revision, setRevision] = useState(0)
  const [result, setResult] = useState<{ items?: SupportTicket[]; error?: string }>()
  function refresh() { setRevision(n => n + 1); setResult(undefined) }
  useEffect(() => {
    let active = true
    getQueue().then(items => { if (active) setResult({ items }) })
      .catch(e => { if (active) setResult({ error: apiError(e) }) })
    return () => { active = false }
  }, [revision])
  return <section className="support-page">
    <div className="support-list-head"><h1>Звернення до підтримки</h1><button className="btn" onClick={refresh}>Оновити</button></div>
    {!result && <p role="status">Завантажуємо звернення…</p>}
    {result?.error && <p role="alert">{result.error}</p>}
    {result?.items?.length === 0 && <p>Нових звернень немає.</p>}
    {result?.items?.map(t => <Reply ticket={t} key={t.id} refresh={refresh} />)}
  </section>
}
