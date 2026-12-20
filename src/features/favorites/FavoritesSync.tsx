import { useEffect } from 'react'
import { useAppDispatch, useAppSelector } from '../../app/hooks'
import { clearFavoritesNotice, favoritesReset, refreshAccountFavorites } from './favoritesSlice'
import './FavoritesSync.css'

export default function FavoritesSync() {
  const dispatch = useAppDispatch()
  const token = useAppSelector(s => s.auth.session?.accessToken)
  const { guestIds, syncing, loadId, notice, error } = useAppSelector(s => s.favorites)

  useEffect(() => {
    if (token) void dispatch(refreshAccountFavorites())
    else dispatch(favoritesReset())
  }, [dispatch, token])

  if (!token || (!syncing && !notice && !error && !loadId)) return null

  return (
    <div className="favorites-sync glass" role="status" aria-live="polite">
      {loadId && <p>Завантажуємо обране…</p>}
      {syncing && <p>Додаємо гостьове обране до твого акаунта…</p>}
      {notice && <p>{notice}</p>}
      {error && <p role="alert">{error}</p>}
      {error ? (
        <button type="button" className="btn" disabled={Boolean(loadId) || syncing}
          onClick={() => void dispatch(refreshAccountFavorites())}>{guestIds.length ? 'Повторити синхронізацію' : 'Спробувати ще раз'}</button>
      ) : notice && <button type="button" className="btn btn--glass"
        onClick={() => dispatch(clearFavoritesNotice())}>Закрити</button>}
    </div>
  )
}
