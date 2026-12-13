import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { apiError } from '../api/apiError'
import { useAppSelector } from '../app/hooks'
import {
  STATUS_LABELS,
  createTicket,
  getMyTickets,
  type SupportTicket,
} from '../features/support/support.api'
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
  const user = session?.email
  return <SupportForm key={user ?? 'guest'} loggedIn={Boolean(user)} />
}

function SupportForm({ loggedIn }: { loggedIn: boolean }) {

  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [touched, setTouched] = useState(false)
  const [sending, setSending] = useState(false)
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null)
  const pending = useRef(false)

  const [tickets, setTickets] = useState<SupportTicket[]>([])
  const [listLoading, setListLoading] = useState(loggedIn)
  const [revision, setRevision] = useState(0)
  const [listError, setListError] = useState('')

  function loadTickets() {
    setListLoading(true)
    setRevision(r => r + 1)
  }
  useEffect(() => {
    if (!loggedIn) return
    let active = true
    getMyTickets()
      .then(next => { if (active) { setTickets(next); setListError('') } })
      .catch((e: unknown) => { if (active) setListError(apiError(e)) })
      .finally(() => { if (active) setListLoading(false) })
    return () => { active = false }
  }, [loggedIn, revision])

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

    if (pending.current || subjectError || messageError) return

    pending.current = true
    setSending(true)
    setResult(null)

    try {
      await createTicket(subject.trim(), message.trim())
      setResult({ ok: true, text: 'Звернення надіслано. Статус з’явиться у списку нижче.' })
      setSubject('')
      setMessage('')
      setTouched(false)
      void loadTickets()
    } catch (cause: unknown) {

      setResult({ ok: false, text: `Немає підтвердження надсилання. ${apiError(cause)}` })
    } finally {
      pending.current = false
      setSending(false)
    }
  }

  if (!loggedIn) {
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

  return (
    <section className="support-page">
      <h1>Підтримка</h1>

      <form className="support-form glass" onSubmit={handleSubmit} noValidate>
        <h2>Нове звернення</h2>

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

        <button type="submit" className="btn" disabled={sending}>
          {sending ? 'Надсилаємо…' : 'Надіслати'}
        </button>

        <div aria-live="polite">
          {result && (
            <p className={result.ok ? 'support-success' : 'support-error'}
              role={result.ok ? 'status' : 'alert'}>
              {result.text}
            </p>
          )}
        </div>
      </form>

      <section className="support-list glass" aria-labelledby="support-list-title">
        <div className="support-list-head">
          <h2 id="support-list-title">Мої звернення</h2>
          <button type="button" className="btn btn--glass" onClick={loadTickets} disabled={listLoading}>
            Оновити
          </button>
        </div>

        {listLoading && tickets.length === 0 ? (
          <p role="status">Завантажуємо звернення…</p>
        ) : listError ? (
          <p className="support-error" role="alert">{listError}</p>
        ) : tickets.length === 0 ? (
          <p>Звернень поки немає.</p>
        ) : (
          <ul>
            {tickets.map((ticket) => (
              <li key={ticket.id}>
                <div>
                  <strong>{ticket.subject}</strong>
                  {ticket.createdAt && (
                    <span className="support-date">
                      {new Date(ticket.createdAt).toLocaleDateString('uk-UA')}
                    </span>
                  )}
                  {ticket.lastReply && <p className="support-reply">Відповідь: {ticket.lastReply}</p>}
                  <TicketHistory key={revision} id={ticket.id} messages={ticket.messages} />
                </div>
                <span className={`support-status support-status--${ticket.status}`}>
                  {STATUS_LABELS[ticket.status]}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  )
}
