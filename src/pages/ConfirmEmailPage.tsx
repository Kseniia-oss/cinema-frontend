import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import axios from 'axios'
import AuthLayout from '../components/AuthLayout'
import { MailIcon } from '../components/Icons'
import { useAppDispatch, useAppSelector } from '../app/hooks'
import { confirmEmail } from '../features/auth/auth.api'
import { saveSession } from '../features/auth/auth.session'
import { sessionStarted } from '../features/auth/authSlice'

type Status =
  | { kind: 'loading' }
  | { kind: 'confirmed' } 
  | { kind: 'failed'; reason: 'invalid' | 'expired' | 'used' | 'network' | 'format' }

const requests = new Map<string, Promise<Awaited<ReturnType<typeof confirmEmail>>>>()

function failureReason(cause: unknown): 'invalid' | 'expired' | 'used' | 'network' | 'format' {
  if (!axios.isAxiosError(cause)) return 'format'
  if (!cause.response) return 'network'

  const { status, data } = cause.response
  const text = (typeof data === 'string' ? data : JSON.stringify(data ?? '')).toLowerCase()

  if (status === 410 || /expired|прострочен/.test(text)) return 'expired'
  if (status === 409 || /already (?:used|confirmed)|вже (?:використан|підтверджен)/.test(text)) return 'used'
  if (status === 400 || status === 404 || status === 401) return 'invalid'

  return 'network'
}

const FAILURE_TEXT = {
  format: { title: 'Не вдалося виконати автоматичний вхід', text: 'Сервер повернув неочікувану відповідь. Спробуй увійти за паролем.' },
  invalid: {
    title: 'Посилання недійсне',
    text: 'Схоже, посилання пошкоджене або застаріле. Відкрий останній лист із підтвердженням.',
  },
  expired: {
    title: 'Термін дії посилання минув',
    text: 'Зареєструйся ще раз або запроси новий лист, щоб отримати свіже посилання.',
  },
  used: {
    title: 'Посилання вже використано',
    text: 'Якщо пошту підтверджено, просто увійди в акаунт.',
  },
  network: {
    title: 'Не вдалося підтвердити пошту',
    text: 'Не вдалося отримати результат від сервера. Перевір пошту або спробуй увійти за паролем.',
  },
} as const

export default function ConfirmEmailPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const dispatch = useAppDispatch()
  const activeEmail = useAppSelector((state) => state.auth.session?.email)

  const email = params.get('email')?.trim() ?? ''
  const token = params.get('token') ?? ''
  const hasLinkData = Boolean(email && token)

  const [status, setStatus] = useState<Status>({ kind: 'loading' })

  useEffect(() => {
    if (!hasLinkData) return

    let active = true
    const key = `${email}\n${token}`

    let request = requests.get(key)
    if (!request) {
      request = confirmEmail(email, token).finally(() => {

        requests.delete(key)
      })
      requests.set(key, request)
    }

    request
      .then((session) => {
        if (!active) return

        if (!session || (activeEmail && activeEmail.toLowerCase() !== session.email.toLowerCase())) {
          setStatus({ kind: 'confirmed' })
          return
        }

        saveSession(session)
        dispatch(sessionStarted(session))
        navigate('/', { replace: true })
      })
      .catch((cause: unknown) => {

        const reason = failureReason(cause)
        if (active) setStatus({ kind: 'failed', reason })
      })

    return () => {
      active = false
    }
  }, [dispatch, email, hasLinkData, activeEmail, navigate, token])

  const failure = status.kind === 'failed' ? FAILURE_TEXT[status.reason] : null

  return (
    <AuthLayout
      footer={
        <>
          <span>Маєте акаунт?</span>
          <Link to="/login">Увійти</Link>
        </>
      }
    >
      <div className="auth-status-icon">
        <MailIcon />
      </div>

      <h1 className="auth-title">
        {!hasLinkData
          ? 'Підтвердження пошти'
          : status.kind === 'loading'
            ? 'Підтверджуємо пошту…'
            : status.kind === 'confirmed'
              ? 'Пошту підтверджено'
              : failure?.title}
      </h1>

      {!hasLinkData && (
        <p className="auth-message">
          У посиланні бракує даних. Відкрий посилання з листа для підтвердження пошти.
        </p>
      )}

      {hasLinkData && status.kind === 'loading' && (
        <p className="auth-message" role="status">
          Це займе кілька секунд. Після підтвердження ти увійдеш автоматично.
        </p>
      )}

      {status.kind === 'confirmed' && (
        <>
          <p className="auth-message" role="status">
            {activeEmail ? 'Поточний акаунт не змінено. Щоб увійти в інший, спочатку вийди.' : 'Тепер можна увійти в акаунт.'}
          </p>
          <Link to="/login" className="auth-button auth-button--primary">
            Увійти
          </Link>
        </>
      )}

      {failure && (
        <>
          <p className="auth-notice" role="alert">
            {failure.text}
          </p>
          <Link to={status.kind === 'failed' && status.reason === 'expired' ? '/register' : '/login'} className="auth-button auth-button--primary">
            {status.kind === 'failed' && status.reason === 'expired' ? 'До реєстрації' : 'Увійти'}
          </Link>
        </>
      )}
    </AuthLayout>
  )
}
