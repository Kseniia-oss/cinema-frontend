import { useEffect, useMemo } from 'react'
import { Link, useLocation } from 'react-router'
import { useAppSelector } from '../app/hooks'
import { progress } from '../features/movies/watchProgress'
import HomeCast from '../features/movies/HomeCast'
import HeroCarousel from '../components/HeroCarousel'
import MovieRail from '../components/MovieRail'
import { useHomeMovies } from '../features/movies/useHomeMovies'
import './HomePage.css'

export default function HomePage() {
  const { movies, isLoading, error, retryLoading } = useHomeMovies()
  const { hash } = useLocation()

  const account = useAppSelector(s => s.auth.session?.email)
  const continued = useMemo(() => {
    const positions = progress(account)
    return movies.filter(m => positions[m.id]).sort((a,b) => positions[b.id].updated - positions[a.id].updated)
  }, [movies, account])
  const byRating = useMemo(
    () => [...movies].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0)),
    [movies],
  )
  const byYear = useMemo(() => [...movies].sort((a, b) => b.year - a.year), [movies])

  useEffect(() => {
    if (isLoading || !hash) return
    document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' })
  }, [hash, isLoading])

  if (isLoading) {
    return <div className="state-box" role="status"><p>Завантажуємо фільми…</p></div>
  }

  if (error) {
    return (
      <div className="state-box">
        <h3>Не вдалося завантажити каталог</h3>
        <p role="alert">{error}</p>
        <button type="button" className="btn" onClick={retryLoading}>Спробувати ще раз</button>
      </div>
    )
  }

  if (movies.length === 0) {
    return (
      <div className="state-box" role="status">
        <h3>Каталог поки порожній</h3>
        <p>Фільми з’являться тут після додавання.</p>
      </div>
    )
  }

  return (
    <div className="home-page">

      <HeroCarousel movies={byRating} />
      <section className="room-preview">
        <img src="/astera/group.png" alt="" />
        <div><h2>Дивитися разом</h2>
          <div><Link to="/together" className="btn">Створити</Link><Link className="btn btn--glass" to="/together?join=1">Приєднатися</Link></div>
        </div>
      </section>

      <MovieRail id="continue" title="Продовжити перегляд" movies={continued.slice(0,12)} />
      <MovieRail id="recommended" title="Рекомендовано для вас" movies={byRating.slice(0,12)} />

      <HomeCast movies={movies} />
      {movies.length > 1 && <MovieRail id="popular"  title="Популярне" movies={byRating.slice(0, 12)} />}

      <section className="promo promo-pro">
        <span>Premium</span><h2>Більше можливостей для перегляду</h2><p>Дивіться без реклами, отримуйте доступ до ексклюзивного контенту та насолоджуйтеся кіно у найкращій якості.</p>
        <Link className="btn" to="/subscription">Обрати тариф</Link>
      </section>
      {movies.length > 1 && <MovieRail id="new"  title="Новинки" movies={byYear.slice(0, 12)} />}
    </div>
  )
}
