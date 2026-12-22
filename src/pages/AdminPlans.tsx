import { useState, type FormEvent } from 'react'
import { createPlan, deletePlan, usePlans } from '../features/subscription/plans'
import { apiError } from '../api/apiError'
import './AdminPage.css'

export default function AdminPlans() {
  const { plans, loading, error, reload } = usePlans(true)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [remove, setRemove] = useState<string>()

  async function run(action: () => Promise<void>, success: string) {
    if (busy) return
    setBusy(true)
    setMessage('')
    try {
      await action()
      setRemove(undefined)
      setMessage(success)
      reload()
    } catch (cause) { setMessage(apiError(cause)) }
    finally { setBusy(false) }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    void run(async () => {
      const title = String(fields.get('title')).trim()
      const price = Number(fields.get('price'))
      const name = title.toLocaleLowerCase('uk')
      if (['free','basic'].includes(name) || plans.some(p => p.title.toLocaleLowerCase('uk') === name))
        throw new Error('Тариф із такою назвою вже існує.')
      if (plans.some(p=>p.price === price)) throw new Error('Такий розмір оплати вже є. Вкажи іншу ціну.')
      await createPlan({ title, description: String(fields.get('description')), price })
      form.reset()
    }, 'Тариф створено.')
  }

  return <section className="admin-catalog glass">
    <div className="admin-heading"><h1>Тарифи</h1><button className="btn" onClick={reload} disabled={busy || loading}>Оновити</button></div>
    {loading && <p role="status">Завантажуємо тарифи…</p>}
    {error && <p role="alert">{error}</p>}
    {plans.map(({ id, title, description, label, period }) => id && <div className="admin-heading tariff-row" key={id}>
      <div><strong>{title} · {label} / {period}</strong><p>{description}</p><small>{id}</small></div>
      {remove === id ? <div className="tariff-confirm">
        <p>Видалити тариф і вимкнути ціну в Stripe?</p>
        <button className="btn" disabled={busy} onClick={() => run(() => deletePlan(id), 'Тариф видалено.')}>Видалити</button>
        <button className="btn btn--glass" disabled={busy} onClick={() => setRemove(undefined)}>Скасувати</button>
      </div> : <button className="btn btn--glass" disabled={busy} onClick={() => setRemove(id)}>Видалити</button>}
    </div>)}
    <h2>Новий тариф</h2>
    <form onSubmit={submit}>
      <fieldset className="plan-form" disabled={busy || loading || !!error}>
        <label className="admin-field">Назва<input name="title" maxLength={100} required /></label>
        <label className="admin-field">Ціна, USD / місяць<input name="price" type="number" required min="0.01" step="0.01" /></label>
        <label className="admin-field">Умови<textarea name="description" rows={4} required maxLength={1000} /></label>
        <button className="btn" type="submit">Додати тариф</button>
      </fieldset>
    </form>
    <p role="status">{busy ? 'Зберігаємо…' : message}</p>
  </section>
}
