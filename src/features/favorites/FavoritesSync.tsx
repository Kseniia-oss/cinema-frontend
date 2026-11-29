import { useEffect } from 'react'
import { useAppDispatch, useAppSelector } from '../../app/hooks'
import { clearFavoritesNotice, favoritesReset, refreshAccountFavorites } from './favoritesSlice'
import './FavoritesSync.css'

export default function FavoritesSync() {
  const dispatch = useAppDispatch()
  const token = useAppSelector(s => s.auth.session?.accessToken)
  const { guestIds, serverLoaded, syncing, loadId, notice, error } = useAppSelector(s => s.favorites)

  useEffect(() => {
    if (token) void dispatch(refreshAccountFavorites())
    else dispatch(favoritesReset())
  }, [dispatch, token])

  if (!token || (!syncing && !notice && !(error && (guestIds.length || serverLoaded)))) return null

  return (
    <div className="favorites-sync glass" role="status" aria-live="polite">
      {syncing && <p>Додаємо гостьове обране до твого акаунта…</p>}
      {notice && <p>{notice}</p>}
      {error && <p role="alert">{error}</p>}
      {error && guestIds.length > 0 ? (
        <button type="button" className="btn" disabled={Boolean(loadId) || syncing}
          onClick={() => void dispatch(refreshAccountFavorites())}>Повторити синхронізацію</button>
      ) : (notice || error) && <button type="button" className="btn btn--glass"
        onClick={() => dispatch(clearFavoritesNotice())}>Закрити</button>}
    </div>
  )
}
