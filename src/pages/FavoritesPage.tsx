import { useRef, useState } from 'react'
import { Link } from 'react-router'
import Pagination from '../components/Pagination'
import FavoriteButton from '../components/FavoriteButton'
import MovieCard from '../components/MovieCard'
import { useFavorites } from '../features/favorites/useFavorites'
import { useHomeMovies } from '../features/movies/useHomeMovies'
import { Types } from './CatalogPage'
import './CatalogPage.css'
import './FavoritesPage.css'

export default function FavoritesPage({recommended=false}:{recommended?:boolean}) {
  const { ids, ready, loggedIn, error: accountError } = useFavorites()
  const { movies, isLoading, error, retryLoading } = useHomeMovies()

  const [query, search] = useState('')
  const [content,setContent] = useState('')
  const [sort,setSort]=useState('')
  const filters = useRef<HTMLDialogElement>(null)
  const [genre, chooseGenre] = useState('')
  const [year, chooseYear] = useState('')
  const [country, chooseCountry] = useState('')
  const filtering = !!(genre || year || country)
  const byId = new Map(movies.map((movie) => [movie.id, movie]))
  const [requested,pageTo] = useState(1)
  const saved = new Set(ids)
  const genres = new Set(movies.filter(m=>saved.has(m.id)).flatMap(m=>m.genres.map(g=>g.toLowerCase())))
  const favorites = movies.filter(m=>saved.has(m.id))
  const years = [...new Set(favorites.map(m => String(m.year)))].sort().reverse()
  const countries = [...new Set(favorites.map(m=>m.country || '').filter(Boolean))].sort()
  const source = recommended ? movies.map(m=>m.id) : ids
  const available = source.flatMap((id) => {
    const movie = byId.get(id)
    if ((year && String(movie?.year) !== year) || (country && movie?.country !== country) || (genre && !movie?.genres.some(g => g.toLowerCase() === genre))) return []
    return movie && (!content || content===movie.contentType) && movie.title.toLocaleLowerCase('uk').includes(query.trim().toLocaleLowerCase('uk')) ? [movie] : []
  })

  if (recommended && !sort) {
    const score = (m:typeof movies[number])=> m.genres.filter(g=>genres.has(g.toLowerCase())).length*12+(m.rating??0)-(saved.has(m.id)?100:0)
    available.sort((a,b)=>score(b)-score(a))
  }
  const pageSize=recommended?24:12
  const totalPages=Math.ceil(available.length/pageSize)
  const page=Math.min(requested,totalPages||1)
  if (sort==='rating') available.sort((a,b)=>(b.rating??0)-(a.rating??0))
  if (sort==='year') available.sort((a,b)=>b.year-a.year)
  if (sort==='title') available.sort((a,b)=>a.title.localeCompare(b.title,'uk'))
  const missing = isLoading || error ? [] : ids.filter((id) => !byId.has(id))

  return (
    <div className="catalog-page">
      <h1 className="catalog-title">{recommended?'Рекомендації':'Обране'}</h1>
      {recommended && <p className="recommend-caption">Персональна добірка фільмів відповідно до ваших уподобань</p>}


      {!recommended && loggedIn && !ready && accountError ? (
        null
      ) : isLoading || (!recommended && !ready) ? (
        <div className="state-box" role="status"><p>Завантажуємо…</p></div>
      ) : error ? (
        <div className="state-box">
          <h3>Не вдалося завантажити фільми</h3>
          <p role="alert">{error}</p>
          <button type="button" className="btn" onClick={retryLoading}>Спробувати ще раз</button>
        </div>
      ) : !recommended && ids.length === 0 ? (
        <div className="state-box" role="status">
          <h3>Тут поки порожньо</h3>
          <p>Натисни на серце на постері, щоб зберегти фільм.</p>
          <Link to="/catalog" className="btn">До каталогу</Link>
        </div>
      ) : (
        <>
          <div className="catalog-toolbar favorites-tools"><Types types={[...new Set(movies.map(m=>m.contentType))]} value={content} onChange={t=>{pageTo(1);setContent(t)}}/>{!recommended && <label className="catalog-search"><img width="18" src="/astera/search.svg" alt=""/><input type="search" value={query} aria-label="Пошук в обраному" placeholder="Пошук" onChange={e => {pageTo(1);search(e.target.value)}} /></label>}
            {!recommended && <button type="button" className="saved-filter" aria-label="Фільтри" aria-pressed={filtering} onClick={() => filters.current?.showModal()}><img width="18" src="/astera/filter.svg" alt=""/></button>}
            <select className="catalog-sort"  value={sort} aria-label="Сортування" onChange={e=>{pageTo(1);setSort(e.target.value)}}>
              <option value="">{recommended?'Для тебе':'За додаванням'}</option><option value="rating">За популярністю</option><option value="year">За роком</option><option value="title">За назвою</option>
            </select></div>
          {!recommended && <dialog className="saved-popup" ref={filters} aria-label="Фільтри обраного">
            <form method="dialog" onSubmit={() => pageTo(1)}>
              <h2>Фільтри</h2>
              <label>Жанр<select value={genre} onChange={e => chooseGenre(e.target.value)}><option value="">Усі</option>{[...genres].map(x => <option key={x} value={x}>{x}</option>)}</select></label>
              <label>Країна<select value={country} onChange={e => chooseCountry(e.target.value)}><option value="">Усі</option>{countries.map(x => <option key={x}>{x}</option>)}</select></label>
              <label>Рік<select value={year} onChange={e => chooseYear(e.target.value)}><option value="">Усі</option>{years.map(x => <option key={x}>{x}</option>)}</select></label>
              <button className="btn">Показати результати ({available.length})</button>
              <button className="btn btn--glass" type="button" onClick={() => {chooseGenre('');chooseCountry('');chooseYear('');pageTo(1)}}>Скинути фільтри</button>
            </form>
          </dialog>}
          {(query||content||filtering) && !available.length && <p role="status">Нічого не знайдено.</p>}
          <div className="catalog-grid">
            {available.slice((page-1)*pageSize,page*pageSize).map((movie) => <MovieCard key={movie.id} movie={movie} />)}
          </div>

          <Pagination page={page} totalPages={totalPages} setPage={n=>{pageTo(n);window.scrollTo(0,0)}}/>
          {!recommended && missing.length > 0 && (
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
