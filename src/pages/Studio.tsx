import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { useAppSelector } from '../app/hooks'
import { apiClient } from '../api/apiClient'
import { apiError } from '../api/apiError'
import { useHomeMovies } from '../features/movies/useHomeMovies'
import { canEditMovies, hasRole, ROLE_ADMIN } from '../features/auth/roles'
import { levelName, parseSubscription } from '../features/subscription/subscription.api'
import MovieVideoUpload from '../features/movies/MovieVideoUpload'
import MoviePosterUpload from '../features/movies/MoviePosterUpload'
import {useRef} from 'react'
import MoviePoster from '../components/MoviePoster'
import './Studio.css'

function memberPlan(value: unknown) {
  if (!value) return undefined
  try {
    const sub = parseSubscription(value)
    return sub.hasAccess ? sub.planName : undefined
  } catch {
    return undefined
  }
}

type Member = { id:string; name:string; email:string; plan?:string; since?:string; roles:string[] }
type Count = [string,number]

function aggregate(items: string[]): Count[] {
  const map = new Map<string,number>()
  for (const v of items) map.set(v, (map.get(v) || 0)+1)
  return [...map].sort((a,b)=>b[1]-a[1])
}

function Bars({title,values}: {title:string; values:Count[]}) {
  const sum = values.reduce((n,v)=>n+v[1],0)
  return <section className="dashboard-box"><h2>{title}</h2>
    {!sum && <p>Немає даних для цього розподілу.</p>}
    {values.slice(0,6).map(([label,n])=><div className="stat-line" key={label}>
      <span>{label}</span><span>{n} · {Math.round(100*n/sum)}%</span><progress value={n} max={sum}/></div>)}
  </section>
}

function Pager({page,total,change}:{page:number;total:number;change:(p:number)=>void}) {
  return <nav className="studio-pages"><span>Сторінка {page} з {total}</span>
    <button className="btn btn--glass" disabled={page<=1} onClick={()=>change(page-1)}>Назад</button>
    <button className="btn" disabled={page>=total} onClick={()=>change(page+1)}>Далі</button></nav>
}

function Members({list,reload,me}:{list:Member[];reload:()=>void;me:string}) {
  const [query,setQuery]=useState('')
  const [page,setPage]=useState(1)
  const [notice,report]=useState('')
  const [busy,save]=useState(false)
  const [sort,order]=useState(false)
  const [plan,choose]=useState(false)
  const rows=list.filter(v=>(!plan || v.plan) && (v.email+' '+v.name).toLowerCase().includes(query.trim().toLowerCase()))
  if(sort) rows.sort((a,b)=>a.name.localeCompare(b.name,'uk'))
  const total = Math.max(1,Math.ceil(rows.length/10))
  const current = Math.min(total,page)
  async function update(person:Member, role:string, remove:boolean) {
    if(busy || !window.confirm((remove?'Зняти':'Надати')+' роль '+role+' для '+person.name+'?'))return
    save(true)
    try {
      await apiClient.post('/api/User/'+(remove?'RemoveRole':'AddRole'),null,{params:{id:person.id,role}})
      report('Запит виконано. Користувачу потрібно увійти повторно.')
      reload()
    } catch(e) { report(apiError(e)) } finally { save(false) }
  }
  return <section className="members">
    <div className="studio-search"><input type="search" placeholder="Пошук користувача" aria-label="Пошук користувача" value={query} onChange={e=>{setQuery(e.target.value);setPage(1)}}/>
      <button aria-pressed={sort} className="btn btn--glass" onClick={()=>order(!sort)}>А–Я</button>
      <button className="btn" onClick={reload}>Оновити</button></div>
    <div className="studio-tabs"><button aria-pressed={!plan} onClick={()=>{choose(false);setPage(1)}}>Усі</button><button aria-pressed={plan} onClick={()=>{choose(true);setPage(1)}}>З підпискою</button><p role="status">{notice || 'Користувачі: '+rows.length}</p></div>
    {rows.slice((current-1)*10,current*10).map(p=><article className="member" key={p.id}>
      <b>{p.name.slice(0,1).toUpperCase()}</b><div><strong>{p.name}</strong><small>{p.email}</small></div>
      <span>{p.plan || 'Тариф не вказано'}</span>
      <span>{p.since ? new Date(p.since).toLocaleDateString('uk-UA') : '—'}</span>
      {p.email.toLowerCase()!==me.toLowerCase() && <details><summary>Ролі</summary>
        {['ContentManager','SubscriptionManager','SupportAgent'].map(r=><div key={r}>{r}
          <button disabled={busy} onClick={()=>update(p,r,false)}>Надати</button>
          <button disabled={busy} onClick={()=>update(p,r,true)}>Зняти</button>
        </div>)}</details>}
    </article>)}
    <Pager page={current} total={total} change={setPage}/>
  </section>
}

export default function Studio() {
  const {pathname} = useLocation()
  return <Panel key={pathname} view={pathname.split('/').pop() || ''}/>
}

function Panel({view}:{view:string}) {
  const session=useAppSelector(s=>s.auth.session)
  const admin=hasRole(session, ROLE_ADMIN)
  const {movies,isLoading,error,retryLoading}=useHomeMovies()
  const [members,set]=useState<Member[]>()
  const [fault,fail]=useState('')
  const [refresh,reload]=useState(0)
  const [query,search]=useState('')
  const [page,go]=useState(1)
  const [kind,kindTo]=useState('Все')
  const modal=useRef<HTMLDialogElement>(null)
  const [file,select]=useState<File>()
  const [target,targetTo]=useState('')
  const [problem,showProblem]=useState('')
  const showMembers=admin && ['users','overview','statistics'].includes(view)
  useEffect(()=>{
    if(!showMembers)return
    const controller=new AbortController()
    apiClient.get('/api/User/GetAll',{signal:controller.signal}).then(({data})=>{
      if(!Array.isArray(data))throw Error('Не вдалося прочитати список користувачів.')
      if(!controller.signal.aborted){
        set(data.filter(item=>item?.id).map(item=>({
          id:String(item.id), name:String(item.userName || item.email || 'Користувач'),
          email:String(item.email || ''), plan:memberPlan(item.subscription), since:item.createdAt,
          roles:Array.isArray(item.roles)?item.roles:[]
        })))
        fail('')
      }
    }).catch(e=>{if(!controller.signal.aborted)fail(apiError(e))})
    return ()=>controller.abort()
  },[showMembers,refresh])
  const retry = ()=>reload(i=>i+1)
  const warning = fault && <div role="alert">{fault} <button className="btn" onClick={retry}>Оновити</button></div>
  if(view==='users') return warning || (members ? <Members list={members} me={session?.email || ''} reload={retry}/> : <p role="status">Завантаження…</p>)
  if(error) return <p role="alert">{error} <button className="btn" onClick={retryLoading}>Спробувати ще раз</button></p>
  if(isLoading)return <p role="status">Завантаження…</p>
  const genres=aggregate(movies.flatMap(m=>m.genres))
  const plans=aggregate(movies.map(m=>m.planTitle || levelName(m.subscriptionLevel)))
  const posters=movies.filter(m=>m.hasPoster).length
  const videos=movies.filter(m=>m.hasVideo).length
  const editor=canEditMovies(session)
  const link=(id:string)=>editor?'/admin/movies/'+encodeURIComponent(id)+'/edit':'/movies/'+encodeURIComponent(id)
  const input=<input type="search" aria-label="Пошук" placeholder="Пошук за назвою…" value={query} onChange={e=>{search(e.target.value);go(1)}}/>
  if(view==='categories'){
    const visible=genres.filter(([name])=>name.toLowerCase().includes(query.trim().toLowerCase()))
    return <section className="dashboard-box taxonomy"><h2>Категорії</h2><p>Жанрів у каталозі: {genres.length}</p>
      <div className="studio-search">{input}{editor && <Link to="/admin/movies/new" className="btn">Додати +</Link>}</div>
      {!visible.length && <p>Категорій не знайдено.</p>}
      {visible.slice(7*(page-1),7*page).map(([name,n])=><Link className="category-row" key={name} to={'/catalog?genre='+encodeURIComponent(name.toLowerCase())}>
        <strong>{name}</strong><span>Позицій: {n}</span><span>Переглянути  ›</span></Link>)}
      <Pager page={page} total={Math.max(1,Math.ceil(visible.length/7))} change={go}/>
    </section>
  }
  if(view==='media'){
    const list=movies.filter(m=>kind==='Все' || (kind==='Відео'?m.hasVideo:m.hasPoster)).sort((a,b)=>(b.createdAt || '').localeCompare(a.createdAt || ''))
    const maxPages=Math.max(1,Math.ceil(list.length/4))
    const current=Math.min(page,maxPages)
    const info=movies.some(m=>m.hasVideo!==undefined)
    const count=movies.filter(m=>m.hasPoster || m.hasVideo).length
    function upload(f?:File){
      if(!editor || !f)return
      if(!/^image\/(png|jpeg|webp)$|^video\/(mp4|quicktime|webm)$/.test(f.type))return showProblem('Обери відео MP4, MOV, WebM або зображення JPG, PNG, WebP.')
      select(f);targetTo('');showProblem('')
      modal.current?.showModal()
    }
    return <section className="studio-library">
      <div className="studio-tabs">{['Все','Відео','Зображення'].map(k=><button key={k} aria-pressed={kind===k} onClick={()=>{kindTo(k);go(1)}}>{k}</button>)}</div>
      <div className="media-browser">
        <section className="dashboard-box"><h2>Сховище</h2>
          <div className="storage-total">Фільмів із медіа: {count} з {movies.length}<small>{Math.round(count*100/(movies.length||1))}% каталогу</small></div>
          <progress value={count} max={movies.length||1} aria-label="Частка фільмів із медіа"/>
          <div className="storage-split"><button onClick={()=>{kindTo('Відео');go(1)}}>▷ Відео: {info?videos:'—'}</button><button onClick={()=>{kindTo('Зображення');go(1)}}>▧ Зображення: {posters}</button></div>
          {editor && movies.length ? <label className="studio-drop" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();upload(e.dataTransfer.files[0])}}>
            <input type="file" aria-label="Обрати файл" accept="image/png,image/jpeg,image/webp,video/mp4,video/quicktime,video/webm" onChange={e=>{upload(e.target.files?.[0]);e.target.value=''}}/>
            <svg width="78" height="78" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M7 18H6a5 5 0 0 1-1-10 7 7 0 0 1 13.5 1A4.6 4.6 0 0 1 18 18h-1M12 21V11m-4 4 4-4 4 4"/></svg>
            <strong>Перетягніть або оберіть файл</strong><small>MP4, MOV, WebM, JPG, PNG або WebP</small>
          </label>:<p>{editor?'Спочатку додайте фільм.':'Додавати файли може контент-менеджер.'}</p>}
          {problem && <p role="alert">{problem}</p>}
        </section>
        <section className="dashboard-box"><h2>{list.some(m=>m.createdAt)?'Останні файли':'Медіафайли'}</h2>
          {!list.length && <p>Немає файлів цього типу.</p>}
          {list.slice(4*(current-1),4*current).map(m=><Link className="media-row" key={m.id} to={link(m.id)}>
            <div><MoviePoster movieId={m.id} hasPoster={m.hasPoster} title={m.title}/></div>
            <span>{m.title}<small>{[m.duration,m.hasPoster?'Зображення':'',m.hasVideo?'Відео':''].filter(Boolean).join(' · ') || m.year}</small></span>
            <em data-ready={!!(m.hasPoster || m.hasVideo)}>{m.hasPoster || m.hasVideo?'Додано':'Перевірити'}</em> ›
          </Link>)}
          <Pager page={current} total={maxPages} change={go}/>
        </section>
      </div>
      <dialog className="studio-upload" ref={modal} onClose={()=>{select(undefined);retryLoading()}}>
        <button className="close-pop" onClick={()=>modal.current?.close()} aria-label="Закрити">×</button>
        <h2>Додати файл</h2><p>{file?.name}</p>
        <select className="catalog-sort" aria-label="Фільм для завантаження" value={target} onChange={e=>targetTo(e.target.value)}>
          <option value="">Обери фільм</option>
          {movies.map(m=><option key={m.id} value={m.id}>{m.title} · {m.year}</option>)}
        </select>
        {file && target && (file.type.startsWith('image/')?<MoviePosterUpload movieId={target} initial={file}/>:<MovieVideoUpload key={target} movieId={target} initial={file}/>)}
      </dialog>
    </section>
  }
  const required=movies.filter(m=>!m.hasPoster || !m.duration || !m.genres.length || !m.country)
  const counts= [['Фільми й серіали',movies.length],['Користувачі',members?.length ?? '—'],['Жанри',genres.length],['З постером',posters],['З тарифом',movies.filter(m=>m.isPaid).length]]
  const years=aggregate(movies.map(m=>String(m.year))).sort(([a],[b])=>a.localeCompare(b)).slice(-12)
  const max=Math.max(...years.map(([,n])=>n),1)
  return <div className="studio-dashboard">{warning}
    <div className="stat-cards">{counts.map(([name,n])=><article key={name}><span>{name}</span><strong>{n}</strong></article>)}</div>
    <div className="studio-pair">
      <section className="dashboard-box"><h2>Фільми за роком випуску</h2>
        <div className="year-chart">{years.map(([year,n])=><span key={year}><strong>{n}</strong><b style={{height:150*n/max}}/>{year}</span>)}</div>
      </section>
      <Bars title="Тарифи фільмів" values={plans}/>
    </div>
    <div className="media-browser">
      <Bars title="Жанри" values={genres}/>
      <section className="dashboard-box"><h2>Потребує уваги</h2><p>Неповні дані фільмів</p>
        {required.slice(0,4).map(m=><Link className="category-row" key={m.id} to={link(m.id)}>{m.title}<small>{[!m.hasPoster && 'Постер',!m.duration && 'Тривалість',!m.genres.length && 'Жанр',!m.country && 'Країна'].filter(Boolean).join(', ')}</small></Link>)}
        {!required.length && <p>Усі дані заповнено.</p>}
      </section>
    </div>
    {view==='statistics' && <div className="media-browser">
      <Bars title="Країни" values={aggregate(movies.map(m=>m.country || 'Не вказано'))}/>
      <Bars title="Оцінки каталогу" values={aggregate(movies.map(m=>m.rating?Math.floor(m.rating)+' ★':'Без оцінки'))}/>
      {members && <Bars title="Підписки користувачів" values={aggregate(members.flatMap(m=>m.plan?[m.plan]:[]))}/>}
    </div>}
  </div>
}
