import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { useAppSelector } from '../app/hooks'
import AsteraBackground from '../components/AsteraBackground'
import { canEditMovies, hasRole, ROLE_ADMIN, ROLE_SUBSCRIPTIONS } from '../features/auth/roles'
import logo from '../assets/astera-logo.svg'
import './AdminShell.css'

export default function AdminShell() {
  const { pathname } = useLocation()
  const session = useAppSelector(s => s.auth.session)
  const admin = hasRole(session, ROLE_ADMIN)
  const manager = canEditMovies(session)
  const menus: [string,string,boolean][] = [
    ['/admin/overview','Головна',admin || manager],
    ['/admin','Фільми й серіали',manager],
    ['/admin/categories','Каталог',admin || manager],
    ['/admin/media','Медіафайли',admin || manager],
    ['/admin/users','Користувачі',admin],
    ['/admin/statistics','Статистика',admin || manager],
    ['/admin/plans','Тарифи',hasRole(session,ROLE_SUBSCRIPTIONS)],
    ['/profile/settings','Налаштування',true],
  ]
  const heading = menus.find(([url])=>url===pathname)?.[1] || (pathname.endsWith('new') ? 'Додати фільм' : 'Редагувати фільм')
  return <div className="studio">
    <AsteraBackground/>
    <aside className="studio-menu">
      <Link className="studio-brand" to="/"><img src={logo} alt="Astera" /></Link>
      <p>admin panel</p>
      <nav aria-label="Навігація адміністратора">
        {menus.filter(([, , allowed])=>allowed).map(([url,label])=><NavLink end key={url} to={url}>{label}</NavLink>)}
      </nav>
      <Link to="/profile" className="studio-account"><span>{session?.userName.slice(0,1).toUpperCase()}</span><div>{session?.userName}<small>{admin?'суперадмін':manager?'контент-менеджер':hasRole(session,ROLE_SUBSCRIPTIONS)?'менеджер підписок':'глядач'}</small></div></Link>
    </aside>
    <div className="studio-body">
      <header className="studio-top"><strong>{heading}</strong><Link to="/support"><img src="/astera/bell.svg" alt="Підтримка" width="24"/></Link></header>
      <main className="studio-content"><Outlet /></main>
    </div>
  </div>
}
