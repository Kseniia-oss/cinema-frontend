import { Link, useParams, useSearchParams } from 'react-router'
import MoviePoster from '../components/MoviePoster'
import FavoriteButton from '../components/FavoriteButton'
import MovieParticipants from '../features/movies/MovieParticipants'
import MovieTrailers from '../features/movies/MovieTrailers'
import MovieVideoPlayer from '../features/movies/MovieVideoPlayer'
import { useMovie } from '../features/movies/useMovie'
import './MovieDetailsPage.css'

export default function MovieDetailsPage() {
  const [query] = useSearchParams()
  const { id } = useParams()
  const { movie, loading, error, retry } = useMovie(id)

  return (
    <section className="details-page">
      <Link to="/catalog" className="details-back">← До каталогу</Link>

      {loading && <div className="state-box" role="status"><p>Завантажуємо фільм…</p></div>}

      {error && (
        <div className="state-box">
          <h3>Не вдалося відкрити фільм</h3>
          <p role="alert">{error}</p>
          <button type="button" className="btn" onClick={retry}>Спробувати ще раз</button>
        </div>
      )}

      {movie && (
        <>
          <article className="details-main">
            <div className="details-poster">
              <MoviePoster movieId={movie.id} title={movie.title} />
            </div>

            <div className="details-info">
              <h1>{movie.title.trim() || 'Без назви'}</h1>

              <ul className="details-meta">
                <li>{movie.year > 0 ? movie.year : 'Рік не вказано'}</li>
                {movie.genres.map(g => <li key={g}>{g}</li>)}
                <li className="details-rating">
                  <span aria-hidden="true">★</span> {movie.rating?.toFixed(1) ?? '—'}
                </li>
              </ul>

              <p className="details-description">
                {movie.description.trim() || 'Опис поки відсутній.'}
              </p>

              <div className="details-actions">
                <FavoriteButton movieId={movie.id} title={movie.title} variant="full" />
              </div>
            </div>
          </article>

          <div className="details-media glass">
            <MovieParticipants movieId={movie.id} />
          </div>
          <div className="details-media glass">
            <MovieVideoPlayer autoOpen={query.get('play') === '1'} key={movie.id} movieId={movie.id} />
          </div>
          <div className="details-media glass">
            <MovieTrailers movieId={movie.id} />
          </div>
        </>
      )}
    </section>
  )
}
