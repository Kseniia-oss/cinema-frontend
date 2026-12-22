import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useAppSelector } from '../app/hooks'
import { useActivity, updateActivity, logAction } from '../features/activity'

export default function FilmReviews({film}: {film: string}) {
  const session = useAppSelector(s=>s.auth.session)
  const { reviews } = useActivity(session?.email)
  const review = reviews.find(r=>r.film === film)
  const [stars, rate] = useState(review?.stars || 0)
  const [body, change] = useState(review?.body || '')
  const [editing, edit] = useState(!review)
  const [message, say] = useState('')
  const entry = (e: FormEvent) => {
    e.preventDefault()
    if (!session || !stars) return say('Обери оцінку від 1 до 5.')
    if (!updateActivity(session.email, a=>({reviews:[{film,stars,body:body.trim(),date:Date.now()}, ...a.reviews.filter(r=>r.film!==film)]}))) return say('Не вдалося зберегти відгук.')
    logAction(session.email,'rating',film)
    say('Збережено в цьому браузері.')
    edit(false)
  }
  return <section className="film-reviews" id="reviews"><h2>Відгуки</h2>
    <div className="glass">
      {session && review && !editing && <article>
        <b>{session.userName.slice(0,1).toUpperCase()}</b><div>
          <strong>{session.userName} · {review.stars} / 5 ★</strong>
          <time>{new Date(review.date).toLocaleDateString('uk-UA')}</time>
          <p>{review.body}</p>
          <button onClick={()=>edit(true)}>Редагувати</button>
          <button onClick={()=>{
            if (updateActivity(session.email, a=>({reviews:a.reviews.filter(r=>r.film!==film)}))) {
              rate(0); change(''); edit(true); say('Відгук видалено.')
            } else say('Не вдалося видалити відгук.')
          }}>Видалити</button>
        </div></article>}
      {!session ? <Link to={'/login?next='+encodeURIComponent('/movies/'+film)}>Увійти, щоб оцінити фільм</Link> :
        editing && <form onSubmit={entry}>
          <div role="group" aria-label="Моя оцінка">{[1,2,3,4,5].map(i=>
            <button type="button" key={i} aria-label={i+' з 5'} aria-pressed={stars===i} data-filled={stars>=i} onClick={()=>rate(i)}>★</button>)}</div>
          <div className="review-compose"><input maxLength={1500} placeholder="Поділіться своїми враженнями…" aria-label="Мій відгук" value={body} onChange={e=>change(e.target.value)}/>
            <button className="btn" type="submit" aria-label="Зберегти відгук"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M2 10 22 2l-8 20-3-9-9-3ZM11 13 22 2"/></svg></button></div>
        </form>}
      {session && <small role="status">{message || 'Твоя оцінка й текст видимі лише тобі в цьому браузері.'}</small>}
    </div>
  </section>
}
