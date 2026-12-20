import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { apiClient } from '../api/apiClient'
import { apiError } from '../api/apiError'
import { useAppDispatch } from '../app/hooks'
import { clearSession, readSession, replaceSession } from '../features/auth/auth.session'
import { sessionEnded, sessionStarted } from '../features/auth/authSlice'
import type { AuthResponse } from '../features/auth/auth.types'

export default function ProfileSettings({ session }: { session: AuthResponse }) {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  async function update(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const fields = new FormData(event.currentTarget)
    const userName = String(fields.get('name') ?? '').trim()
    setBusy(true)
    setMessage('')
    try {
      if (fields.has('name')) {
        if (!userName) throw new Error('Введи ім’я.')
        const path = '/api/Profile/GetProfile'
        const { data } = await apiClient.get(path)
        if (readSession()?.email !== session.email || data.email !== session.email) throw new Error('Увійди повторно.')
        await apiClient.put('/api/Profile/UpdateProfile', { userName, avatar: data.avatar ?? '' })
        const result = await apiClient.get(path)
        if (result.data?.userName !== userName) throw new Error('Ім’я не змінилося. Перевір, чи воно доступне.')
        const next = { ...session, userName }
        replaceSession(session, next)
        dispatch(sessionStarted(next))
        setMessage('Профіль оновлено.')
      } else {
        const newPassword = fields.get('newPassword')
        if (newPassword !== fields.get('again')) throw new Error('Нові паролі не збігаються.')
        await apiClient.put('/api/Profile/ChangePassword', { oldPassword: fields.get('oldPassword'), newPassword })
        if (readSession()?.email === session.email) {
          clearSession()
          dispatch(sessionEnded())
          navigate('/login', { replace:true })
        }
      }
    } catch (cause) { setMessage(apiError(cause)) }
    finally { setBusy(false) }
  }
  return <div className="account-settings">
    <form onSubmit={update}>
      <h2>Особиста інформація</h2>
      <label>Ім’я<input name="name" autoComplete="username" defaultValue={session.userName} required maxLength={100}/></label>
      <label>Пошта<input readOnly value={session.email}/></label>
      <button disabled={busy} className="btn">Зберегти</button>
    </form>
    <form onSubmit={update}>
      <h2>Безпека</h2>
      <label>Поточний пароль<input name="oldPassword" autoComplete="current-password" type="password" required/></label>
      <label>Новий пароль<input name="newPassword" autoComplete="new-password" type="password" minLength={8} required/></label>
      <label>Повторіть пароль<input name="again" autoComplete="new-password" type="password" required/></label>
      <button disabled={busy} className="btn">Змінити пароль та вийти</button>
    </form>
    <p role="status">{busy ? 'Зберігаємо…' : message}</p>
  </div>
}
