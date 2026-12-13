import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { useAppSelector } from '../app/hooks'
import { useLogout } from '../features/auth/useLogout'
import { canEditMovies } from '../features/auth/roles'
import AdminShell from './AdminShell'
import AsteraBackground from '../components/AsteraBackground'
import FavoritesSync from '../features/favorites/FavoritesSync'
import logo from '../assets/astera-logo.svg'
import './MainLayout.css'

const navigation = [['/catalog','Каталог'],['/recommendations','Рекомендації'],['/actors','Актори'],['/popular','Популярне'],['/new','Новинки']]
const shortcuts = [['/','home','Головна'],['/catalog','grid','Каталог'],['/together','room','Дивитися разом'],['/favorites','favorites','Обране'],['/profile','user','Профіль']]

export default function MainLayout() {
  const session = useAppSelector((state) => state.auth.session)
  const { handleLogout, isLoggingOut, logoutNotice } = useLogout()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [query, setQuery] = useState('')
  const menu = useRef<HTMLDetailsElement>(null)
  const manager = session && canEditMovies(session)
  const avatar = session?.userName.slice(0,1).toUpperCase()
  useEffect(() => {
    function close(e: Event) {
      if (menu.current && (!menu.current.contains(e.target as Node) || e instanceof KeyboardEvent && e.key==='Escape')) menu.current.open=false
    }
    if (menu.current) menu.current.open=false
    window.addEventListener('pointerdown',close)
    window.addEventListener('keydown',close)
    if (!location.hash) window.scrollTo(0,0)
    return () => {window.removeEventListener('pointerdown',close);window.removeEventListener('keydown',close)}
  }, [pathname,session])
  function handleSearch(event: FormEvent) {
    event.preventDefault()
    navigate(query.trim() ? '/catalog?q='+encodeURIComponent(query.trim()) : '/catalog')
    setQuery('')
  }
  if (pathname === '/admin' || pathname.startsWith('/admin/')) return <AdminShell />
  return (
    <div className="app-layout" data-view={pathname}>
      <AsteraBackground />
      <header className="site-header">
        <div className="container header-content">
          <Link to="/" className="logo" aria-label="Astera — на головну"><img src={logo} alt="Astera" /><b>Astera</b></Link>
          <nav className="navigation" aria-label="Основна навігація">
            {navigation.map(([url,title])=><NavLink key={url} to={url}>{title}</NavLink>)}
          </nav>
          <form className="header-search" role="search" onSubmit={handleSearch}>
            <img src="/astera/search.svg" alt="" width="18" height="18"/>
            <input type="search" maxLength={250} aria-label="Пошук фільмів" placeholder="Пошук за назвою.." value={query} onChange={event=>setQuery(event.target.value)} />
          </form>
          <div className="header-actions">
            <NavLink className="header-fav" to="/favorites" aria-label="Обране"><img src="/astera/heart.svg" alt="" width="24"/></NavLink>
            <NavLink className="header-group" to="/together" aria-label="Дивитися разом"><img src="/astera/room.svg" alt="" width="24"/></NavLink>
            <NavLink className="header-alert" to="/support" aria-label="Підтримка й повідомлення"><img src="/astera/bell.svg" alt="" width="24"/></NavLink>
            {!session ? <Link className="header-link" to="/login">Вхід</Link> : <details ref={menu} className="profile-menu">
              <summary className="header-user" aria-label="Меню профілю">{avatar}</summary>
              <div className="menu-panel">
                <Link to="/profile">{session.userName} · Профіль</Link>
                <Link to="/subscription">Підписка</Link>
                <Link to="/favorites">Обране</Link>
                <Link to="/support">Підтримка</Link>
                {manager && <Link to="/admin">Адмінпанель</Link>}
                {session && <button type="button" onClick={handleLogout} disabled={isLoggingOut}>Вийти</button>}
              </div>
            </details>}
          </div>
        </div>
      </header>
      <FavoritesSync />
      <main className="main-content">
        {logoutNotice && <p className="session-notice" role="status">{logoutNotice}</p>}
        <Outlet />
      </main>
      <footer className="site-footer">
        <div className="container footer-top">
          <Link to="/"><img width="91" src={logo} alt="Astera"/></Link>
          <nav aria-label="Розділи"><Link to="/catalog">Каталог</Link><Link to="/favorites">Обране</Link><Link to="/subscription">Тарифи</Link><Link to="/support">Підтримка</Link></nav>
          <nav aria-label="Акаунт">{manager && <Link to="/admin">Адмінпанель</Link>}
            <Link to={session?'/profile':'/login'}>{session?'Мій профіль':'Вхід'}</Link>
            {session && <button type="button" onClick={handleLogout}>Вийти</button>}
          </nav>
        </div>
        <div className="container footer-bottom"><span>© 2026 Astera. All Rights Reserved.</span>
        </div>
      </footer>
      <nav className="dock" aria-label="Мобільне меню">
        {shortcuts.map(([url,icon,title])=><NavLink key={url} aria-label={title} to={url}><img src={'/astera/'+icon+'.svg'} alt=""/></NavLink>)}
      </nav>
    </div>
  )
}
