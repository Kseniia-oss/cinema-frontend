import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { useAppSelector } from '../app/hooks'
import AsteraBackground from '../components/AsteraBackground'
import { canEditMovies, hasRole, ROLE_SUBSCRIPTIONS } from '../features/auth/roles'
import logo from '../assets/astera-logo.svg'
import './AdminShell.css'

export default function AdminShell() {
  const { pathname } = useLocation()
  const heading = pathname === '/admin/plans' ? 'Тарифи' : pathname === '/admin' ? 'Фільми' : pathname.endsWith('new') ? 'Додати фільм' : 'Редагувати фільм'
  const session = useAppSelector(s => s.auth.session)
  return <div className="studio">
    <AsteraBackground/>
    <aside className="studio-menu">
      <Link className="studio-brand" to="/"><img src={logo} alt="Astera" /></Link>
      <p>ASTERA panel</p>
      <nav aria-label="Навігація адміністратора">
        {canEditMovies(session) && <><NavLink end to="/admin">Фільми</NavLink>
        <NavLink to="/admin/movies/new">Додати фільм</NavLink></>}
        {hasRole(session, ROLE_SUBSCRIPTIONS) && <NavLink to="/admin/plans">Тарифи</NavLink>}
        <Link to="/catalog">Каталог для глядачів</Link>
      </nav>
      <Link to="/profile" className="studio-account">{session?.userName}</Link>
    </aside>
    <div className="studio-body">
      <header className="studio-top"><strong>{heading}</strong><Link to="/support"><img src="/astera/bell.svg" alt="Підтримка" width="24"/></Link></header>
      <main className="studio-content"><Outlet /></main>
    </div>
  </div>
}
