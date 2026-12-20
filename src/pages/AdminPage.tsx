import { levelName } from '../features/subscription/subscription.api'
import MoviePoster from '../components/MoviePoster'
import { Link } from 'react-router'
import { useAdminMovies } from '../features/movies/useAdminMovies'
import { ADMIN_SORTS, useAdminCatalog, type AdminSort } from '../features/movies/useAdminCatalog'
import './AdminPage.css'

export default function AdminPage() {
  const { movies, isLoading, error, retryLoading, deleting, handleDeleteMovie, notice } =
    useAdminMovies()
  const catalog = useAdminCatalog(movies)

  return (
    <div className="admin-page">
      <div role="status" aria-live="polite">
        {notice && <p className="admin-notice">{notice}</p>}
      </div>

      <section className="admin-catalog glass" aria-labelledby="admin-catalog-title">
        <h1 className="sr-only" id="admin-catalog-title">Каталог фільмів</h1>

        <div className="admin-filters">
          <div className="admin-field admin-field--wide">
            <label htmlFor="admin-search">Пошук за назвою</label>
            <input id="admin-search" type="search" placeholder="Введіть назву фільму"
              value={catalog.query} onChange={(e) => catalog.setQuery(e.target.value)} />
          </div>
          <details className="admin-advanced"><summary aria-label="Фільтри"><img src="/astera/filter.svg" alt="Фільтри"/></summary>
          <div className="admin-year-fields">
          <div className="admin-field">
            <label htmlFor="admin-year-from">Рік від</label>
            <input id="admin-year-from" type="number" inputMode="numeric" min={1888} max={2100}
              placeholder="1990" value={catalog.yearFrom}
              onChange={(e) => catalog.setYearFrom(e.target.value)} />
          </div>
          <div className="admin-field">
            <label htmlFor="admin-year-to">Рік до</label>
            <input id="admin-year-to" type="number" inputMode="numeric" min={1888} max={2100}
              placeholder="2026" value={catalog.yearTo}
              onChange={(e) => catalog.setYearTo(e.target.value)} />
          </div>
          {movies.length > 0 && !catalog.hasAddedDates && <p>Фільтр за датою стане доступний, коли каталог поверне дати додавання.</p>}
          {catalog.hasAddedDates && (
            <>
              <div className="admin-field">
                <label htmlFor="admin-date-from">Додано від</label>
                <input id="admin-date-from" type="date" value={catalog.dateFrom}
                  max={catalog.dateTo || undefined}
                  onChange={(e) => catalog.setDateFrom(e.target.value)} />
              </div>
              <div className="admin-field">
                <label htmlFor="admin-date-to">Додано до</label>
                <input id="admin-date-to" type="date" value={catalog.dateTo}
                  min={catalog.dateFrom || undefined}
                  onChange={(e) => catalog.setDateTo(e.target.value)} />
              </div>
            </>
          )}
          </div></details>
          <div className="admin-field admin-sort-field">
            <label htmlFor="admin-sort">Сортування</label>
            <select id="admin-sort" value={catalog.sort}
              onChange={(e) => catalog.setSort(e.target.value as AdminSort)}>
              {ADMIN_SORTS
                .filter((o) => catalog.hasAddedDates || !o.value.startsWith('added'))
                .map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          <Link className="btn admin-add" to="/admin/movies/new">+ Додати</Link>
        </div>

        {isLoading ? (
          <p role="status">Завантажуємо каталог…</p>
        ) : error ? (
          <div className="admin-empty">
            <p role="alert">{error}</p>
            <button type="button" className="btn" onClick={retryLoading}>Спробувати ще раз</button>
          </div>
        ) : movies.length === 0 ? (
          <div className="admin-empty">
            <h3>Каталог поки порожній</h3>
            <p>Натисніть «Додати фільм», щоб створити перший запис.</p>
          </div>
        ) : catalog.total === 0 ? (
          <div className="admin-empty">
            <h3>Фільмів не знайдено</h3>
            <p>Спробуйте іншу назву або змініть фільтри.</p>
            <button type="button" className="btn" onClick={catalog.reset}>Скинути фільтри</button>
          </div>
        ) : (
          <>
            <div className="admin-results"><span role="status">Знайдено: {catalog.total}</span>
            {catalog.hasFilters&&<button className="btn btn--glass" onClick={catalog.reset}>Скинути фільтри</button>}</div>

            <ul className="admin-movie-list">
              {catalog.items.map((movie) => (
                <li key={movie.id} className="admin-movie">
                  <div className="admin-poster"><MoviePoster movieId={movie.id} title={movie.title} /></div>
                  <div className="admin-movie-heading">
                    <h3>{movie.title || 'Без назви'}</h3>
                    <span className="admin-rating">★ {movie.rating?.toFixed(1) ?? '—'}</span>
                    <span className="admin-movie-id">{[movie.contentType, movie.genres.join(', '), movie.country, movie.duration].filter(Boolean).join(' · ')}</span>
                  </div>
                  <dl className="admin-movie-details">
                    <div><dt>Рік</dt><dd>{movie.year || '—'}</dd></div>
                    <div><dt>Тариф</dt><dd>{movie.planTitle || levelName(movie.subscriptionLevel)}</dd></div>
                    {catalog.hasAddedDates && (
                      <div><dt>Додано</dt><dd>{movie.createdAt ? new Date(movie.createdAt).toLocaleDateString('uk-UA') : '—'}</dd></div>
                    )}
                  </dl>
                  <div className="admin-movie-actions">
                    <Link className="btn btn--glass" to={'/movies/' + encodeURIComponent(movie.id)}>Переглянути</Link>
                    <Link to={`/admin/movies/${encodeURIComponent(movie.id)}/edit`}
                      className="btn btn--glass"
                      aria-label={`Редагувати фільм «${movie.title}»`}>Редагувати</Link>
                    <button type="button" className="btn btn--danger" disabled={deleting}
                      onClick={() => handleDeleteMovie(movie)}
                      aria-label={`Видалити фільм «${movie.title}»`}>Видалити</button>
                  </div>
                </li>
              ))}
            </ul>

            {catalog.totalPages > 1 && (
              <nav className="pagination" aria-label="Сторінки адмін-каталогу">
                <button type="button" aria-label="Попередня сторінка" disabled={catalog.page === 1}
                  onClick={() => catalog.setPage(catalog.page - 1)}>‹</button>
                <span>Сторінка {catalog.page} з {catalog.totalPages}</span>
                <button type="button" aria-label="Наступна сторінка" disabled={catalog.page === catalog.totalPages}
                  onClick={() => catalog.setPage(catalog.page + 1)}>›</button>
              </nav>
            )}
          </>
        )}
      </section>
    </div>
  )
}
