import { portrait } from './participants.api'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { apiClient } from '../../api/apiClient'
import type { ApiMovie } from './movies.api'
import Pagination from '../../components/Pagination'
import MovieRail from '../../components/MovieRail'
import copy from './cast.json'

type Entry = { id: string; name: string; films:string[]; photo?:string; bio?:string }
function Portrait({p}:{p:Entry}){
  return p.photo?<img src={p.photo} alt=""/>:<span className="cast-monogram">{p.name.split(/\s+/).slice(0,2).map(w=>w[0]).join('')}</span>
}

export default function HomeCast({movies,directory=false}:{movies:ApiMovie[];directory?:boolean}) {
  const {person}=useParams()
  const [people,setPeople]=useState<Entry[]|null>(null)
  const [query,search]=useState('')
  const [sort,order]=useState('default')
  const [page,pageTo]=useState(1)
  const [failed,fail]=useState(false)
  useEffect(()=>{
    const c = new AbortController()
    Promise.all([apiClient.get('/api/Participant/GetAll',{signal:c.signal}),apiClient.get('/api/FilmParticipationController/GetAll',{signal:c.signal})])
      .then(([a,b])=>{
        if(c.signal.aborted) return
        if(!Array.isArray(a.data)||!Array.isArray(b.data)) throw Error()
        const result=new Map<string,Entry>()
        for(const p of a.data){
          const id=String(p?.id??p?.participantId??'')
          if(id&&typeof p?.fullName==='string'&&p.fullName.trim()) result.set(id,{id,name:p.fullName.trim(),photo:portrait(p.photoUrl ?? p.imageUrl ?? p.avatar),films:[],bio:typeof p.biography==='string'?p.biography:''})
        }
        for(const link of b.data){
          const p=result.get(String(link?.participantId??link?.participant?.id))
          const film=String(link?.filmId??link?.film?.id??'')
          if(p&&film&&!p.films.includes(film))p.films.push(film)
        }
        setPeople([...result.values()])
      }).catch(()=>{if(!c.signal.aborted)fail(true)})
    return ()=>c.abort()
  },[])
  if(failed||!people||!people.length) return directory?<p role="status">{failed?'Не вдалося отримати список акторів.':people?'Список акторів поки порожній.':'Завантажуємо…'}</p>:null
  if(directory&&person){
    const p=people.find(a=>a.id===person)
    if(!p)return <Link to="/actors">До списку акторів</Link>
    const related=movies.filter(m=>p.films.includes(m.id))
    return <>
      <h1 className="catalog-title">{p.name}</h1>
      <article className="person-info"><div><Portrait p={p}/></div><p>{p.bio|| (related.length ? 'Фільмографія: '+related.map(m=>m.title).join(', ') : 'Фільмів за участю цієї людини в каталозі поки немає.')}</p></article>
      <MovieRail id="cast" movies={related} title={'Фільми з '+p.name}/>
      <Link className="btn btn--glass" to="/actors">Усі актори</Link>
    </>
  }
  const result=people.filter(p=>p.name.toLowerCase().includes(query.toLowerCase().trim()))
  if(sort==='name')result.sort((a,b)=>a.name.localeCompare(b.name,'uk'))
  if(sort==='films')result.sort((a,b)=>b.films.length-a.films.length)
  return <section className="home-cast">
    {directory?<>
      <h1 className="catalog-title">Актори</h1>
      <div className="cast-banner"><h2>За кожною історією — свій актор</h2><p>{copy[4474]}</p></div>
      <div className="catalog-toolbar favorites-tools">
        <label className="catalog-search"><img src="/astera/search.svg" width="18" alt=""/><input type="search" placeholder="Пошук за іменем..." aria-label="Пошук за іменем" value={query} onChange={e=>{search(e.target.value);pageTo(1)}}/></label>
        <select className="catalog-sort" aria-label="Сортування" value={sort} onChange={e=>{order(e.target.value);pageTo(1)}}>
          <option value="default">Сортування</option><option value="name">За іменем</option><option value="films">За кількістю фільмів</option>
        </select>
      </div>
    </>:<h2><Link to="/actors">Актори</Link></h2>}
    {!result.length&&<p role="status">Нічого не знайдено</p>}
    <ul>{result.slice((page-1)*18,directory?page*18:6).map(p=><li key={p.id}><Link to={'/actors/'+encodeURIComponent(p.id)}>
      <Portrait p={p}/><strong>{p.name}</strong>
    </Link></li>)}</ul>
    {directory&&<Pagination page={page} totalPages={Math.ceil(result.length/18)} setPage={pageTo}/>}
  </section>
}
