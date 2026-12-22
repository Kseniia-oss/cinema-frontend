import { useRef, useState } from 'react'
import { Link } from 'react-router'
import type { ApiMovie } from '../features/movies/movies.api'
import MoviePoster from './MoviePoster'
import './HeroCarousel.css'

const art = [
  ['lake', 'Кришталеве озеро'],
  ['ward', 'Відділення F'],
  ['avatar', 'Аватар'],
  ['far', 'Людина-павук: Далеко від дому'],
  ['tulsa', 'Король Талси'],
]
const slots = ['farleft','left','center','right','farright']
export default function HeroCarousel({ movies }: { movies: ApiMovie[] }) {
  const [slide, select] = useState(0)
  const start = useRef<[number,number] | null>(null)
  if (!movies.length) return null
  const posters = movies.filter(movie => movie.hasPoster !== false)
  const useArt = posters.length < slots.length
  const list = useArt ? movies : posters.slice(0, 6)
  const at = (offset: number) => (slide + offset + list.length * 2) % list.length
  const move = (n: number) => select((slide + n + list.length * art.length) % (list.length * art.length))
  const mobile = list[at(0)]
  return <section className="feature-hero" aria-label="Фільм у фокусі" aria-roledescription="карусель">
    <div className="fan">
      {slots.map((slot,i)=>{
        const [file,title] = art[(slide + i + art.length - 2) % art.length]
        const m = useArt ? movies.find(movie => movie.title === title) : list[at(i - 2)]
        const className = 'cover cover-' + slot
        const cover = useArt ? <img className="poster-img" src={'/astera/' + file + '.png'} alt=""/> :
          m && <MoviePoster key={m.id} movieId={m.id} title={m.title}/>
        return m ? <Link key={slot} className={className} to={'/movies/'+encodeURIComponent(m.id)} aria-label={m.title}>{cover}</Link>
          : <div key={slot} className={className}>{cover}</div>
      })}
      <span className="sr-only" aria-live="polite">{useArt ? art[slide%art.length][1] : mobile.title}</span>
    </div>
    <div className="feature-mobile" onTouchStart={e=>{
      const t=e.touches[0]
      start.current=e.touches.length===1?[t.clientX,t.clientY]:null
    }} onTouchCancel={()=>{start.current=null}} onTouchEnd={e=>{
      const first=start.current
      start.current=null
      if(!first || list.length<2)return
      const t=e.changedTouches[0],dx=t.clientX-first[0]
      if(Math.abs(dx)>38 && Math.abs(dx)>Math.abs(t.clientY-first[1])*1.5)move(dx<0?1:-1)
    }}>
      <MoviePoster key={mobile.id} movieId={mobile.id} hasPoster={mobile.hasPoster} title={mobile.title}/>
      <div className="feature-copy">
        <h1>{mobile.title}</h1>
        <p>{[mobile.genres.join(', '),mobile.year].filter(Boolean).join(' · ')}</p>
        <div><Link className="btn" to={'/movies/'+encodeURIComponent(mobile.id)+'?play=1'}>Дивитись<svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14"><path d="M3 1.5 12 7 3 12.5Z" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round"/></svg></Link>
          <Link className="btn btn--glass" to={'/movies/'+encodeURIComponent(mobile.id)}>Детальніше</Link></div>
      </div>
    </div>
    <div className={list.length>1 ? "" : "desktop-arrows"}><button type="button" className="rail-arrow rail-arrow--prev" aria-label="Попередній фільм" onClick={()=>move(-1)}>‹</button>
      <button type="button" className="rail-arrow rail-arrow--next" aria-label="Наступний фільм" onClick={()=>move(1)}>›</button></div>
  </section>
}
