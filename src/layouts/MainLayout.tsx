import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { refreshPlanSession } from '../features/auth/auth.api'
import { sessionStarted } from '../features/auth/authSlice'
import { useAppDispatch, useAppSelector } from '../app/hooks'
import { useLogout } from '../features/auth/useLogout'
import { studioPath } from '../features/auth/roles'
import AdminShell from './AdminShell'
import AsteraBackground from '../components/AsteraBackground'
import FavoritesSync from '../features/favorites/FavoritesSync'
import logo from '../assets/astera-logo.svg'
import './MainLayout.css'

const navigation = [['/catalog','Каталог'],['/recommendations','Рекомендації'],['/actors','Актори'],['/popular','Популярне'],['/new','Новинки']]
const shortcuts = [['/','home','Головна'],['/catalog','grid','Каталог'],['/together','room','Поділитися фільмом'],['/favorites','favorites','Обране'],['/profile','user','Профіль']]

export default function MainLayout() {
  const [night,setNight]=useState(()=>{
    try{return localStorage.getItem('astera.dim')==='1'}catch{return false}
  })
  const session = useAppSelector((state) => state.auth.session)
  const { handleLogout, isLoggingOut, logoutNotice } = useLogout()
  const dispatch = useAppDispatch()
  const [portalFailure, setPortalFailure] = useState('')
  const [portalAttempt, retryPortal] = useState(0)
  const email = session?.email
  useEffect(() => {
    function reconcile() {
      if (!email || sessionStorage.getItem('astera.portal') !== email) return
      sessionStorage.removeItem('astera.portal')
      refreshPlanSession().then(updated => {
        dispatch(sessionStarted(updated))
        setPortalFailure('')
      }).catch(() => setPortalFailure(email))
    }
    reconcile()
    window.addEventListener('pageshow', reconcile)
    return () => window.removeEventListener('pageshow', reconcile)
  }, [email, dispatch, portalAttempt])
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [query, setQuery] = useState('')
  const menu = useRef<HTMLDetailsElement>(null)
  const studio = studioPath(session)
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
    <div className="app-layout" data-night={night} data-view={pathname} data-user={session ? "member" : "guest"}>
      <AsteraBackground />
      <header className="site-header">
        <div className="container header-content">
          <Link to="/" className="logo" aria-label="Astera — на головну"><img src={logo} alt="Astera" /><b>Astera</b></Link>
          <nav className="navigation" aria-label="Основна навігація">
            {navigation.map(([url,title])=><NavLink key={url} to={url}>{title}</NavLink>)}
          </nav>
          <form className="header-search" role="search" onSubmit={handleSearch}>
            <img src="/astera/search.svg" alt="" width="18" height="18"/>
            <input type="search" maxLength={250} aria-label="Пошук фільмів" placeholder="Пошук" value={query} onChange={event=>setQuery(event.target.value)} />
          </form>
          <div className="header-actions">
            <NavLink className="header-fav" to="/favorites" aria-label="Обране"><img src="/astera/heart.svg" alt="" width="24"/></NavLink>
            <NavLink className="header-group" to="/together" aria-label="Поділитися фільмом"><img src="/astera/room.svg" alt="" width="24"/></NavLink>
            <button type="button" className="night-mode" aria-label="Приглушити фон" aria-pressed={night} onClick={()=>{
              setNight(!night)
              try{localStorage.setItem('astera.dim',night?'0':'1')}catch{return}
            }}>
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20.7 14.4A9 9 0 0 1 9.6 3.3a9 9 0 1 0 11.1 11.1Z"/>
                <path d="m16.8 3 .8 2.3 2.4.8-2.4.8-.8 2.3-.8-2.3-2.3-.8 2.3-.8Z"/>
              </svg>
            </button>
            <NavLink className="header-alert" to="/notifications" aria-label="Новини та сповіщення"><img src="/astera/bell.svg" alt="" width="24"/></NavLink>
            {!session ? <Link className="header-link" to="/login">Увійти</Link> : <details ref={menu} className="profile-menu">
              <summary className="header-user" aria-label="Меню профілю">{avatar}</summary>
              <div className="menu-panel">
                <Link to="/profile">{session.userName} · Профіль</Link>
                <Link to="/profile/settings">Налаштування</Link><Link to="/subscription">Підписка</Link>
                <Link to="/favorites">Обране</Link>
                <Link to="/support">Підтримка</Link>
                {studio && <Link to={studio}>Адмінпанель</Link>}
                {session && <button type="button" onClick={handleLogout} disabled={isLoggingOut}>Вийти</button>}
              </div>
            </details>}
          </div>
        </div>
      </header>
      <main className="main-content">
        <FavoritesSync />
        {email && portalFailure === email && <p className="session-notice" role="alert">Не вдалося оновити права після повернення зі Stripe. <button className="btn" onClick={()=>{
          setPortalFailure('')
          sessionStorage.setItem('astera.portal',email)
          retryPortal(n=>n+1)
        }}>Оновити доступ</button></p>}
        {logoutNotice && <p className="session-notice" role="status">{logoutNotice}</p>}
        <Outlet />
      </main>
      <footer className="site-footer">
        <div className="footer-inner">
          <div className="footer-row">
            <Link to="/" aria-label="Astera — на головну"><img width="91" height="40" src={logo} alt="Astera"/></Link>
            <nav className="footer-links" aria-label="Розділи"><Link to="/about">Про нас</Link><Link to="/support">Співпраця</Link><Link to="/subscription">Тарифи</Link><Link to="/partners">Партнери</Link></nav>
            <div className="footer-stores">
              <span className="footer-store" role="img" aria-label="App Store">App Store</span>
              <span className="footer-store" role="img" aria-label="Google Play"><svg width="14" height="16" viewBox="0 0 14 16" aria-hidden="true"><path d="M0 0l8 8-8 8z" fill="#00d2ff"/><path d="M0 0l11 5.500L8 8z" fill="#00f076"/><path d="M0 16l11-5.500L8 8z" fill="#ff3a44"/><path d="M11 5.500l3 2.500-3 2.500L8 8z" fill="#ffd400"/></svg>Google Play</span>
            </div>
            <div className="footer-social">
              <svg width="24" height="27" viewBox="0 0 24 27" role="img" aria-label="Telegram"><path d="M22.800 2.400L1.200 10.800c-.9.4-.9 1 0 1.200l5.400 1.700 2 6.200c.2.700.4.900 1 .9.500 0 .700-.2 1-.5l2.600-2.500 5.400 4c1 .6 1.700.3 2-.9L24 3.900c.4-1.500-.6-2.100-1.200-1.500zM9 16.500l9.500-8.600-7.600 9.800z" fill="#fff"/></svg>
              <svg width="24" height="24" viewBox="0 0 24 24" role="img" aria-label="Instagram"><rect width="24" height="24" rx="7" fill="#fff"/><circle cx="12" cy="12" r="5" fill="none" stroke="#1f1339" strokeWidth="2.200"/><circle cx="18" cy="6" r="1.400" fill="#1f1339"/></svg>
              <svg width="24" height="24" viewBox="0 0 24 24" role="img" aria-label="Facebook"><rect width="24" height="24" rx="4" fill="#fff"/><path d="M16.500 24v-9h3l.5-3.500h-3.500V9.300c0-1 .3-1.700 1.800-1.700H20V4.500c-.3 0-1.400-.1-2.600-.1-2.600 0-4.400 1.600-4.400 4.500v2.600H10V15h3v9z" fill="#1f1339"/></svg>
            </div>
          </div>
          <div className="footer-rule" />
          <div className="footer-bottom">
            <span>© 2026 Astera. All Rights Reserved.</span>
            <span className="footer-legal"><Link to="/about">Політика конфіденційності</Link><i aria-hidden="true" /><Link to="/about">Умови використання</Link></span>
          </div>
        </div>
      </footer>
      <nav className="dock" aria-label="Мобільне меню">
        {shortcuts.map(([url,icon,title])=><NavLink key={url} aria-label={title} to={url}><img src={'/astera/'+icon+'.svg'} alt=""/></NavLink>)}
      </nav>
    </div>
  )
}
