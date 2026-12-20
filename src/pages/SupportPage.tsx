import { useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { apiError } from '../api/apiError'
import { useAppSelector } from '../app/hooks'
import { createTicket } from '../features/support/support.api'
import { useTickets } from '../features/support/useTickets'
import { getRoles } from '../features/auth/roles'
import OperatorQueue from '../features/support/OperatorQueue'
import TicketHistory from '../features/support/TicketHistory'
import './SupportPage.css'

const SUBJECT_MAX = 120
const MESSAGE_MIN = 10
const MESSAGE_MAX = 2000

export default function SupportPage() {
  const session = useAppSelector(s => s.auth.session)
  if (getRoles(session).some(role => ['operator','support','supportoperator','supportagent'].includes(role.toLowerCase()))) return <OperatorQueue key={session?.email} />
  if (!session) {
    return (
      <section className="support-page">
        <h1>Підтримка</h1>
        <div className="state-box">
          <h3>Увійди, щоб написати в підтримку</h3>
          <Link to="/login?next=/support" className="btn">Увійти</Link>
        </div>
      </section>
    )
  }

  return <SupportForm key={session.email} />
}

function SupportForm() {
  const [live, setLive] = useState(false)
  const { tickets, loading: listLoading, error: listError, refresh: loadTickets, ready } = useTickets(false)
  const hasOpenTicket = tickets.some(ticket => ticket.status !== 'closed')
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [touched, setTouched] = useState(false)
  const [sending, setSending] = useState(false)
  const [result, setResult] = useState<string | null>(null)
  const pending = useRef(false)

  const subjectError = !subject.trim()
    ? 'Вкажи тему звернення.'
    : subject.trim().length > SUBJECT_MAX
      ? `Тема має бути до ${SUBJECT_MAX} символів.`
      : ''
  const messageError =
    message.trim().length < MESSAGE_MIN
      ? `Опиши питання хоча б у ${MESSAGE_MIN} символах.`
      : message.trim().length > MESSAGE_MAX
        ? `Повідомлення має бути до ${MESSAGE_MAX} символів.`
        : ''

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setTouched(true)

    if (pending.current || !ready || hasOpenTicket || listLoading || subjectError || messageError) return

    pending.current = true
    setSending(true)
    setResult(null)

    try {
      await createTicket(subject.trim(), message.trim(), live)
      setSubject('')
      setMessage('')
      setTouched(false)
      loadTickets()
    } catch (cause: unknown) {
      setResult(apiError(cause))
      loadTickets()
    } finally {
      pending.current = false
      setSending(false)
    }
  }

  return (
    <section className="support-page">
      <h1>Підтримка</h1>

      {ready && !hasOpenTicket && <form className="support-form glass" onSubmit={handleSubmit} noValidate>
        <h2>Нове звернення</h2>
        <div className="queue-actions" role="group" aria-label="Спосіб зв’язку">
          {[false, true].map(mode => <button type="button" key={String(mode)} aria-pressed={live === mode}
            className={live === mode ? 'btn' : 'btn btn--glass'} disabled={sending}
            onClick={() => { setLive(mode); setResult(null) }}>
            {mode ? 'Живий чат' : 'Електронна пошта'}
          </button>)}
        </div>

        <div className="support-field">
          <label htmlFor="support-subject">Тема</label>
          <input id="support-subject" value={subject} maxLength={SUBJECT_MAX + 20}
            disabled={sending} aria-invalid={touched && Boolean(subjectError)}
            onChange={(e) => setSubject(e.target.value)} />
          {touched && subjectError && <p className="support-error" role="alert">{subjectError}</p>}
        </div>

        <div className="support-field">
          <label htmlFor="support-message">Повідомлення</label>
          <textarea id="support-message" rows={6} value={message} disabled={sending}
            aria-invalid={touched && Boolean(messageError)}
            onChange={(e) => setMessage(e.target.value)} />
          {touched && messageError && <p className="support-error" role="alert">{messageError}</p>}
        </div>

        <button type="submit" className="btn" disabled={sending || listLoading}>
          {sending ? 'Надсилаємо…' : 'Надіслати'}
        </button>

        {result && <p className="support-error" role="alert">{result}</p>}
      </form>}

      <section className="support-list glass" aria-labelledby="support-list-title">
        <div className="support-list-head">
          <h2 id="support-list-title">Мої звернення</h2>
          <button type="button" className="btn btn--glass" onClick={loadTickets} disabled={listLoading}>
            Оновити
          </button>
        </div>

        {!ready && listLoading && <p role="status">Завантажуємо звернення…</p>}
        {listError && <p className="support-error" role="alert">{listError}</p>}
        {ready && !listError && tickets.length === 0 && <p>Звернень поки немає.</p>}
        {tickets.map(ticket => <TicketHistory key={ticket.id} ticket={ticket} refresh={loadTickets} />)}
      </section>
    </section>
  )
}
