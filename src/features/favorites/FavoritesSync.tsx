import { useEffect } from 'react'
import { useAppDispatch, useAppSelector } from '../../app/hooks'
import {
  clearFavoritesNotice,
  dismissSyncPrompt,
  favoritesReset,
  loadServerFavorites,
  syncGuestFavorites,
} from './favoritesSlice'
import './FavoritesSync.css'

export default function FavoritesSync() {
  const dispatch = useAppDispatch()
  const token = useAppSelector((state) => state.auth.session?.accessToken)
  const { guestIds, serverLoaded, syncPrompt, syncing, notice, error } = useAppSelector(
    (state) => state.favorites,
  )

  useEffect(() => {
    if (token) void dispatch(loadServerFavorites())
    else dispatch(favoritesReset())
  }, [dispatch, token])

  const newCount = guestIds.length
  const showPrompt = Boolean(token) && syncPrompt && newCount > 0

  if (!token || (!showPrompt && !notice && (!error || !serverLoaded))) return null

  return (
    <div className="favorites-sync glass" role="status" aria-live="polite">
      {showPrompt && (
        <>
          <p>
            На цьому пристрої є обрані фільми до входу: {newCount}. Додати їх до акаунта?
            Дублікатів не буде, а наявне обране збережеться.
          </p>
          <div className="favorites-sync-actions">
            <button type="button" className="btn" disabled={syncing}
              onClick={() => void dispatch(syncGuestFavorites())}>
              {syncing ? 'Об’єднуємо…' : 'Об’єднати'}
            </button>
            <button type="button" className="btn btn--glass" disabled={syncing}
              onClick={() => dispatch(dismissSyncPrompt())}>
              Не зараз
            </button>
          </div>
        </>
      )}

      {notice && <p>{notice}</p>}
      {error && <p className="favorites-sync-error" role="alert">{error}</p>}

      {!showPrompt && (notice || error) && (
        <button type="button" className="btn btn--glass"
          onClick={() => dispatch(clearFavoritesNotice())}>
          Закрити
        </button>
      )}
    </div>
  )
}
