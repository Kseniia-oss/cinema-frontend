import { useRef } from 'react'
import { Link } from 'react-router'
import type { ApiMovie } from '../features/movies/movies.api'
import { useAppSelector } from '../app/hooks'
import { progress } from '../features/movies/watchProgress'
import MoviePoster from './MoviePoster'
import MovieCard from './MovieCard'
import './MovieRail.css'

interface MovieRailProps {
  id: string
  title: string
  movies: ApiMovie[]
}

export default function MovieRail({ id, title, movies }: MovieRailProps) {
  const account = useAppSelector(s => s.auth.session?.email)
  const positions = id === 'continue' && account ? progress(account) : {}
  const track = useRef<HTMLDivElement>(null)

  function scroll(direction: 1 | -1) {
    const el = track.current
    if (el) el.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: 'smooth' })
  }

  if (movies.length === 0) return null

  return (
    <section id={id} className="rail" aria-labelledby={`${id}-title`}>
      <div className="rail-heading">
        <h2 id={`${id}-title`}>{title}</h2>
        {id !== 'continue' && <Link to={id==='saved'?'/favorites':id==='popular'?'/popular':id==='new'?'/new':id==='recommended'?'/recommendations':'/catalog'} className="rail-more" >Більше →</Link>}
      </div>

      <div className="rail-body">
        <button type="button" className="rail-arrow rail-arrow--prev" aria-label="Назад" onClick={() => scroll(-1)}>‹</button>
        <div className="rail-track" ref={track}>
          {movies.map((movie) => (
            <div className="rail-item" key={movie.id}>
              {id === 'continue' && positions[movie.id] ? <Link className="resume-card" to={'/movies/'+encodeURIComponent(movie.id)+'?play=1'}>
                <MoviePoster movieId={movie.id} title={movie.title} hasPoster={movie.hasPoster}/>
                <span><strong>{movie.title}</strong>
                  <small>{Math.floor(positions[movie.id].seconds/60)}:{String(Math.floor(positions[movie.id].seconds%60)).padStart(2,'0')}</small>
                  <progress aria-label="Переглянуто" max={positions[movie.id].duration || movie.durationSeconds || positions[movie.id].seconds} value={positions[movie.id].seconds}/>
                </span>
              </Link> : <MovieCard movie={movie} />}
            </div>
          ))}
        </div>
        <button type="button" className="rail-arrow rail-arrow--next" aria-label="Далі" onClick={() => scroll(1)}>›</button>
      </div>
    </section>
  )
}
