import { useState, type FormEvent } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { useAppSelector } from '../app/hooks'
import { useLogout } from '../features/auth/useLogout'
import { canEditMovies } from '../features/auth/roles'
import AdminShell from './AdminShell'
import AsteraBackground from '../components/AsteraBackground'
import FavoritesSync from '../features/favorites/FavoritesSync'
import logo from '../assets/astera-logo.svg'
import './MainLayout.css'

export default function MainLayout() {
  const session = useAppSelector((state) => state.auth.session)
  const { handleLogout, isLoggingOut, logoutNotice } = useLogout()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [query, setQuery] = useState('')

  function handleSearch(event: FormEvent) {
    event.preventDefault()
    const q = query.trim()
    navigate(q ? `/catalog?q=${encodeURIComponent(q)}` : '/catalog')
  }

  if (pathname === '/admin' || pathname.startsWith('/admin/')) return <AdminShell />
  return (
    <div className="app-layout">
      <AsteraBackground />

      <header className="site-header">
        <div className="container header-content">
          <Link to="/" className="logo" aria-label="Astera — на головну">
            <img src={logo} alt="Astera" />
          </Link>

          <nav className="navigation" aria-label="Основна навігація">
            <NavLink to="/catalog">Каталог</NavLink>
            <NavLink to="/favorites">Обране</NavLink>
            <NavLink to="/#recommended">Рекомендації</NavLink>
            <NavLink to="/#popular">Популярне</NavLink>
            <NavLink to="/#new">Новинки</NavLink>
            <NavLink to="/subscription">Підписка</NavLink>
            <NavLink to="/support">Підтримка</NavLink>
            {session && canEditMovies(session) && (
              <NavLink to="/admin">Адмінпанель</NavLink>
            )}
          </nav>

          <form className="header-search" role="search" onSubmit={handleSearch}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input
              type="search"
              aria-label="Пошук фільмів"
              placeholder="Пошук"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </form>

          <div className="header-actions">
            {session ? (
              <>
                <Link to="/profile" className="header-user" aria-label="Мій профіль">{session.userName}</Link>
                <button
                  type="button"
                  className="header-logout"
                  onClick={handleLogout}
                  disabled={isLoggingOut}
                >
                  {isLoggingOut ? 'Виходимо…' : 'Вийти'}
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="header-link">Вхід</Link>
                <Link to="/register" className="header-link header-link--accent">
                  Реєстрація
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <FavoritesSync />

      <main className="main-content">
        <div role="status" aria-live="polite">
          {logoutNotice && <p className="session-notice">{logoutNotice}</p>}
        </div>
        <Outlet />
      </main>

      <footer className="site-footer">
        <div className="container footer-top">
          <img src={logo} alt="Astera" />
          <nav className="footer-links" aria-label="Посилання внизу сторінки">
            <Link to="/catalog">Каталог</Link><Link to="/favorites">Обране</Link><Link to="/support">Підтримка</Link>
          </nav>
        </div>
        <div className="container footer-bottom">
          <span>© 2026 Astera. All Rights Reserved.</span>

        </div>
      </footer>
    </div>
  )
}
