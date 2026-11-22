import { useEffect, useRef, useState } from 'react'
import { apiError } from '../../api/apiError'
import { readCast, removeAssignment, saveAssignment, savePerson } from './participants.api'

export default function CastEditor({ movieId }: { movieId: string }) {
  const [cast, setCast] = useState<Awaited<ReturnType<typeof readCast>> | null>(null)
  const [revision, reload] = useState(0)
  const [person, choose] = useState('')
  const [role, setRole] = useState('')
  const [edit, setEdit] = useState('')
  const [personEdit, setPersonEdit] = useState('')
  const [name, setName] = useState('')
  const [age, setAge] = useState('')
  const [problem, fail] = useState('')
  const [notice, tell] = useState('')
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  useEffect(() => {
    const controller = new AbortController()
    readCast(movieId, controller.signal).then(data => { if (!controller.signal.aborted) setCast(data) })
      .catch((e: unknown) => { if (!controller.signal.aborted) fail(apiError(e)) })
    return () => controller.abort()
  }, [movieId, revision])

  function clearRole() { choose(''); setRole(''); setEdit('') }
  async function apply(action: () => Promise<unknown>, success: string) {
    if (lock.current) return
    lock.current = true; setBusy(true); fail(''); tell('')
    try {
      await action()
      tell(success); clearRole(); setName(''); setAge(''); setPersonEdit('')
      setCast(null); reload(r => r + 1)
    } catch (e) { fail(apiError(e)) }
    finally { lock.current = false; setBusy(false) }
  }
  return <section className="movie-form cast-editor" aria-label="Редагування учасників">
    <h2>Учасники та ролі</h2>
    {notice && <p role="status">{notice}</p>}
    {problem && <p role="alert">{problem}</p>}
    {!cast ? problem ? <button type="button" onClick={() => { fail(''); reload(r => r + 1) }}>Спробувати ще раз</button> : <p role="status">Завантажуємо склад…</p> : <>
      {cast.assignments.length ? <ul>{cast.assignments.map(a => <li key={a.id || a.participantId + a.role}>
        <div><strong>{cast.persons.find(p => p.id === a.participantId)?.name ?? 'Ім’я недоступне'}</strong> · {a.role}</div>
        {a.id && <div className="cast-actions"><button disabled={busy} type="button" onClick={() => { choose(a.participantId); setRole(a.role); setEdit(a.id); tell(''); fail('') }}>Змінити роль</button>
          <button disabled={busy} type="button" onClick={() => { if (window.confirm('Прибрати цю роль із фільму?')) void apply(() => removeAssignment(a.id), 'Роль прибрано.') }}>Прибрати роль</button></div>}
      </li>)}</ul> : <p>У цьому фільмі ще немає учасників.</p>}
      <form className="movie-form-field" onSubmit={e => {
        e.preventDefault()
        if (!role.trim() || !person) { fail('Обери учасника й укажи роль.'); return }
        if (cast.assignments.some(a => (!edit || a.id !== edit) && a.participantId === person && a.role.toLocaleLowerCase('uk') === role.trim().toLocaleLowerCase('uk'))) { fail('У цієї людини вже є така роль у фільмі.'); return }
        void apply(() => saveAssignment(movieId, person, role, edit || undefined), 'Склад фільму збережено.')
      }}>
        <label htmlFor="cast-person">Учасник</label><select id="cast-person" required value={person} onChange={e => choose(e.target.value)}><option value="">Обери людину</option>{cast.persons.map(p => <option value={p.id} key={p.id}>{p.name}</option>)}</select>
        <label htmlFor="cast-role">Роль у фільмі</label><input id="cast-role" required value={role} onChange={e => setRole(e.target.value)} placeholder="Наприклад, режисерка" />
        <div className="cast-actions"><button className="btn" disabled={busy}>{edit ? 'Зберегти роль' : 'Додати роль'}</button>{edit && <button type="button" onClick={clearRole}>Скасувати</button>}</div>
      </form>
      <details><summary>Додати або змінити людину в довіднику</summary><form className="movie-form-field" onSubmit={e => {
        e.preventDefault(); if (!name.trim() || !age || !Number.isInteger(Number(age)) || Number(age) < 0) { fail('Укажи ім’я та вік.'); return }
        void apply(() => savePerson(name, Number(age), personEdit || undefined), 'Дані учасника збережено.')
      }}>
        <label htmlFor="person-edit">Запис у довіднику</label><select id="person-edit" value={personEdit} onChange={e => { const p = cast.persons.find(x => x.id === e.target.value); setPersonEdit(e.target.value); setName(p?.name ?? ''); setAge(p?.age == null ? '' : String(p.age)) }}><option value="">Нова людина</option>{cast.persons.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <label htmlFor="person-name">Повне ім’я</label><input id="person-name" value={name} required onChange={e => setName(e.target.value)} />
        <label htmlFor="person-age">Вік</label><input id="person-age" type="number" min="0" step="1" value={age} required onChange={e => setAge(e.target.value)} />
        <button className="btn" disabled={busy}>{personEdit ? 'Зберегти дані' : 'Створити учасника'}</button>
      </form></details>
    </>}
  </section>
}
