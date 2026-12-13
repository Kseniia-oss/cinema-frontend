import { useState } from 'react'
import type { TicketMessage } from './support.api'

export default function TicketHistory({ messages }: { messages: TicketMessage[] }) {
  const [open, setOpen] = useState(false)
  return <div className="support-history">
    <button type="button" className="btn btn--glass" aria-expanded={open} onClick={() => setOpen(!open)}>
      {open ? 'Згорнути історію' : 'Історія повідомлень'}
    </button>
    {open && (messages.length ? <ol>{messages.map((m, i) => <li key={i}>
      <strong>{m.author}</strong>{m.date && <time dateTime={m.date}>{new Date(m.date).toLocaleString('uk-UA')}</time>}<p>{m.text}</p>
    </li>)}</ol> : <p>Повідомлень поки немає.</p>)}
  </div>
}
