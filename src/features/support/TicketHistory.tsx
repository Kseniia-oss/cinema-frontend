import { useEffect, useState } from 'react'
import { apiError } from '../../api/apiError'
import { getTicketMessages, type TicketMessage } from './support.api'

export default function TicketHistory({ id, messages }: { id: string; messages?: TicketMessage[] }) {
  const [open, setOpen] = useState(false)
  const [result, setResult] = useState<{ messages?: TicketMessage[]; error?: string }>({})
  useEffect(() => {
    if (!open || messages) return
    let active = true
    getTicketMessages(id)
      .then(messages => { if (active) setResult({ messages }) })
      .catch((e: unknown) => { if (active) setResult({ error: apiError(e) }) })
    return () => { active = false }
  }, [id, open, messages])
  const rows = messages ?? result.messages
  return <div className="support-history">
    <button type="button" className="btn btn--glass" aria-expanded={open} onClick={() => { setResult({}); setOpen(!open) }}>
      {open ? 'Згорнути історію' : 'Історія повідомлень'}
    </button>
    {open && (result.error ? <p role="alert">{result.error}</p>
      : !rows ? <p role="status">Завантажуємо історію…</p>
      : rows.length ? <ol>{rows.map((m, i) => <li key={i}>
        <strong>{m.author}</strong>{m.date && <time dateTime={m.date}>{new Date(m.date).toLocaleString('uk-UA')}</time>}<p>{m.text}</p>
      </li>)}</ol> : <p>Повідомлень поки немає.</p>)}
  </div>
}
