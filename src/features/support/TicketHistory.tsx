import { useEffect, useRef, useState } from 'react'
import { apiError } from '../../api/apiError'
import { answerTicket, STATUS_LABELS, type SupportTicket } from './support.api'

type Props = { ticket: SupportTicket; refresh: () => void; operator?: boolean }

export default function TicketHistory({ ticket, refresh, operator = false }: Props) {
  const [open, setOpen] = useState(ticket.live || operator)
  const [text, setText] = useState(operator && !ticket.agentId ? 'Вітаю! Дякуємо за звернення. Вже перевіряю інформацію.' : '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pending = useRef(false)
  const history = useRef<HTMLOListElement>(null)
  const accept = operator && !ticket.agentId
  const canReply = ticket.status !== 'closed' && (operator || ticket.live)
  const canClose = ticket.status !== 'closed' && !accept
  const messages = ticket.messages
  useEffect(() => {
    if (open && history.current) history.current.scrollTop = history.current.scrollHeight
  }, [open, messages.length])

  async function send(close = false) {
    if (pending.current || (!close && !text.trim())) return
    pending.current = true
    setBusy(true)
    setError('')
    try {
      await answerTicket(ticket, text.trim(), close ? 'CloseTicket' : accept ? 'AcceptTicket' : 'Responce')
      setText('')
      refresh()
    } catch (e) {
      setError(apiError(e))
      refresh()
    } finally {
      pending.current = false
      setBusy(false)
    }
  }
  return <article className="ticket">
    <div className="support-list-head">
      <strong>{ticket.subject}</strong>
      <span className={'support-status support-status--' + ticket.status}>{STATUS_LABELS[ticket.status]}</span>
    </div>
    <div className="ticket-meta">
      {ticket.priority && <span className="ticket-priority" data-priority={ticket.priority}>Пріоритет: {ticket.priority}</span>}
      {ticket.live ? 'Живий чат' : 'Електронна пошта'}
      {ticket.createdAt && <time dateTime={ticket.createdAt}>{new Date(ticket.createdAt).toLocaleDateString('uk-UA')}</time>}
    </div>
    <div className="support-history">
      <button type="button" className="btn btn--glass" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? 'Згорнути історію' : 'Історія повідомлень'}
      </button>
      {open && (messages.length ? <ol ref={history} aria-live="polite">{messages.map((m, i) => {
        const mine = m.support === operator
        return <li key={i} className={mine ? 'ticket-mine' : undefined}>
          <strong>{mine ? 'Ви' : operator ? 'Користувач' : 'Підтримка'}</strong>
          {m.date && <time dateTime={m.date}>{new Date(m.date).toLocaleString('uk-UA')}</time>}
          <p>{m.text}</p>
        </li>
      })}</ol> : <p>Повідомлень поки немає.</p>)}
    </div>
    {canReply && <label className="support-field">
      {accept ? 'Перша відповідь надішлеться під час прийняття. Текст можна змінити.' : operator ? 'Відповідь оператора' : 'Повідомлення'}
      <textarea rows={3} maxLength={2000} disabled={busy} value={text} onChange={e => setText(e.target.value)} />
    </label>}
    <div className="queue-actions">
      {canReply && <button type="button" className="btn" disabled={busy || !text.trim()} onClick={() => send()}>
        {busy ? 'Зачекай…' : accept ? 'Прийняти й відповісти' : 'Відповісти'}
      </button>}
      {canClose && <button type="button" className="btn btn--glass" disabled={busy} onClick={() => {
        if (window.confirm('Закрити звернення? Писати в ньому більше не можна буде.')) void send(true)
      }}>Закрити звернення</button>}
    </div>
    {error && <p role="alert" className="support-error">{error}</p>}
  </article>
}
