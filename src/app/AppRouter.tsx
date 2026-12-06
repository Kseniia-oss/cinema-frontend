import { lazy, Suspense } from 'react'
import { Link, Route, Routes } from 'react-router'
import MainLayout from '../layouts/MainLayout'
import HomePage from '../pages/HomePage'
import LoginPage from '../pages/LoginPage'
import RegisterPage from '../pages/RegisterPage'
import ConfirmEmailPage from '../pages/ConfirmEmailPage'
import ForgotPasswordPage from '../pages/ForgotPasswordPage'
import ResetPasswordPage from '../pages/ResetPasswordPage'
import MovieDetailsPage from '../pages/MovieDetailsPage'
import CatalogPage from '../pages/CatalogPage'
import AdminPage from '../pages/AdminPage'
import FavoritesPage from '../pages/FavoritesPage'
import SupportPage from '../pages/SupportPage'
import SubscriptionPage from '../pages/SubscriptionPage'
import SubscriptionReturnPage from '../pages/SubscriptionReturnPage'
import ProfilePage from '../pages/ProfilePage'
import RequireRole from '../features/auth/RequireRole'
import { ROLE_ADMIN, ROLE_CONTENT_MANAGER } from '../features/auth/roles'
import { useSessionExpiry } from '../features/auth/useSessionExpiry'

const CreateMoviePage = lazy(() => import('../pages/CreateMoviePage'))
const editor = <Suspense fallback={<p role="status">Завантажуємо редактор…</p>}><CreateMoviePage /></Suspense>

export default function AppRouter() {
  useSessionExpiry()

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/confirm-email" element={<ConfirmEmailPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      <Route element={<MainLayout />}>
        <Route index element={<HomePage />} />
        <Route path="catalog" element={<CatalogPage />} />
        <Route path="movies/:id" element={<MovieDetailsPage />} />
        <Route path="favorites" element={<FavoritesPage />} />
        <Route path="support" element={<SupportPage />} />
        <Route path="subscription" element={<SubscriptionPage />} />
        <Route path="subscription/success" element={<SubscriptionReturnPage />} />
        <Route path="subscription/cancel" element={<SubscriptionReturnPage />} />
        <Route path="profile" element={<ProfilePage />} />

        <Route
          element={
            <RequireRole
              role={[ROLE_ADMIN, ROLE_CONTENT_MANAGER]}
              message="Керувати фільмами може адміністратор або контент-менеджер."
            />
          }
        >
          <Route path="admin" element={<AdminPage />} />
          <Route path="admin/movies/new" element={editor} />
          <Route path="admin/movies/:id/edit" element={editor} />
        </Route>

        <Route
          path="*"
          element={
            <section className="state-box">
              <h1>404 — Сторінку не знайдено</h1>
              <Link to="/" className="btn">Повернутися на головну</Link>
            </section>
          }
        />
      </Route>
    </Routes>
  )
}
