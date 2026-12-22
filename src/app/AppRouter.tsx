import { lazy, Suspense } from 'react'
import { Link, Route, Routes } from 'react-router'
import { PeoplePage, TogetherPage } from '../pages/DiscoverPages'
import MainLayout from '../layouts/MainLayout'
import HomePage from '../pages/HomePage'
import LoginPage from '../pages/LoginPage'
import RegisterPage from '../pages/RegisterPage'
import MovieDetailsPage from '../pages/MovieDetailsPage'
import CatalogPage from '../pages/CatalogPage'
import FavoritesPage from '../pages/FavoritesPage'
import RequireRole from '../features/auth/RequireRole'
import { ROLE_ADMIN, ROLE_SUBSCRIPTIONS, ROLE_CONTENT_MANAGER } from '../features/auth/roles'
import { useSessionExpiry } from '../features/auth/useSessionExpiry'

const NewsPage = lazy(() => import('../pages/NewsPage'))
const InfoPage = lazy(() => import('../pages/InfoPage'))
const SupportPage = lazy(() => import('../pages/SupportPage'))
const Studio = lazy(() => import('../pages/Studio'))
const studio = <Suspense fallback={<p role="status">Завантаження…</p>}><Studio /></Suspense>
const AdminPlans = lazy(() => import('../pages/AdminPlans'))
const AdminPage = lazy(() => import('../pages/AdminPage'))
const ProfilePage = lazy(() => import('../pages/ProfilePage'))
const SubscriptionPage = lazy(() => import('../pages/SubscriptionPage'))
const SubscriptionReturnPage = lazy(() => import('../pages/SubscriptionReturnPage'))
const ResetPasswordPage = lazy(() => import('../pages/ResetPasswordPage'))
const ConfirmEmailPage = lazy(() => import('../pages/ConfirmEmailPage'))
const ForgotPasswordPage = lazy(() => import('../pages/ForgotPasswordPage'))
const CreateMoviePage = lazy(() => import('../pages/CreateMoviePage'))
const editor = <Suspense fallback={<p role="status">Завантажуємо редактор…</p>}><CreateMoviePage /></Suspense>

export default function AppRouter() {
  useSessionExpiry()

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/confirm-email" element={<Suspense fallback={null}><ConfirmEmailPage /></Suspense>} />
      <Route path="/forgot-password" element={<Suspense fallback={null}><ForgotPasswordPage /></Suspense>} />
      <Route path="/reset-password" element={<Suspense fallback={null}><ResetPasswordPage /></Suspense>} />

      <Route element={<MainLayout />}>
        <Route index element={<HomePage />} />
        <Route path="notifications" element={<Suspense fallback={null}><NewsPage /></Suspense>} />
        <Route path="about" element={<Suspense fallback={null}><InfoPage /></Suspense>} />
        <Route path="partners" element={<Suspense fallback={null}><InfoPage partners /></Suspense>} />
        <Route path="profile/preview" element={<Suspense fallback={null}><ProfilePage preview /></Suspense>} />
        <Route path="profile/settings" element={<Suspense fallback={null}><ProfilePage settings /></Suspense>} />
        <Route path="catalog"  element={<CatalogPage />} />
        <Route path="movies/:id" element={<MovieDetailsPage />} />
        <Route path="favorites" element={<FavoritesPage />} />
        <Route path="support" element={<Suspense fallback={null}><SupportPage /></Suspense>} />
        <Route path="popular" element={<CatalogPage />} />
        <Route path="new" element={<CatalogPage />} />
        <Route path="recommendations" element={<FavoritesPage key="recommendations" recommended />} />
        <Route path="actors/:person" element={<PeoplePage />} />
        <Route path="actors" element={<PeoplePage />} />
        <Route path="together" element={<TogetherPage />} />
        <Route path="subscription" element={<Suspense fallback={null}><SubscriptionPage /></Suspense>} />
        <Route path="subscription/success" element={<Suspense fallback={null}><SubscriptionReturnPage /></Suspense>} />
        <Route path="subscription/cancel" element={<Suspense fallback={null}><SubscriptionReturnPage /></Suspense>} />
        <Route path="profile" element={<Suspense fallback={null}><ProfilePage /></Suspense>} />

        <Route
          element={
            <RequireRole
              role={[ROLE_CONTENT_MANAGER]}
              message="Для керування фільмами потрібна роль контент-менеджера."
            />
          }
        >
          <Route path="admin" element={<Suspense fallback={null}><AdminPage /></Suspense>} />
          <Route path="admin/movies/new" element={editor} />
          <Route path="admin/movies/:id/edit" element={editor} />
        </Route>

        <Route element={<RequireRole role={[ROLE_ADMIN,ROLE_CONTENT_MANAGER]} message="Цей розділ доступний команді Astera." />}>
          {['overview','categories','media','statistics'].map(section=><Route key={section} path={'admin/'+section} element={studio}/>)}
        </Route>
        <Route element={<RequireRole role={[ROLE_ADMIN]} message="Керувати користувачами може тільки адміністратор." />}>
          <Route path="admin/users" element={studio}/>
        </Route>
        <Route element={<RequireRole role={[ROLE_SUBSCRIPTIONS]} message="Керувати тарифами може менеджер підписок." />}>
          <Route path="admin/plans" element={<Suspense fallback={null}><AdminPlans /></Suspense>} />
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
