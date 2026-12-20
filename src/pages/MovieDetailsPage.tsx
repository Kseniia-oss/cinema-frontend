import { Link, useParams, useSearchParams } from 'react-router'
import MoviePoster from '../components/MoviePoster'
import MovieRail from '../components/MovieRail'
import FavoriteButton from '../components/FavoriteButton'
import MovieParticipants from '../features/movies/MovieParticipants'
import MovieTrailers from '../features/movies/MovieTrailers'
import MovieVideoPlayer from '../features/movies/MovieVideoPlayer'
import { useMovie } from '../features/movies/useMovie'
import { useHomeMovies } from '../features/movies/useHomeMovies'
import { levelName } from '../features/subscription/subscription.api'
import { useSubscription } from '../features/subscription/useSubscription'
import './MovieDetailsPage.css'

export default function MovieDetailsPage() {
  const [query,setQuery] = useSearchParams()
  const { id } = useParams()
  const { movie, loading, error, retry } = useMovie(id)
  const { movies } = useHomeMovies()
  const access = useSubscription()
  if (loading) return <div className="state-box" role="status">Завантажуємо фільм…</div>
  if (!movie || error) return <div className="state-box">
    <h3>Не вдалося відкрити фільм</h3><p role="alert">{error}</p>
    <button className="btn" onClick={retry}>Спробувати ще раз</button>
    <Link to="/catalog">До каталогу</Link></div>
  const locked=!access.loggedIn || (movie.isPaid && !access.canWatch(movie.subscriptionLevel, movie.planId))
  const watching=!locked&&query.get('play')==='1'
  const title=movie.title.trim()||'Без назви'
  const plan=movie.planTitle || levelName(movie.subscriptionLevel)
  const url=access.loggedIn ? '/subscription?film='+encodeURIComponent(movie.id)+'&level='+movie.subscriptionLevel : '/login?next='+encodeURIComponent('/movies/'+movie.id+'?play=1')
  const recommended=movies.filter(m=>m.id!==movie.id).sort((a,b)=>Number(b.genres.some(g=>movie.genres.includes(g)))-Number(a.genres.some(g=>movie.genres.includes(g))))
  return <section className={'details-page'+(watching?' watching':'')}>
    {watching && <button className="back-film" aria-label="До опису фільму" onClick={()=>setQuery({})}>‹</button>}
    {watching && <div className="screen"><MovieVideoPlayer level={movie.subscriptionLevel} movieId={movie.id} autoOpen/></div>}
    <article className="details-main">
      {!watching && <>
        <div className="details-scenery" aria-hidden="true">
          {movie.hasPoster !== false && <MoviePoster hasPoster={movie.hasPoster} key={movie.id} movieId={movie.id}/>}
        </div>
        <div className="details-poster"><MoviePoster hasPoster={movie.hasPoster} key={movie.id} movieId={movie.id} title={title}/></div>
      </>}
      <div className="details-info">
        <h1>{title}</h1>
        <div className="details-meta">
          {!!movie.rating && <span className="details-rating"><span>★</span> {movie.rating.toFixed(1)}</span>}
          {[movie.genres.join(', '),movie.year,movie.country,movie.duration,plan].filter(Boolean).join(' · ')}
        </div>
        <div className="details-actions">
          {locked && access.error ? <div role="alert">{access.error} <button className="btn" onClick={access.reload}>Спробувати ще раз</button></div> : locked ? access.loading ? <span role="status">Перевіряємо доступ…</span> :
            <Link to={url} className="btn">{!access.loggedIn?'Увійти для перегляду':access.subscription.hasAccess?'Переглянути тарифи':'Оформити підписку'}</Link>
            : <button className="btn" onClick={()=>{setQuery(watching?{}:{play:'1'});window.scrollTo(0,0)}}>{watching?'До опису':'Дивитися'}</button>}
          <FavoriteButton movieId={movie.id} title={title} variant="full" />
        </div>
        {locked&&movie.isPaid&&!access.loading&&!access.error&&<p className="needs-plan">Для перегляду потрібен тариф {plan}{movie.subscriptionLevel===2?' або Pro':''}.</p>}
      </div>
    </article>
    <section className="film-about">
      <h2>Про фільм</h2>
      <div>
        <dl>{[['Рейтинг',movie.rating?.toFixed(1)],['Тип',movie.contentType],['Рік виходу',movie.year],['Жанр',movie.genres.join(', ')],['Країна',movie.country],['Тривалість',movie.duration],['Тариф',plan]].map(([key,value])=>value?<div key={key}><dt>{key} :</dt><dd>{value}</dd></div>:null)}</dl>
        <div className="film-description"><span>Опис :</span><p>{movie.description.trim()||'Опис поки відсутній.'}</p></div>
      </div>
    </section>
      {watching && <aside className="room-preview"><img src="/astera/friends.webp" alt="" /><div><h2>Поділитися фільмом</h2><p>Надішли друзям посилання на цей фільм.</p><Link className="btn" to={'/together?film='+encodeURIComponent(movie.id)}>Створити посилання</Link></div></aside>}
      <div className="details-media glass"><MovieParticipants movieId={movie.id}/></div>
      <div className="details-media glass"><MovieTrailers movieId={movie.id}/></div>
    <MovieRail movies={recommended.slice(0,12)} id="recommended" title="Схожі фільми"/>
    <aside className="promo promo-review"><h2>Знайди наступний фільм</h2><p>Подивись добірку за жанрами фільмів з обраного.</p><Link className="btn" to="/recommendations">До рекомендацій</Link></aside>
  </section>
}
