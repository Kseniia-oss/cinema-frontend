import { useState } from 'react'
import { Link } from 'react-router'
import { summary, updateActivity, useActivity } from '../features/activity'
import type { ApiMovie } from '../features/movies/movies.api'
import MovieRail from '../components/MovieRail'
import MoviePoster from '../components/MoviePoster'
import './ActivityPanels.css'

type Stats = ReturnType<typeof summary>

function Choices({ labels, active, set }: { labels: string[]; active: number; set: (n: number) => void }) {
  return <div className="activity-tabs">{labels.map((name, i) =>
    <button key={name} type="button" aria-pressed={active === i} onClick={() => set(i)}>{name}</button>)}</div>
}

export function Quests({ stats }: { stats: Stats }) {
  return <div className="quests" id="quests">
    <section>
      <header><h2>Щоденні завдання</h2><small>{stats.tasks.filter(([, n, goal]) => n >= goal).length} / 4 виконано</small></header>
      {stats.tasks.map(([title, count, goal, xp]) =>
        <div key={title} className="quest-line"><b data-done={count >= goal}>{count >= goal ? '✓' : ''}</b>
          <span>{title}</span><small>{Math.min(goal,count)} / {goal}</small><small>+ {xp} XP <i>★</i></small></div>)}
    </section>
    <section>
      <h2>Щотижневий челендж</h2><p>Перегляньте 10 годин фільмів цього тижня</p>
      <div className="weekly"><small>◷ {Math.floor(stats.until/24)} дн. {stats.until%24} год.</small>
        <progress value={stats.hours} max={10}/><small>{Math.min(10, stats.hours).toFixed(1)} / 10</small>
      </div>
      <b className="bonus">+ 150 XP <i>★</i></b>
    </section>
  </div>
}

export function Trophies({ stats, email, settings, preview }: { stats: Stats; email: string; settings: boolean; preview?: boolean }) {
  const [tab, select] = useState(1)
  const [prize, choose] = useState(1)
  const [message, say] = useState('')
  const { frame } = useActivity(email)
  const medals = stats.medals.map(([name, unlocked, condition],i) => ({name, unlocked, condition, i}))
  const filter = (unlocked: boolean, n: number) => n === 1 || unlocked === (n === 0)
  function apply(i: number) {
    say(updateActivity(email, () => ({frame: frame === i ? -1 : i})) ? frame === i ? 'Рамку знято' : 'Рамку застосовано на цьому пристрої' : 'Не вдалося зберегти рамку.')
  }
  const tabs = ['Отримані','Усі','Заблоковані']
  return <>
    <section id="achievements" className="trophies">
      <h2>{settings ? 'Рамка профілю' : 'Мої досягнення'}</h2>
      {!settings && <Choices labels={tabs} active={tab} set={select}/>}
      <div className="trophy-grid">
        {medals.filter(m=>filter(m.unlocked,tab)).map(({i,name,unlocked,condition}) =>
          <article key={name} data-locked={!unlocked} title={condition}>
            <small>{unlocked ? 'Отримано' : 'Заблоковано'}</small>
            <img src={'/astera/'+(settings?'frame':'medal')+i+'.webp'} alt={name}/>
            {settings ? <button className="btn" onClick={()=>apply(i)} disabled={!unlocked}>{frame === i ? 'Зняти' : 'Використати'}</button> : <strong>{name}</strong>}
            <button className="reward-info" aria-label={name+': '+condition} onClick={()=>say(name+' · '+condition)}/>
          </article>)}
        {!medals.some(m=>filter(m.unlocked,tab)) && <p>Усі досягнення відкрито.</p>}
      </div>
      {message && <p role="status">{message}</p>}
    </section>
    {!preview && !settings && <section className="trophies">
      <h2>Нагороди</h2>
      <Choices labels={tabs} active={prize} set={choose}/>
      <div className="reward-grid">
        {medals.filter(m=>filter(m.unlocked,prize)).slice(0,3).map(({name,unlocked,i,condition})=>
          <article key={name} data-locked={!unlocked}>
            <img width="90" height="90" alt="" src={'/astera/frame'+i+'.webp'}/>
            <div><strong>Рамка профілю</strong>
            {unlocked ? <button className="btn" onClick={()=>apply(i)}>{frame === i ? 'Зняти' : 'Використати'}</button> : <span>{condition}</span>}</div>
            <small>{unlocked?'Отримано':'У процесі'}</small>
          </article>)}
        {!medals.some(m=>filter(m.unlocked,prize)) && <p>Усі нагороди отримано.</p>}
      </div>
    </section>}
  </>
}

export function ViewerLists({movies,saved,email,stats}: {movies: ApiMovie[]; saved: ApiMovie[]; email: string; stats: Stats}) {
  const [tab,setTab] = useState(0)
  const activity = useActivity(email)
  const shared = new Set(activity.entries.filter(e=>e.kind==='share').map(e=>e.film))
  const list = [saved, movies.filter(m => activity.reviews.some(r=>r.film===m.id)), movies.filter(m=>stats.completed.has(m.id))][tab]
  return <>
    <section className="viewer-lists" id="my-lists">
      <h2>Мої списки</h2>
      <Choices labels={['Хочу переглянути','Оцінені','Переглянуті']} active={tab} set={setTab}/>
      {list.length ? <MovieRail id="saved" title="Мої фільми" movies={list}/> : <p>У цьому списку ще немає фільмів. <Link to="/catalog">До каталогу</Link></p>}
    </section>
    <section className="shared-list"><h2>Мої запрошення</h2><div>
      {movies.filter(m=>shared.has(m.id)).map(m=><Link key={m.id} to={'/together?film='+encodeURIComponent(m.id)}>
        <MoviePoster movieId={m.id} hasPoster={m.hasPoster} title={m.title}/><span>{m.title}<small>Поділитися ще раз</small></span></Link>)}
      <Link to="/together"><img src="/astera/friends.webp" alt=""/><span>Поділитися фільмом<small>Створити посилання →</small></span></Link>
    </div></section>
  </>
}
