import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import HomeCast from '../features/movies/HomeCast'
import { useHomeMovies } from '../features/movies/useHomeMovies'
import MovieRail from '../components/MovieRail'

export function PeoplePage() {
  const {movies, isLoading, error}=useHomeMovies()
  return <div className="people-page">
    {isLoading||error ? <p role="status">{error||'Завантажуємо…'}</p> : <HomeCast movies={movies} directory/>}
  </div>
}

export function TogetherPage() {
  const {movies, isLoading, error}=useHomeMovies()
  const [params]=useSearchParams()
  const join=params.has('join')
  const navigate=useNavigate()
  const [id,pick]=useState('')
  const [value,setValue]=useState('')
  const [notice,show]=useState('')
  const film=id||movies[0]?.id
  const invite=film?location.origin+'/movies/'+encodeURIComponent(film)+'?play=1':''
  async function act(){
    if(join){
      try {
        const url=new URL(value)
        if(url.origin===location.origin && /^\/movies\/[\w-]+$/.test(url.pathname)){
          navigate(url.pathname+'?play=1')
          return
        }
      } catch { show('Перевір посилання на фільм.') }
      show('Встав посилання на фільм із цього сайту.')
      return
    }
    try{await navigator.clipboard.writeText(invite);show('Посилання скопійовано.')} catch {show('Виділи й скопіюй адресу вручну.')}
  }
  return <div className="together">
    <div><h1 className="catalog-title">Кімната</h1>
    <section className="room-preview">
      <div><h2>Дивитися разом!</h2>

        {!join && <select className="catalog-sort" aria-label="Вибери фільм" value={film||''} onChange={e=>{pick(e.target.value);show('')}}>{movies.map(m=><option key={m.id} value={m.id}>{m.title}</option>)}</select>}
        <input className="catalog-sort" type="url" aria-label="Посилання на фільм" placeholder="Встав посилання" readOnly={!join} value={join?value:invite} onChange={e=>setValue(e.target.value)}/>
        <div><button className="btn" onClick={act} disabled={!join&&!invite}>{join?'Приєднатися':'Скопіювати'}</button>
          <Link onClick={()=>show('')} className="btn btn--glass" to={join?'/together':'/together?join=1'}>{join?'Створити':'Приєднатися'}</Link></div>
        <span role="status">{notice || (isLoading?'Завантажуємо…':error)}</span>
      </div>
    </section></div>
    <MovieRail movies={movies.slice(0,12)} id="popular" title="Популярне"/>
  </div>
}
