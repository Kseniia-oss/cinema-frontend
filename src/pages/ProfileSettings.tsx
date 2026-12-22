import { updateActivity, useActivity } from '../features/activity'
import { Link } from 'react-router'
import { useRef } from 'react'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { apiClient } from '../api/apiClient'
import { apiError } from '../api/apiError'
import { useAppDispatch } from '../app/hooks'
import { clearSession, readSession, replaceSession } from '../features/auth/auth.session'
import { sessionEnded, sessionStarted } from '../features/auth/authSlice'
import type { AuthResponse } from '../features/auth/auth.types'

export default function ProfileSettings({ session }: { session: AuthResponse }) {
  const activity = useActivity(session.email)
  const [bio, setBio] = useState(activity.bio)
  const dialog = useRef<HTMLDialogElement>(null)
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
        if (!updateActivity(session.email,()=>({bio: bio.trim()}))) throw new Error('Не вдалося зберегти опис на пристрої.')
        if (userName === session.userName) { setMessage('Збережено.'); return }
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
    <form className="personal" onSubmit={update}>
      <h2>Особиста інформація</h2>
      <label>Ім’я<input name="name" autoComplete="username" defaultValue={session.userName} required maxLength={100}/></label>
      <label>Про себе<textarea rows={3} maxLength={150} value={bio} onChange={e=>setBio(e.target.value)} placeholder="Напишіть декілька слів про себе…"/><small>{bio.length}/150</small></label>
      <label>Пошта<input readOnly value={session.email}/></label>
      <button disabled={busy} className="btn">Зберегти</button>
    </form>
    <div className="preferences">
      <section>
        <h2>Конфіденційність</h2>
        {['Показувати мій профіль користувачам','Показувати досягнення','Показувати мою статистику','Дозволити запрошення в кімнати'].map((title,i)=>
          <label key={title}>{title}<input type="checkbox" role="switch" checked={activity.privacy[i]} onChange={e=>{
            const next = activity.privacy.slice()
            next[i] = e.target.checked
            setMessage(updateActivity(session.email,()=>({privacy:next})) ? 'Зміни діють у попередньому перегляді на цьому пристрої.' : 'Не вдалося зберегти зміни.')
          }}/></label>)}
      </section>
      <section>
        <h2>Безпека</h2>
        <button type="button" onClick={()=>{setMessage('');dialog.current?.showModal()}}><span>Пароль<small>Змінити пароль облікового запису</small></span>Змінити  ›</button>
        <Link to="/profile/preview"><span>Вигляд профілю<small>Попередній перегляд без публікації</small></span>Відкрити  ›</Link>
        <Link to="/support"><span>Активні сесії та пристрої<small>Звернутися до підтримки</small></span>Допомога  ›</Link>
      </section>
    </div>
    <dialog ref={dialog} className="password-pop" aria-label="Змінити пароль">
    <form onSubmit={update}>
      <button className="close-pop" type="button" aria-label="Закрити" onClick={()=>dialog.current?.close()}>×</button>
      <h2>Безпека</h2>
      <label>Поточний пароль<input name="oldPassword" autoComplete="current-password" type="password" required/></label>
      <label>Новий пароль<input name="newPassword" autoComplete="new-password" type="password" minLength={8} required/></label>
      <label>Повторіть пароль<input name="again" autoComplete="new-password" type="password" required/></label>
      <button disabled={busy} className="btn">Змінити пароль та вийти</button>
    <p role="alert">{message}</p>
    </form>
    </dialog>
    <p role="status">{busy ? 'Зберігаємо…' : message}</p>
  </div>
}
