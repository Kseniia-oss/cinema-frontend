import { levelName } from '../features/subscription/subscription.api'
import { Link } from 'react-router'
import type { ApiMovie } from '../features/movies/movies.api'
import MoviePoster from './MoviePoster'
import FavoriteButton from './FavoriteButton'
import './MovieCard.css'

export default function MovieCard({ movie }: { movie: ApiMovie }) {
  const title = movie.title.trim() || 'Без назви'
  const rating = movie.rating ? movie.rating.toFixed(1) : null

  return (
    <article className="movie-card">
      <Link
        to={`/movies/${encodeURIComponent(movie.id)}`}
        className="movie-card-link"
        aria-label={`Відкрити фільм «${title}»`}
      >
        <MoviePoster key={movie.id} hasPoster={movie.hasPoster} movieId={movie.id} title={title} />
        <span className="movie-card-shade" aria-hidden="true" />

        {rating && (
          <span className="movie-card-rating" aria-label={`Рейтинг: ${rating}`}>
            <span aria-hidden="true">★</span> {rating}
          </span>
        )}

        <span className="movie-card-info">
          {movie.isPaid && <span className="movie-card-paid" aria-label={`Фільм за підпискою ${levelName(movie.subscriptionLevel)}`}>{levelName(movie.subscriptionLevel)}</span>}

          {!movie.isPaid && movie.duration && <span className="movie-card-paid">{movie.duration}</span>}
          <span className="movie-card-title" title={title}>{title}</span>
          <span className="movie-card-year">
            {[movie.genres[0],movie.year || ''].filter(Boolean).join(' · ')}
          </span>
        </span>
      </Link>
      <FavoriteButton movieId={movie.id} title={title} />
    </article>
  )
}
