import { useEffect, useState } from 'react'
import { apiError } from '../../api/apiError'
import { getTicketMessages, type TicketMessage } from './support.api'

export default function TicketHistory({ id }: { id: string }) {
  const [open, setOpen] = useState(false)
  const [result, setResult] = useState<{ messages?: TicketMessage[]; error?: string }>({})
  useEffect(() => {
    if (!open) return
    let active = true
    getTicketMessages(id)
      .then(messages => { if (active) setResult({ messages }) })
      .catch((e: unknown) => { if (active) setResult({ error: apiError(e) }) })
    return () => { active = false }
  }, [id, open])
  return <div className="support-history">
    <button type="button" className="btn btn--glass" aria-expanded={open} onClick={() => { setResult({}); setOpen(!open) }}>
      {open ? 'Згорнути історію' : 'Історія повідомлень'}
    </button>
    {open && (result.error ? <p role="alert">{result.error}</p>
      : !result.messages ? <p role="status">Завантажуємо історію…</p>
      : result.messages.length ? <ol>{result.messages.map((m, i) => <li key={i}>
        <strong>{m.author}</strong>{m.date && <time dateTime={m.date}>{new Date(m.date).toLocaleString('uk-UA')}</time>}<p>{m.text}</p>
      </li>)}</ol> : <p>Повідомлень поки немає.</p>)}
  </div>
}
