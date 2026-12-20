import { useAppDispatch, useAppSelector } from '../../app/hooks'
import { toggleFavorite, toggleGuest } from './favoritesSlice'

export function useFavorites() {
  const dispatch = useAppDispatch()
  const loggedIn = useAppSelector((state) => Boolean(state.auth.session))
  const guestIds = useAppSelector((state) => state.favorites.guestIds)
  const serverIds = useAppSelector((state) => state.favorites.serverIds)
  const serverLoaded = useAppSelector((state) => state.favorites.serverLoaded)

  const { busy, syncing, loadId, error } = useAppSelector(s => s.favorites)
  const ids = loggedIn ? serverIds : guestIds

  return {
    ids, error, pending: (id: string) => Boolean(busy[id]), disabled: (id: string) => loggedIn && (!serverLoaded || syncing || Boolean(loadId || busy[id])),
    loggedIn,
    ready: !loggedIn || serverLoaded,
    isFavorite: (movieId: string) => ids.includes(movieId),
    toggle: (movieId: string) => {
      if (loggedIn) void dispatch(toggleFavorite(movieId))
      else dispatch(toggleGuest(movieId))
    },
  }
}
