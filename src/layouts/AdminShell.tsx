import { Link, NavLink, Outlet } from 'react-router'
import { useAppSelector } from '../app/hooks'
import logo from '../assets/astera-logo.svg'
import './AdminShell.css'

export default function AdminShell() {
  const session = useAppSelector(s => s.auth.session)
  return <div className="studio">
    <aside className="studio-menu">
      <Link className="studio-brand" to="/"><img src={logo} alt="Astera" /></Link>
      <p>Адмінпанель</p>
      <nav aria-label="Навігація адміністратора">
        <NavLink end to="/admin">Фільми та серіали</NavLink>
        <NavLink to="/admin/movies/new">Додати фільм</NavLink>
        <Link to="/catalog">Каталог для глядачів</Link>
      </nav>
      <span className="studio-account">{session?.userName}</span>
    </aside>
    <div className="studio-body">
      <header className="studio-top"><strong>Фільми та серіали</strong><Link to="/">До кінотеатру ↗</Link></header>
      <main className="studio-content"><Outlet /></main>
    </div>
  </div>
}
