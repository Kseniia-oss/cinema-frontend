import { useLocation } from 'react-router'
import { useState } from 'react'
import { SORT_OPTIONS, YEAR_RANGES, useCatalog, type CatalogSort } from '../features/movies/useCatalog'
import MovieCard from '../components/MovieCard'
import Pagination from '../components/Pagination'
import './CatalogPage.css'

export function Types({value,onChange,types}:{value:string;onChange:(type:string)=>void;types:string[]}) {
  return <div className="type-chips">{['',...types].map(t=><button key={t} type="button" aria-pressed={t===value} onClick={()=>onChange(t)}>{t||'Усі'}</button>)}</div>
}

export default function CatalogPage() {
  const {pathname}=useLocation()
  const title=pathname==='/new'?'Новинки':pathname==='/popular'?'Популярне':'Каталог'
  const [open, setOpen] = useState(false)
  const catalog = useCatalog()
  const genres = catalog.genres
  const types = catalog.types
  const { movies, isLoading, error, retryLoading } = catalog

  return (
    <div className="catalog-page">
      <h1 className="catalog-title">{title}</h1>

      <div className="catalog-layout">
        <aside id="filter-panel" className={'catalog-filters glass' + (open ? ' is-open' : '')} aria-label="Фільтри">
          <h2>Фільтри<button type="button" className="mobile-filter" aria-label="Закрити" onClick={()=>setOpen(false)}>×</button></h2>

          {catalog.facetsError && <p role="alert">Не всі фільтри завантажено. <button type="button" className="btn" onClick={catalog.retryFacets}>Оновити фільтри</button></p>}
          <fieldset className="desktop-types"><legend>Тип контенту</legend>
            <div className="radio-grid">{['',...types].map(t=><label key={t} className="radio"><input type="radio" name="type" checked={catalog.content===t} onChange={()=>catalog.setContent(t)}/>{t||'Усі'}</label>)}</div>
          </fieldset>
          {catalog.countries.length>0 && <fieldset><legend>Країна</legend>
            <select className="catalog-sort" value={catalog.country} aria-label="Країна" onChange={e=>catalog.setCountry(e.target.value)}><option value="">Усі</option>{catalog.countries.map(g=><option key={g}>{g}</option>)}</select>
          </fieldset>}
          <fieldset><legend>Жанр</legend><div className="genre-list">
            {['',...genres].map(g=><button type="button" key={g} aria-pressed={catalog.genre===g} onClick={()=>catalog.setGenre(g===catalog.genre?'':g)}>{g||'Усі'}</button>)}
          </div></fieldset>
          <fieldset>
            <legend>Тариф фільму</legend>
            <select className="catalog-sort" aria-label="Тариф фільму" value={catalog.level} onChange={e => catalog.setLevel(e.target.value)}>
              <option value="">Усі тарифи</option><option value="1">Free</option>
              <option value="2">Standard</option><option value="3">Pro</option>
              {catalog.plans.map(([id,title])=><option key={id} value={id}>{title}</option>)}
            </select>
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
            <legend>Рейтинг</legend>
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

          <button type="button" className="mobile-filter btn" onClick={()=>setOpen(false)}>Показати результати</button>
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
                maxLength={250} placeholder="Пошук за назвою.."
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
            <button type="button" aria-label="Фільтри" className="mobile-filter" aria-expanded={open} aria-controls="filter-panel" onClick={()=>setOpen(!open)}><img src="/astera/filter.svg" alt=""/></button>
          </div>
          <Types types={types} value={catalog.content} onChange={catalog.setContent}/>
          {catalog.notice && <p role="status">{catalog.notice} <button type="button" className="btn" onClick={retryLoading}>Оновити каталог</button></p>}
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
              <h3>{catalog.content && !catalog.types.includes(catalog.content) ? 'У розділі «'+catalog.content+'» ще немає матеріалів' : 'Нічого не знайдено'}</h3>
              <p>Спробуйте іншу назву або змініть фільтри.</p>
              <button type="button" className="btn" onClick={catalog.reset}>Скинути фільтри</button>
            </div>
          ) : (
            <>
              <p className="sr-only" role="status">Знайдено: {catalog.total}</p>
              <div className="catalog-grid">
                {catalog.items.map((movie) => (
                  <MovieCard key={movie.id} movie={movie} />
                ))}
              </div>

              <Pagination page={catalog.page} totalPages={catalog.totalPages} setPage={catalog.setPage}/>
            </>
          )}
        </section>
      </div>
    </div>
  )
}
