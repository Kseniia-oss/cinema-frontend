import { useState } from 'react'
import { SORT_OPTIONS, YEAR_RANGES, useCatalog, type CatalogSort } from '../features/movies/useCatalog'
import MovieCard from '../components/MovieCard'
import './CatalogPage.css'

function pageList(current: number, total: number): (number | '…')[] {
  if (total <= 6) return Array.from({ length: total }, (_, i) => i + 1)
  const pages = new Set([1, 2, current - 1, current, current + 1, total])
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b)
  const out: (number | '…')[] = []
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push('…')
    out.push(p)
  })
  return out
}

export default function CatalogPage() {
  const [open, setOpen] = useState(false)
  const catalog = useCatalog()
  const { movies, isLoading, error, retryLoading } = catalog

  return (
    <div className="catalog-page">
      <h1 className="catalog-title">Каталог</h1>

      <div className="catalog-layout">
        <button type="button" className="mobile-filter" aria-expanded={open} aria-controls="filter-panel" onClick={() => setOpen(!open)}>{open ? 'Сховати фільтри' : 'Фільтри'}</button>
        <aside id="filter-panel" className={'catalog-filters glass' + (open ? ' is-open' : '')} aria-label="Фільтри">
          <h2>Фільтри</h2>

          <fieldset>
            <legend>Жанр</legend><select className="catalog-sort" aria-label="Жанр" value={catalog.genre} onChange={e => catalog.setGenre(e.target.value)}><option value="">Усі жанри</option>{catalog.genres.map(g => <option key={g}>{g}</option>)}</select>
          </fieldset>
          <fieldset>
            <legend>Рік</legend>
            <label className="radio">
              <input type="radio" name="year" checked={!catalog.yearId && !catalog.exactYear} onChange={() => catalog.setYear('')} />
              <span>Усі</span>
            </label>
            <label>Точний рік
              <input className="catalog-sort" type="text" inputMode="numeric" maxLength={4}
                placeholder="Наприклад, 1994" value={catalog.exactYear} aria-label="Точний рік"
                onChange={e => catalog.setExactYear(e.target.value.replace(/[^0-9]/g, ''))} />
            </label>
            <div className="radio-grid">
              {YEAR_RANGES.map((range) => (
                <label className="radio" key={range.id}>
                  <input
                    type="radio"
                    name="year"
                    checked={catalog.yearId === range.id}
                    onChange={() => catalog.setYear(range.id)}
                  />
                  <span>{range.label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend>Мінімальний рейтинг</legend>
            <input
              className="rating-range"
              type="range"
              min={0}
              max={10}
              step={0.5}
              value={catalog.minRating}
              aria-label="Мінімальний рейтинг"
              onChange={(event) => catalog.setMinRating(Number(event.target.value))}
            />
            <div className="rating-scale">
              <span>{catalog.minRating > 0 ? `від ${catalog.minRating.toFixed(1)} ★` : 'Будь-який'}</span>
              <span>10.0 ★</span>
            </div>
          </fieldset>

          <button type="button" className="btn btn--glass" onClick={catalog.reset} disabled={!catalog.hasFilters}>
            Скинути фільтри
          </button>
        </aside>

        <section className="catalog-results" aria-busy={isLoading}>
          <div className="catalog-toolbar">
            <label className="catalog-search">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <input
                type="search"
                placeholder="Пошук за назвою…"
                aria-label="Пошук за назвою"
                value={catalog.query}
                onChange={(event) => catalog.setQuery(event.target.value)}
              />
            </label>

            <select
              className="catalog-sort"
              aria-label="Сортування"
              value={catalog.sort}
              onChange={(event) => catalog.setSort(event.target.value as CatalogSort)}
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </div>

          {catalog.invalidYear ? (
            <div className="state-box" role="status">Введи рік із чотирьох цифр.</div>
          ) : isLoading ? (
            <div className="state-box" role="status"><p>Завантажуємо фільми…</p></div>
          ) : error ? (
            <div className="state-box">
              <h3>Не вдалося завантажити каталог</h3>
              <p role="alert">{error}</p>
              <button type="button" className="btn" onClick={retryLoading}>Спробувати ще раз</button>
            </div>
          ) : movies.length === 0 && !catalog.hasFilters ? (
            <div className="state-box" role="status">
              <h3>Каталог поки порожній</h3>
              <p>Фільми з’являться тут після додавання.</p>
            </div>
          ) : catalog.total === 0 ? (
            <div className="state-box" role="status">
              <h3>Нічого не знайдено</h3>
              <p>Спробуйте іншу назву або змініть фільтри.</p>
              <button type="button" className="btn" onClick={catalog.reset}>Скинути фільтри</button>
            </div>
          ) : (
            <>
              <p className="catalog-count" role="status">Знайдено: {catalog.total}</p>
              <div className="catalog-grid">
                {catalog.items.map((movie) => (
                  <MovieCard key={movie.id} movie={movie} />
                ))}
              </div>

              {catalog.totalPages > 1 && (
                <nav className="pagination" aria-label="Сторінки каталогу">
                  <button type="button" aria-label="Попередня сторінка" disabled={catalog.page === 1} onClick={() => catalog.setPage(catalog.page - 1)}>‹</button>
                  {pageList(catalog.page, catalog.totalPages).map((item, index) =>
                    item === '…' ? (
                      <span key={`gap-${index}`} aria-hidden="true">…</span>
                    ) : (
                      <button
                        key={item}
                        type="button"
                        aria-current={item === catalog.page ? 'page' : undefined}
                        className={item === catalog.page ? 'is-active' : ''}
                        onClick={() => catalog.setPage(item)}
                      >
                        {item}
                      </button>
                    ),
                  )}
                  <button type="button" aria-label="Наступна сторінка" disabled={catalog.page === catalog.totalPages} onClick={() => catalog.setPage(catalog.page + 1)}>›</button>
                </nav>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  )
}
