import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { apiClient } from '../../api/apiClient'
import type { ApiMovie } from './movies.api'

type Entry = { id: string; name: string; movie: ApiMovie; role: string }
export default function HomeCast({ movies }: { movies: ApiMovie[] }) {
  const [people, setPeople] = useState<Entry[]>([])
  useEffect(() => {
    const c = new AbortController()
    Promise.all([apiClient.get('/api/Participant/GetAll',{signal:c.signal}),apiClient.get('/api/FilmParticipationController/GetAll',{signal:c.signal})])
      .then(([a,b]) => {
        if (!Array.isArray(a.data) || !Array.isArray(b.data) || c.signal.aborted) return
        const films = new Map(movies.map(m=>[m.id,m])), result = new Map<string,Entry>()
        const names = new Map<string,string>(a.data.filter(x=>x && typeof x.fullName === 'string').map(x=>[String(x.id ?? x.participantId),x.fullName.trim()]))
        for (const link of b.data) {
          if (!link) continue
          const id = String(link.participantId ?? link.participant?.id), name = names.get(id), movie = films.get(String(link.filmId ?? link.film?.id))
          if (name && movie && !result.has(id) && typeof link.participantRole==='string') result.set(id,{id,name,movie,role:link.participantRole})
          if (result.size===8) break
        }
        setPeople([...result.values()])
      }).catch(()=>{})
    return () => c.abort()
  },[movies])
  if (!people.length) return null
  return <section className="home-cast" aria-labelledby="home-cast-title">
    <h2 id="home-cast-title">Люди в кіно</h2>
    <ul>{people.map(p=><li key={p.id}><Link to={'/movies/'+encodeURIComponent(p.movie.id)} aria-label={p.name+' — '+p.role+' · '+p.movie.title}>
      <span aria-hidden="true" className="cast-monogram">{p.name.split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0]).join('')}</span>
      <strong>{p.name}</strong><small>{p.role}</small>
    </Link></li>)}</ul></section>
}
