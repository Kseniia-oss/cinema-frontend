import { useAppDispatch } from '../app/hooks'
import { refreshAccountFavorites } from '../features/favorites/favoritesSlice'
import { useState } from 'react'
import { Link } from 'react-router'
import FavoriteButton from '../components/FavoriteButton'
import MovieCard from '../components/MovieCard'
import { useFavorites } from '../features/favorites/useFavorites'
import { useHomeMovies } from '../features/movies/useHomeMovies'
import './CatalogPage.css'
import './FavoritesPage.css'

export default function FavoritesPage() {
  const dispatch = useAppDispatch()
  const { ids, ready, loggedIn, error: accountError } = useFavorites()
  const { movies, isLoading, error, retryLoading } = useHomeMovies()

  const [query, search] = useState('')
  const byId = new Map(movies.map((movie) => [movie.id, movie]))
  const available = ids.flatMap((id) => {
    const movie = byId.get(id)
    return movie && movie.title.toLocaleLowerCase('uk').includes(query.trim().toLocaleLowerCase('uk')) ? [movie] : []
  })

  const missing = isLoading || error ? [] : ids.filter((id) => !byId.has(id))

  return (
    <div className="catalog-page">
      <h1 className="catalog-title">Обране</h1>

      {!loggedIn && ids.length > 0 && (
        <p className="favorites-hint">
          Обране зберігається на цьому пристрої. <Link to="/login">Увійди</Link>, щоб додати його до акаунта.
        </p>
      )}

      {loggedIn && !ready && accountError ? (
        <div className="state-box"><p role="alert">{accountError}</p><button className="btn" onClick={() => void dispatch(refreshAccountFavorites())}>Спробувати ще раз</button></div>
      ) : isLoading || !ready ? (
        <div className="state-box" role="status"><p>Завантажуємо обране…</p></div>
      ) : error ? (
        <div className="state-box">
          <h3>Не вдалося завантажити фільми</h3>
          <p role="alert">{error}</p>
          <button type="button" className="btn" onClick={retryLoading}>Спробувати ще раз</button>
        </div>
      ) : ids.length === 0 ? (
        <div className="state-box" role="status">
          <h3>Тут поки порожньо</h3>
          <p>Натисни на серце на постері, щоб зберегти фільм.</p>
          <Link to="/catalog" className="btn">До каталогу</Link>
        </div>
      ) : (
        <>
          <label className="catalog-search"><input type="search" value={query} aria-label="Пошук в обраному" placeholder="Пошук в обраному" onChange={e => search(e.target.value)} /></label>
          {query && !available.length && <p role="status">В обраному нічого не знайдено.</p>}
          <div className="catalog-grid">
            {available.map((movie) => <MovieCard key={movie.id} movie={movie} />)}
          </div>

          {missing.length > 0 && (
            <section className="favorites-missing glass" aria-label="Недоступні фільми">
              <h2>Недоступні фільми</h2>
              <p>Цих фільмів уже немає в каталозі. Можна прибрати їх з обраного.</p>
              <ul>
                {missing.map((id) => (
                  <li key={id}>
                    <span>Фільм недоступний (ID: {id})</span>
                    <FavoriteButton movieId={id} title={`недоступний фільм ${id}`} variant="full" />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  )
}
