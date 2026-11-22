import { useState } from 'react'
import { Link } from 'react-router'
import type { ApiMovie } from '../features/movies/movies.api'
import MoviePoster from './MoviePoster'
import './HeroCarousel.css'

export default function HeroCarousel({ movies }: { movies: ApiMovie[] }) {
  const [slide, select] = useState(0)
  if (!movies.length) return null
  const index = slide % movies.length
  const movie = movies[index]
  const url = '/movies/' + encodeURIComponent(movie.id)
  const move = (d: number) => select((index + d + movies.length) % movies.length)
  return <section className="feature-hero" aria-label="Фільм у фокусі" aria-roledescription="карусель">
    <div className="feature-art"><MoviePoster key={movie.id} movieId={movie.id} title={movie.title} /></div>
    <div className="feature-copy" aria-live="polite">
      <p className="feature-kicker">Astera · У фокусі</p>
      <h1>{movie.title || 'Без назви'}</h1>
      <p>{[...movie.genres, movie.year].filter(Boolean).join(' · ')}</p>
      <div className="feature-actions"><Link className="btn" to={url + '?play=1'}>Дивитись</Link><Link className="btn btn--glass" to={url}>Детальніше</Link></div>
    </div>
    {movies.length > 1 && <div className="feature-controls">
      <button type="button" aria-label="Попередній фільм" onClick={() => move(-1)}>‹</button>
      <span>{String(index + 1).padStart(2, '0')} / {String(movies.length).padStart(2, '0')}</span>
      <button type="button" aria-label="Наступний фільм" onClick={() => move(1)}>›</button>
    </div>}
  </section>
}
