import { logAction } from '../features/activity'
import { useAppSelector } from '../app/hooks'
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import HomeCast from '../features/movies/HomeCast'
import { useHomeMovies } from '../features/movies/useHomeMovies'
import MoviePoster from '../components/MoviePoster'
import Pagination from '../components/Pagination'
import './Share.css'

export function PeoplePage() {
  const {movies, isLoading, error}=useHomeMovies()
  return <div className="people-page">
    {isLoading||error ? <p role="status">{error||'Завантажуємо…'}</p> : <HomeCast movies={movies} directory/>}
  </div>
}

export function TogetherPage(){
  const {movies,isLoading,error,retryLoading}=useHomeMovies()
  const [params]=useSearchParams()
  const seed=params.getAll('film').slice(0,4)
  return <Collection key={params.toString()} {...{movies,isLoading,error,retryLoading,seed}} mode={params.has('join')?'join':params.has('list')?'list':'create'}/>
}

function Collection({movies,isLoading,error,retryLoading,seed,mode}:Pick<ReturnType<typeof useHomeMovies>,'movies'|'isLoading'|'error'|'retryLoading'>&{seed:string[];mode:string}){
  const email=useAppSelector(s=>s.auth.session?.email)
  const navigate=useNavigate()
  const [selected,pick]=useState([...new Set(seed)])
  const [search,find]=useState('')
  const [tab,choose]=useState(0)
  const [page,change]=useState(1)
  const [value,setValue]=useState('')
  const [notice,show]=useState('')
  const [ready,preview]=useState(false)
  const list=selected.flatMap(id=>movies.filter(m=>m.id===id))
  const sorted=movies.filter(m=>m.title.toLowerCase().includes(search.trim().toLowerCase()))
  if(tab===1)sorted.sort((a,b)=>(b.rating||0)-(a.rating||0))
  if(tab===2)sorted.sort((a,b)=>b.year-a.year)
  const pages=Math.max(1,Math.ceil(sorted.length/8))
  const current=Math.min(pages,page)
  const direct=(id:string)=>'/movies/'+encodeURIComponent(id)+'?play=1'
  const url=location.origin+(list.length===1?direct(list[0].id):'/together?list=1'+list.map(m=>'&film='+encodeURIComponent(m.id)).join(''))
  function openInvite(){
    try {
      const link=new URL(value)
      const ids=link.searchParams.getAll('film')
      if(link.origin===location.origin){
        if(/^\/movies\/[\w-]+$/.test(link.pathname))return navigate(link.pathname+'?play=1')
        if(link.pathname==='/together' && link.searchParams.has('list') && ids.length && ids.length<=4 && ids.every(id=>/^[\w-]+$/.test(id)))return navigate(link.pathname+link.search)
      }
    } catch {show('Перевір посилання.')}
    show('Встав посилання на фільм або добірку Astera.')
  }
  async function copy(){
    try {
      await navigator.clipboard.writeText(url)
      list.forEach(m=>logAction(email,'share',m.id))
      show('Посилання скопійовано.')
    } catch {show('Виділи й скопіюй адресу вручну.')}
  }
  function toggle(id:string){
    if(selected.length===1 && selected.includes(id))preview(false)
    if(selected.includes(id))pick(selected.filter(i=>i!==id))
    else if(list.length<4)pick([...list.map(m=>m.id),id])
    else return show('Можна обрати до чотирьох фільмів.')
    show('')
  }
  if(mode==='join')return <section className="invite-view"><form className="invite-form" onSubmit={e=>{e.preventDefault();openInvite()}}>
    <h1>Відкрити запрошення</h1><label>Посилання<input className="catalog-sort" required type="url" value={value} onChange={e=>setValue(e.target.value)} placeholder="Встав посилання"/></label>
    <button className="btn">Відкрити</button><p role="status">{notice}</p>
    <Link className="btn btn--glass" to="/together">Створити свою добірку</Link>
  </form></section>
  if(isLoading||error)return <div className="state-box" role="status">{error||'Завантажуємо фільми…'}{error&&<button className="btn" onClick={retryLoading}>Оновити</button>}</div>
  const shared=mode==='list'
  return <div className="share">
    <h1>{shared?'Добірка для тебе':'Що будемо дивитися?'}</h1>
    <div className="share-progress"><h2>{shared?'Фільми в добірці':ready?'Посилання для друзів':'Оберіть фільми'}</h2>
      {!shared&&<div>Крок {ready?2:1} з 2<div><i/><i data-on={ready}/></div></div>}
    </div>
    <div className="share-layout">
      <section>
      {!shared&& <div className="share-search">{['Усі','За рейтингом','Нові'].map((title,i)=><button key={title} type="button" aria-pressed={tab===i} onClick={()=>{choose(i);change(1)}}>{title}</button>)}
        <input className="catalog-sort" type="search" aria-label="Пошук" placeholder="Пошук за назвою.." value={search} onChange={e=>{find(e.target.value);change(1)}}/></div>}
      <div className="share-grid">
        {(shared?list:sorted.slice((current-1)*8,8*current)).map(m=><button className="movie-card" key={m.id} aria-pressed={shared?undefined:selected.includes(m.id)} onClick={()=>shared?navigate(direct(m.id)):toggle(m.id)}>
          <MoviePoster movieId={m.id} hasPoster={m.hasPoster} title={m.title}/>
          <span className="movie-card-shade"/><span className="movie-card-info">
            {m.duration&&<span className="movie-card-paid">{m.duration}</span>}
            <strong className="movie-card-title">{m.title}</strong><span className="movie-card-year">{[m.genres[0],m.year].filter(Boolean).join(' · ')}</span>
          </span>
          {!!m.rating&&<span className="movie-card-rating"><span>★</span>{m.rating.toFixed(1)}</span>}
        </button>)}
      </div>
      {shared&&list.length!==seed.length&&<p role="status">Деякі фільми з добірки недоступні.</p>}
      {!shared&&(!sorted.length?<p>Нічого не знайдено.</p>:<Pagination page={current} totalPages={pages} setPage={change}/>)}
      </section>
      <aside>
        <strong>{shared?'Перегляд': 'Обрані фільми:'}</strong>
        {!list.length && !shared && <div className="share-empty"><img src="/astera/room.svg" width="66" alt=""/>Тут з’являться обрані фільми</div>}
        {list.map(m=><div key={m.id} className="queue-row"><div><MoviePoster movieId={m.id} title={m.title} hasPoster={m.hasPoster}/></div>
          <Link to={direct(m.id)}>{m.title}<small>{[m.genres[0],m.year,m.duration].filter(Boolean).join(' · ')}</small></Link>
          {!shared&&<button aria-label={'Прибрати '+m.title} onClick={()=>toggle(m.id)}>×</button>}</div>)}
        <footer>
          <span role="status">{notice}</span>
          {shared||ready?<><p>Кожен дивиться у своєму акаунті й керує переглядом самостійно.</p>
            {shared?<Link className="btn" to="/together">Створити добірку</Link>:<>
              <input readOnly aria-label="Посилання" className="catalog-sort" value={url} onFocus={e=>e.target.select()}/>
              <button className="btn" disabled={!list.length} onClick={copy}>Скопіювати посилання</button>
              <button className="btn btn--glass" onClick={()=>{preview(false);show('')}}>Назад</button></>}
          </>:<><p>Обрано {list.length} з 4</p><button className="btn" disabled={!list.length} onClick={()=>{preview(true);show('')}}>Далі</button></>}
        </footer>
      </aside>
    </div>
  </div>
}
